# ADR-002: Unified PostgreSQL 17 Image with PostGIS 3 and pgvector

- **Status**: Accepted
- **Phase**: Phase 1 — Project Foundation & CI/CD

## Context

RoadRescue requires PostGIS for location-based provider matching and `pgvector` for Phase 5/11 RAG embeddings. Official upstream `postgis/postgis` and `pgvector/pgvector` images do not bundle both extensions together, and `postgis/postgis` has historically lacked consistent `linux/arm64` support for Apple Silicon Macs.

## Decision

Maintain `infrastructure/postgres/Dockerfile` built on `postgres:17.12-bookworm` (multi-arch), installing `postgresql-17-postgis-3` and compiling pinned `pgvector` `v0.8.7` from source. Separate `roadrescue` and `keycloak` databases with least-privilege non-superuser roles (`roadrescue_migrator`, `roadrescue_app`, `keycloak_app`).

## Consequences

- Identical database behavior on Apple Silicon (`arm64`) and GitHub Actions (`amd64`).
- Application runtime (`roadrescue_app`) cannot execute DDL, reducing blast radius.
- Extension installation occurs once at cluster initialization with superuser privileges.
