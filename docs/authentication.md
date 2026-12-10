# RoadRescue Authentication & Onboarding Architecture

## 1. Identity & OIDC Architecture

- **Identity Provider**: Keycloak `26.8.2` (realm `roadrescue`), running on `http://localhost:8081` (`http://keycloak:8080` internally inside Docker with `KC_HOSTNAME_BACKCHANNEL_DYNAMIC=true`).
- **Frontend SPA Client (`roadrescue-web`)**: Public OAuth 2.0 / OIDC client using **Authorization Code Flow with PKCE (`S256`)** via `oidc-client-ts` and `react-oidc-context`. Implicit flow and direct password grants are disabled (`implicitFlowEnabled: false`, `directAccessGrantsEnabled: false`), `fullScopeAllowed: false` is enforced with explicit scope mappings for only the five RoadRescue realm roles, and `roadrescue-api-audience` maps `roadrescue-api` into access token `aud`.
- **No Password Handling Outside Keycloak**: Passwords are never collected, validated, or persisted in React or Spring Boot. Login, registration (`prompt=create`), email verification (`VERIFY_EMAIL`), forgot password, and password reset (`UPDATE_PASSWORD`) all render inside the custom RoadRescue Keycloak theme (`infrastructure/keycloak/themes/roadrescue`).
- **Browser Token Storage Tradeoff**: Access, ID, and refresh tokens are kept in `window.sessionStorage` (never `localStorage`) so credentials do not persist across browser sessions. Because browser-resident JavaScript can still read `sessionStorage` if an XSS flaw occurs, Nginx enforces a strict Content Security Policy (`frontend/nginx.conf`), `automaticSilentRenew` refreshes short-lived access tokens (`300s`), and future production deployments can adopt a thin BFF cookie proxy if required.

## 2. Backend Service Account & Least Privilege

- **Resource Server Audience (`roadrescue-api`)**: `bearerOnly` client representing the Spring Boot API audience validated by `AudienceValidator`.
- **Service Account Client (`roadrescue-backend-admin`)**: Confidential `client_credentials` client used strictly server-side by `KeycloakAdminClient` (`com.roadrescue.auth`). It holds `kc-admin-api` scope and only `view-users`, `query-users`, `manage-users`, and `view-realm` roles (never `realm-admin`).
- **Admin Role Guardrail**: `KeycloakAdminClient.assignExclusiveBusinessRole` accepts only `{CUSTOMER, MECHANIC, TOWING_PROVIDER, FUEL_SUPPLIER}` and rejects `ADMIN` unconditionally.
- **Persistent Volume Synchronization**: `infrastructure/keycloak/configure-realm.sh` runs via the `keycloak-init` service on Compose startup to reconcile realm settings, Mailpit SMTP config, theme binding, clients, and role scope mappings cleanly even when `roadrescue_postgres_data` already exists.

## 3. Roles, Registration & Onboarding Flows

RoadRescue supports five realm roles:

| Role | Self-Registration | Initial Approval State | Backend Access Gate |
| :--- | :--- | :--- | :--- |
| `CUSTOMER` | Yes (Keycloak + `/onboarding`) | Active immediately | `email_verified == true` + completed `CUSTOMER` profile |
| `MECHANIC` | Yes (`INDIVIDUAL` or `BUSINESS`) | `PENDING_APPROVAL` | `email_verified` + `APPROVED` + `identity_verified` + `licence_verified` |
| `TOWING_PROVIDER` | Yes (`INDIVIDUAL` or `BUSINESS`) | `PENDING_APPROVAL` | `email_verified` + `APPROVED` + `identity_verified` + `licence_verified` |
| `FUEL_SUPPLIER` | Yes (`INDIVIDUAL` or `BUSINESS`) | `PENDING_APPROVAL` | `email_verified` + `APPROVED` + `identity_verified` + `licence_verified` |
| `ADMIN` | **Never public** | Provisioned out-of-band | `ROLE_ADMIN` + `email_verified` |

