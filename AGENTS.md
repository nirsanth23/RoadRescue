# RoadRescue — Project Rules & Engineering Standards

## 1. Project Overview

**RoadRescue** is a Location-Based Roadside Vehicle Assistance and Emergency Fuel Delivery Platform supporting five portals (**Admin**, **Customer**, **Mechanic**, **Towing Provider**, **Fuel Supplier**) and four vehicle categories (**motorcycles**, **three-wheelers**, **cars**, **minivans**).

## 2. Approved Architecture

- **Backend**: Modular monolith in Java 21 + Spring Boot (`4.2.x`), organized **package-by-feature** under `com.roadrescue.<feature>`. Do **not** introduce microservices or distributed service complexity.
- **Monorepo**: Single repository containing `frontend/`, `backend/`, `infrastructure/`, `docs/`, `scripts/`, and `.github/workflows/`.
- **Design principles**: Apply SOLID principles, clean separation of concerns, small single-purpose functions, DTOs at API boundaries (never expose JPA entities directly), RFC 9457 `ProblemDetail` error responses, and zero duplicated business logic.
- **Deferral discipline**: Do not introduce major new technologies, paid services, or out-of-phase features without explicit approval.

## 3. Approved Technology Stack

- **Frontend**: React `19.3.x`, TypeScript `6.0.x` (strict), Vite `8.x`, Tailwind CSS `4.x`, `shadcn/ui`, React Router `7.x`, TanStack Query `5.x`.
- **Backend**: Java `21`, Spring Boot `4.2.x`, Maven (via `./mvnw`), Spring Security (stateless OAuth2 Resource Server), Spring Data JPA / Hibernate + Hibernate Spatial, Springdoc OpenAPI (`3.x`).
- **Authentication**: Keycloak (`26.8.x`), OAuth 2.0 + OIDC Authorization Code Flow with PKCE (`S256`), backend RBAC.
- **Database**: PostgreSQL `17` with PostGIS `3` and `pgvector`, managed exclusively via Flyway (`ddl-auto: validate`). Separate databases and least-privilege runtime users for RoadRescue vs. Keycloak.
- **AI (Phases 5 & 11 only)**: Spring AI + Ollama + optional Gemini free-tier API, tool calling, RAG (`pgvector`), SSE streaming. (Spring AI dependencies are deferred until Phase 5.)
- **Maps & Realtime (Phase 9)**: MapLibre GL JS, OpenFreeMap, OpenStreetMap, Browser Geolocation API, openrouteservice, Spring WebSocket, Firebase Cloud Messaging.
- **Payments (Phase 10)**: PayHere Sandbox with server-side signature verification and commission accounting.
- **DevOps & Testing**: Docker, Docker Compose, GitHub Actions (pinned commit SHAs, least-privilege permissions), GHCR, JUnit 5, Mockito, Testcontainers (real Postgres/PostGIS/pgvector, never H2), Vitest, React Testing Library, Playwright.

## 4. Security & AI Guardrails

- **Never** commit credentials, tokens, API keys, private keys, or `.env` files.
- **Never** expose secrets through frontend `VITE_*` environment variables.
- **Never** use PostgreSQL superuser credentials for application runtime connections.
- **Never** allow public registration to assign `ADMIN` privileges.
- Enforce authentication and role-based authorization on the backend across all environments—no insecure bypasses.
- Validate JWT `iss` and `aud` claims strictly on the backend.
- Require admin verification before providers can accept service requests.
- Validate all user inputs and enforce database constraints and Flyway immutability.
- **Never** store customer payment card details.
- Keep development seed data strictly separated from production Flyway schema migrations (`db/seed/dev` vs `db/migration`).
- AI assistant constraints (Phases 5 & 11): use authorized backend tools and deterministic backend pricing calculations, ground troubleshooting in RAG, never invent spare-parts prices or claim confirmed vehicle diagnoses, and strictly isolate per-customer private data.

## 5. Git Workflow

- Repository: `nirsanth23/RoadRescue`
- Use `development` as the default integration branch.
- Keep `main` reserved for stable production releases.
- Create a separate branch from the latest `development` branch for every major feature or functionality.
- Use short, simple and meaningful English branch names.
- Commit and push each completed and verified unit of work to its respective branch.
- Use natural, simple English commit messages, such as `Add login page`, `Set up database`, and `Fix registration error`.
- Do **not** require Conventional Commit prefixes.
- Do **not** combine unrelated changes into a single commit.
- **Never** commit secrets, environment credentials, or generated build files.
- Create pull requests targeting `development` after completing each major feature.
- Merge only after successful CI checks and explicit user approval.
- **Never** push directly to `main` or `development`.
- **Never** force-push, change repository settings, or deploy without explicit user approval.

## 6. Fixed 12-Phase Development Roadmap

Complete and verify every phase before starting the next. **Do not assign durations or deadlines to any phase.**

1. Project Foundation & CI/CD
2. Keycloak, Login & Registration
3. Admin Portal
4. Customer Portal
5. AI Integration – Part 1
6. Mechanic Portal
7. Towing Portal
8. Fuel Supplier Portal
9. Maps, Tracking & Notifications
10. Payment Gateway & Commission
11. AI Integration – Part 2
12. Final Testing & Documentation

## 7. Implementation & Verification Standards

- Inspect existing files before modifying them.
- Never replace real functionality with hardcoded mock business data.
- Never skip failing tests or weaken security checks to pass builds.
- After code changes, run relevant formatters, linters, type checks, unit tests, integration tests, and smoke tests, and report actual observed results accurately.
- Keep `README.md` and `docs/` synchronized with architectural changes.
