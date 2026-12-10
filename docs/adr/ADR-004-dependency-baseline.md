# ADR-004: Verified GA Dependency Baseline (Phase 1)

- **Status**: Accepted
- **Phase**: Phase 1 — Project Foundation & CI/CD

## Context

Phase 1 requires mutually compatible GA dependencies targeting Java 21 and Node.js 22 without milestones, RCs, or prematurely bundled Phase 5 AI libraries.

## Decision

- **Backend**: Spring Boot `4.2.0` GA (`spring-boot-starter-webmvc`, `spring-boot-starter-flyway`, `spring-boot-starter-security`, `spring-boot-starter-oauth2-resource-server`, `hibernate-spatial`, `jts-core:1.20.0`, `springdoc-openapi-starter-webmvc-ui:3.2.1`, Testcontainers `2.0.5`). Spring Boot `3.5.x` was not selected because OSS support ended in June 2026. Spring AI BOM and starters are deferred to Phase 5.
- **Frontend**: React `19.3.1`, Vite `8.4.2`, Tailwind CSS `4.3.5`, React Router `8.5.3`, TanStack Query `5.108.7`, Zod `4.3.6`, Vitest `5.1.2`, React Testing Library `16.3.3`, Playwright `1.65.2`. TypeScript is pinned to `~6.0.3` (rather than `7.0.2`) to satisfy `typescript-eslint@8.75.0` peer dependency bounds (`>=4.8.4 <6.1.0`).
- **Database & Auth**: PostgreSQL `17.12`, `pgvector` `v0.8.7` (selected over freshly released `1.0.0` for maturity), Keycloak `26.8.2`.

## Consequences

- Zero peer-dependency conflicts, zero milestone/RC artifacts, and faster Phase 1 builds.
