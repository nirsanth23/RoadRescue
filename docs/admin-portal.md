# Admin Portal Architecture & Governance (Phase 3)

## 1. Scope & Boundary

Phase 3 delivers platform governance, verification, reference catalogues, service-specific pricing, configurable policies, curated AI knowledge preparation, and append-only auditing inside the existing modular monolith (`com.roadrescue.admin.*`).

Deferred modules remain explicitly marked as **Not Yet Active** in the Admin Portal:
- Live service request schemas and dispatch workflows (Phases 4, 6–9)
- PayHere payment transactions and settlement ledger calculations (Phase 10)
- Customer complaints and provider ratings moderation (future service phases)
- Spring AI vector embedding generation in `pgvector` (Phases 5 & 11)

## 2. Backend Feature Modules

- `com.roadrescue.admin.audit`: `AdminAccessGuard`, `AdminAuditLogEntity`, `AdminAuditService`, and `AdminAuditController` (`/api/v1/admin/audit-logs`).
- `com.roadrescue.admin.account`: `AccountSuspensionPersistenceService`, `AccountSuspensionService`, and `AdminAccountController` (`/api/v1/admin/accounts/sync-pending`, `/api/v1/admin/accounts/{userId}/sync-keycloak`).
- `com.roadrescue.admin.customer`: `AdminCustomerController` (`/api/v1/admin/customers`).
- `com.roadrescue.admin.provider`: `ProviderChecklistPolicy`, `ProviderVerificationService`, and `AdminProviderController` (`/api/v1/admin/providers`).
- `com.roadrescue.admin.catalog`:
  - `AdminVehicleController` (`/api/v1/admin/vehicles/brands`, `/api/v1/admin/vehicles/models`)
  - `AdminPricingService` & `AdminPricingController` (`/api/v1/admin/pricing/mechanics`, `/api/v1/admin/pricing/towing`, `/api/v1/admin/pricing/fuel`, `/api/v1/admin/commissions`)
  - `AdminSparePartController` (`/api/v1/admin/spare-parts`)
  - `AdminPolicyController` (`/api/v1/admin/policies`)
- `com.roadrescue.admin.knowledge`: `AdminKnowledgeController` (`/api/v1/admin/knowledge-articles`).
- `com.roadrescue.admin.dashboard`: `AdminDashboardController` (`/api/v1/admin/dashboard/stats`).

## 3. Flyway V4 Schema (`V4__admin_portal_governance_and_catalog.sql`)

Forward-only migration preserving all existing V2/V3 accounts and nullable Fuel Supplier attributes (`operating_mode`, `max_container_litres`):
- Extends `user_accounts` with `account_status` (`ACTIVE` | `SUSPENDED`), `keycloak_sync_status` (`SYNCED` | `SUSPEND_SYNC_PENDING` | `REACTIVATE_SYNC_PENDING`), `status_reason`, `sync_error_detail`, `status_updated_at`, and `status_updated_by_subject`.
- Adds normalized checklist tracking (`provider_verification_items`), vehicle catalogue (`vehicle_brands`, `vehicle_models`), temporal versioned pricing (`mechanic_standard_pricings`, `towing_pricing_rules`, `fuel_delivery_pricing_rules`, `platform_commission_rules` with partial unique indexes on `is_current = TRUE`), indicative spare-parts catalogue (`spare_parts_catalog`), operational policies (`platform_policies` seeded with configurable `FUEL_MAX_EMERGENCY_DELIVERY_LITRES = '2'`), multilingual troubleshooting staging (`repair_knowledge_articles`), and append-only `admin_audit_logs`.

## 4. Provider Verification & Suspension Hierarchy

1. **Checklist Derivation (`ProviderChecklistPolicy`)**: Backend code authoritatively determines applicable and mandatory checklist items from `providerType`, `operatingMode`, and profile attributes (for example, individual fuel suppliers require `FUEL_SAFE_CONTAINER_COMPLIANCE` without business registration, and mobile mechanics require a driver's licence whereas fixed workshop mechanics require a workshop address).
2. **Immediate Operation Gate**: `ServiceProviderEntity.canOperate()` requires `approvalStatus == APPROVED`, `identityVerified == true`, `licenceVerified == true`, and `userAccount.accountStatus == ACTIVE`. Unchecking any mandatory checklist item immediately sets `canOperate()` to `false`.
3. **Independent Account vs Provider Suspension**: Account suspension is stored on `user_accounts.account_status`, disables the Keycloak user, revokes active Keycloak sessions, and blocks provider approval or reactivation with `409 Conflict` until the underlying user account is reactivated.
4. **Keycloak Sync Failure Recovery**: PostgreSQL account status commits immediately under per-user locking and advisory subject locks; Keycloak errors transition `keycloakSyncStatus` to `SUSPEND_SYNC_PENDING` or `REACTIVATE_SYNC_PENDING`, persist a `PARTIAL_FAILURE` audit event in `REQUIRES_NEW` transaction propagation, and expose `/api/v1/admin/accounts/{userId}/sync-keycloak` for idempotent retry.

## 5. Append-Only Audit Integrity

- `admin_audit_logs` revokes `UPDATE`, `DELETE`, and `TRUNCATE` privileges from `roadrescue_app` and enforces `trg_admin_audit_logs_immutable` (`BEFORE UPDATE OR DELETE`).
- Committed changes write `SUCCESS` audit rows inside the enclosing business transaction; rejected/failed/partial attempts persist via `REQUIRES_NEW` (`AdminAuditService.recordDetachedOutcome`).
- Sensitive fields (`password`, `token`, `accessToken`, `refreshToken`, `secret`, `authorization`, `nationalIdNumber`) are automatically redacted prior to JSON serialization.

## 6. Out-of-Band Admin Provisioning

Public registration never grants `ADMIN`. Provision local/test admin users out of band using:

```bash
ADMIN_EMAIL=admin@roadrescue.local \
ADMIN_FULL_NAME="Platform Admin" \
KEYCLOAK_ADMIN=kc_admin \
KEYCLOAK_ADMIN_PASSWORD=change_me_kc_admin_dev_only \
./scripts/provision-admin.sh
```

On first authenticated sign-in, `/api/v1/auth/me` synchronizes the Keycloak `ADMIN` user into PostgreSQL (`user_accounts.primary_role = 'ADMIN'`).
