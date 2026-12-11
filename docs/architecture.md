# RoadRescue Architecture

## 1. Architectural Style: Modular Monolith

RoadRescue uses a **modular monolith** backend organized **package-by-feature** under `com.roadrescue` paired with a single-page React/TypeScript frontend (`frontend/`). This avoids premature microservice overhead while enforcing clear domain boundaries, DTO encapsulation, and clean separation of concerns.

```mermaid
flowchart LR
    Browser["Browser SPA (React + Vite + Tailwind + shadcn/ui)"]
    Nginx["Nginx Unprivileged Reverse Proxy (:3000)"]
    KC["Keycloak 26.8 OIDC/OAuth2 (:8081)"]
    API["Spring Boot 4.2 Modular Monolith (:8080)"]
    PG[("PostgreSQL 17 + PostGIS 3 + pgvector (:5432)")]

    Browser -- "PKCE (S256) Login / Tokens" --> KC
    Browser -- "HTTPS / REST + Bearer JWT" --> Nginx
    Nginx -- "/api/* & /actuator/*" --> API
    API -- "Fetch JWKs (internal :8080)" --> KC
    API -- "roadrescue_app (DML) / roadrescue_migrator (Flyway)" --> PG
    KC -- "keycloak_app" --> PG
```

## 2. Authentication & Security Architecture

- **Public Client (`roadrescue-web`)**: Uses OAuth 2.0 Authorization Code Flow with PKCE (`S256`). No client secrets are stored in frontend code or `VITE_*` variables.
- **Resource Server (`roadrescue-api`)**: Spring Security operates statelessly, validating:
  1. Cryptographic signature via Keycloak JWKS (`KEYCLOAK_JWK_SET_URI`).
  2. Exact token issuer (`iss` matching `KEYCLOAK_ISSUER_URI`, allowing external `localhost:8081` issuer validation even when the backend container fetches JWKs over the internal Docker network `http://keycloak:8080/...`).
  3. Expected audience (`aud` containing `roadrescue-api`).
- **Authorization**: Enabled in all profiles (`dev`, `test`, `prod`). Only `/actuator/health/**` and `/actuator/info` (plus OpenAPI/Swagger strictly in `dev`) are public; all `/api/**` routes default to authenticated access with RBAC authorities mapped from `realm_access.roles`.
- **Error Handling**: `GlobalExceptionHandler` produces RFC 9457 `ProblemDetail` payloads without leaking stack traces.

## 3. Data & Database Isolation

- **Unified Spatial + Vector Engine**: A single multi-architecture PostgreSQL 17 image (`infrastructure/postgres/Dockerfile`) bundles PostGIS `3` (geospatial matching/distances) and `pgvector` `0.8.7` (future Phase 5/11 RAG embeddings).
- **Least-Privilege Roles**:
  - `roadrescue_migrator`: Owns the `roadrescue` database schema and executes Flyway migrations (`db/migration`).
  - `roadrescue_app`: Runtime datasource user restricted to DML (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) and sequence usage—cannot execute DDL.
  - `keycloak_app`: Isolated exclusively to the `keycloak` database.
- **Schema Governance**: `spring.jpa.hibernate.ddl-auto=validate` ensures Flyway is the sole source of schema truth. Development-only seed scripts are isolated in `db/seed/dev` and never included in `test` or `prod` profiles.

## 4. Architecture Decision Records & Guides

- [Authentication & Onboarding Architecture](./authentication.md)
- [Admin Portal Governance, Pricing & Catalogues](./admin-portal.md)
- [ADR-001: Modular Monolith Package-by-Feature](./adr/ADR-001-modular-monolith.md)
- [ADR-002: Unified PostgreSQL 17 with PostGIS & pgvector](./adr/ADR-002-postgres-postgis-pgvector.md)
- [ADR-003: Keycloak OIDC PKCE & Dual Issuer/JWK Config](./adr/ADR-003-keycloak-oidc-pkce.md)
- [ADR-004: Verified GA Dependency Baseline (Phase 1)](./adr/ADR-004-dependency-baseline.md)
