# ADR-003: Keycloak OIDC PKCE and Dual Issuer/JWK Configuration

- **Status**: Accepted
- **Phase**: Phase 1 — Project Foundation & CI/CD

## Context

In Docker Compose, the browser accesses Keycloak at `http://localhost:8081` (so tokens carry `iss = http://localhost:8081/realms/roadrescue`), whereas the containerized backend reaches Keycloak via the Docker service DNS name `http://keycloak:8080`.

## Decision

Configure `SecurityConfig` to build `NimbusJwtDecoder` using `KEYCLOAK_JWK_SET_URI` (internal `keycloak:8080` in Docker, `localhost:8081` natively) while validating the `iss` claim against `KEYCLOAK_ISSUER_URI` (`http://localhost:8081/realms/roadrescue`) and validating `aud` against `roadrescue-api` via `AudienceValidator`. Export a dev-only Keycloak realm configuring `roadrescue-web` with PKCE (`S256`) and an audience mapper for `roadrescue-api`.

## Consequences

- Seamless JWT validation in both native IDE development and full Docker Compose execution without disabling issuer or audience verification.
