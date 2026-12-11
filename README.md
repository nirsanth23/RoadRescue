# RoadRescue

**RoadRescue** is a location-based roadside vehicle assistance and emergency fuel delivery platform supporting motorcycles, three-wheelers, cars, and minivans.

## User Portals

1. **Admin Portal** — provider verification, service & spare-parts reference pricing, platform commissions, complaints, oversight
2. **Customer Portal** — service requests, live tracking, quotation approval, payments, ratings, AI roadside assistant
3. **Mechanic Portal** — nearby breakdown dispatch, diagnostics, quotations, repair execution
4. **Towing Provider Portal** — flatbed/recovery dispatch and transport tracking
5. **Fuel Supplier Portal** — emergency petrol/diesel delivery dispatch and fulfillment

## Technology Stack (Phase 1 Baseline)

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React `19.3.x`, TypeScript `6.0.x`, Vite `8.x`, Tailwind CSS `4.x`, shadcn/ui, React Router `8.x`, TanStack Query `5.x`, Zod, `oidc-client-ts`, `react-oidc-context` |
| **Backend** | Java `21`, Spring Boot `4.2.0` (modular monolith, package-by-feature), Spring Security OAuth2 Resource Server, Spring Data JPA + Hibernate Spatial (`JTS`), Flyway, Springdoc OpenAPI `3.2.x` |
| **Database** | PostgreSQL `17.12` + PostGIS `3` + `pgvector` `0.8.7` (isolated DBs and least-privilege roles for RoadRescue vs. Keycloak) |
| **Auth** | Keycloak `26.8.2` (OAuth 2.0 + OIDC Authorization Code Flow with PKCE `S256`, custom `roadrescue` theme, Mailpit dev email testing) |
| **Testing & CI/CD** | JUnit 5, Mockito, Testcontainers `2.0.5`, Vitest `5.x`, React Testing Library `16.3.x`, Playwright `1.65.x`, Docker Compose, GitHub Actions, GHCR |

> Spring AI dependencies (`Ollama` / optional Gemini free-tier RAG) are intentionally deferred until Phase 5.

## Monorepo Structure

```text
RoadRescue/
├── AGENTS.md                 # Persistent Antigravity workspace rules
├── compose.yml               # Docker Compose stack (infra + full profile)
├── .env.example              # Local environment template (placeholders only)
├── backend/                  # Java 21 + Spring Boot modular monolith
├── frontend/                 # React + TypeScript + Vite SPA
├── infrastructure/
│   ├── postgres/             # Multi-arch Postgres 17 + PostGIS 3 + pgvector Dockerfile & init
│   └── keycloak/             # Dev-only realm export configuration
├── docs/                     # Architecture documentation, ADRs, local setup guide
├── scripts/                  # Developer verification helper scripts
└── .github/workflows/        # CI, GHCR publish, and inactive CD template
```

## Quick Start

1. Copy environment templates (never commit `.env`):
   ```bash
   cp .env.example .env
   cp frontend/.env.example frontend/.env
   ```
2. Start local infrastructure (`postgres` + `keycloak`):
   ```bash
   docker compose -p roadrescue up -d --build --wait
   ```
3. Run backend (`dev` profile) & frontend in separate terminals:
   ```bash
   cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev
   cd frontend && npm ci && npm run dev
   ```
4. Or run the full containerized stack:
   ```bash
   docker compose -p roadrescue --profile full up -d --build --wait
   ```

See [Local Development Guide](./docs/local-development.md) and [System Architecture](./docs/architecture.md) for ports, least-privilege DB roles, and verification commands.

## Git Workflow

- `main`: Reserved for stable production releases.
- `development`: Default integration branch.
- Create short, meaningful English branch names from the latest `development` branch for each major feature.
- Use natural, simple English commit messages (for example, `Add login page`, `Set up database`, `Fix registration error`), keep unrelated changes in separate commits, and open Pull Requests targeting `development` once verified.
- Never push directly to `main` or `development`, force-push, or merge without passing CI checks and approval.

## Roadmap

1. **Project Foundation & CI/CD** *(Completed)*
2. **Keycloak, Login & Registration** *(Completed)*
3. **Admin Portal** *(Current Phase)*
4. Customer Portal
5. AI Integration – Part 1
6. Mechanic Portal
7. Towing Portal
8. Fuel Supplier Portal
9. Maps, Tracking & Notifications
10. Payment Gateway & Commission
11. AI Integration – Part 2
12. Final Testing & Documentation