- **Independent Mechanics & Individual Service Providers**: `operating_mode` (`INDIVIDUAL` vs `BUSINESS`) is explicitly selected by Mechanics and Towing Providers (`business_name` and `business_registration_number` mandatory only when `BUSINESS`), while Fuel Suppliers omit `operating_mode` and `max_container_litres` during onboarding without introducing artificial defaults (`V3__onboarding_role_binding_and_form_updates.sql`). Applicable fuel transport permits, driver licences, and administrator verification remain mandatory prior to dispatch enablement.
- **Role-Locked Onboarding & Intent Binding**: Selecting a public registration track issues a server-signed HMAC-SHA256 registration intent token (`POST /api/v1/auth/registration-intents`). Once authenticated with a verified email, `/onboarding` binds `user_accounts(primary_role, onboarding_status = INTENT_BOUND)` via `POST /api/v1/onboarding/intent/confirm` (or one-time unbound recovery `POST /api/v1/onboarding/intent/recover`) and renders only that single portal's setup form with zero role-switching controls. Direct API requests or browser/URL tampering targeting a different role return HTTP `409 ROLE_CONFLICT` (or `400 REGISTRATION_INTENT_REQUIRED`).
- **Normalized Schema**: Vehicle categories (`provider_vehicle_categories`), mechanic specializations (`mechanic_specializations`), and fuel types (`fuel_supplier_fuel_types`) use normalized relational join tables rather than delimited strings.
- **Provider Approval Restrictions**: `ProviderAccessGuard` blocks `PENDING_APPROVAL`, `REJECTED`, `SUSPENDED`, or unverified-licence providers from `/api/v1/provider/operations/eligibility` and `/api/v1/portals/{mechanic|towing|fuel}/overview` with HTTP `403` RFC 9457 `ProblemDetail` (`PROVIDER_NOT_APPROVED`).

## 4. Consistency, Concurrency & Failure Recovery

Keycloak is the source of truth for authentication credentials, `email_verified`, and OIDC identity (`sub`), while PostgreSQL is the source of truth for business profiles and provider approval state.

1. **Serialization**: Onboarding acquires both a per-subject `ReentrantLock` in `OnboardingService` and a PostgreSQL transaction-scoped advisory lock (`pg_advisory_xact_lock(hashtextextended(subject, 0))`) in `OnboardingPersistenceService`, preventing concurrent requests from creating duplicate rows or acquiring conflicting business roles (`409 ROLE_CONFLICT`).
2. **Partial Failure Recovery**:
   - Confirming intent persists `user_accounts` (`onboarding_status = INTENT_BOUND`), locking the registered role across page refreshes, cross-tab email verification, callback recovery, and interrupted sessions.
   - Transaction 1 transitions `user_accounts` (`onboarding_status = ROLE_SYNC_PENDING`) alongside the customer or provider profile tables.
   - `KeycloakAdminClient` then idempotently verifies/assigns the single target realm role in Keycloak.
   - If Keycloak fails (`503 IDENTITY_SYNC_FAILED`, `retryable: true`), PostgreSQL retains the single `ROLE_SYNC_PENDING` profile with zero duplicates.
   - Calling `POST /api/v1/onboarding/retry` completes Keycloak role sync and transitions `onboarding_status` to `COMPLETED` in Transaction 2. (Direct calls to `/retry` while still in `INTENT_BOUND` are rejected with `400 PROFILE_ONBOARDING_REQUIRED`.)
3. **Token Refresh**: After onboarding completes, the React client refreshes tokens via `signinSilent()` (falling back to SSO redirect if needed) so the browser holds a fresh JWT containing the new realm role.

## 5. Out-of-Band Admin Provisioning & Local Email Testing

- **Admin Provisioning**: Use [`scripts/provision-admin.sh`](../scripts/provision-admin.sh) with explicit environment variables (or interactive password prompt) to create or promote an administrator in Keycloak. On first authenticated sign-in, `GET /api/v1/auth/me` detects the signed `ROLE_ADMIN` claim and creates the matching `user_accounts` (`ADMIN`, `COMPLETED`) record.
- **Mailpit (Dev Only)**: Mailpit (`axllent/mailpit:v1.34.1`) runs in local/CI Compose (`dev` and `full` profiles) on `127.0.0.1:8025` to capture Keycloak verification and password reset emails without external SMTP dependencies.
