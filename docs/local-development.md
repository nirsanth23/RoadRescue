# Local Development Guide

## Prerequisites

- **macOS (Apple Silicon) or Linux**
- **Java 21** (`21.0.11` verified)
- **Node.js 22** & **npm 10** (`v22.23.4` / `10.9.9` verified)
- **Docker Desktop / Docker Engine** with Docker Compose v2

## Host Port Allocation

All local Compose ports bind exclusively to `127.0.0.1`:

| Service | Host Port | Notes |
| :--- | :--- | :--- |
| PostgreSQL (`roadrescue` + `keycloak` DBs) | `127.0.0.1:5432` | Multi-arch custom image (`PostGIS 3` + `pgvector`) |
| Spring Boot Backend API | `127.0.0.1:8080` | Swagger UI available at `/swagger-ui.html` in `dev` profile only |
| Keycloak Identity Provider | `127.0.0.1:8081` | Admin console, custom `roadrescue` theme & OIDC realm `roadrescue` |
| Mailpit Web UI / API (Dev only) | `127.0.0.1:8025` | Captures local verification & password reset emails (SMTP `:1025` internal) |
| Frontend (Vite dev server) | `127.0.0.1:5173` | Proxies `/api` and `/actuator` to `:8080` |
| Frontend (Nginx container, `full` profile) | `127.0.0.1:3000` (or `FRONTEND_HTTP_PORT` in `.env`) | Proxies `/api` and `/actuator` to `backend:8080` |

## Environment Setup

```bash
cp .env.example .env
cp frontend/.env.example frontend/.env
```

Never commit `.env` files or place secrets into `frontend/.env` (`VITE_*` variables are bundled into browser JavaScript).

## Running Modes

### Mode A: Infrastructure in Docker + Native Backend/Frontend (Recommended for Coding)

```bash
docker compose -p roadrescue up -d --build --wait
cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev
cd frontend && npm ci && npm run dev
```

### Mode B: Full Containerized Stack

```bash
docker compose -p roadrescue --profile full up -d --build --wait
```

### Out-of-Band Admin Provisioning (Never Public)

```bash
ADMIN_EMAIL=admin@roadrescue.local ADMIN_FULL_NAME="Platform Admin" \
  KEYCLOAK_ADMIN=kc_admin KEYCLOAK_ADMIN_PASSWORD=change_me_kc_admin_dev_only \
  ./scripts/provision-admin.sh
```

## Verification Commands

```bash
# Backend formatting, unit tests, and Testcontainers integration tests
cd backend && ./mvnw spotless:check verify

# Frontend typecheck, lint, formatting, unit tests, and build
cd frontend && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build

# End-to-end smoke test (with `full` Compose stack running)
cd frontend && npm run test:e2e
```
