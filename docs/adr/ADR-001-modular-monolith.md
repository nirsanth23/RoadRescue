# ADR-001: Modular Monolith with Package-by-Feature Organization

- **Status**: Accepted
- **Phase**: Phase 1 — Project Foundation & CI/CD

## Context

RoadRescue spans five portals and multiple domain capabilities (dispatch, quoting, payments, tracking, AI assistance) developed by an individual engineer. Introducing microservices early would add network latency, distributed transaction complexity, and operational overhead without team-scaling benefits.

## Decision

Implement the backend as a **Spring Boot modular monolith** organized **package-by-feature** under `com.roadrescue.<feature>`, sharing a single transactional PostgreSQL database and monorepo CI pipeline.

## Consequences

- Strong ACID consistency across dispatch, quotation, payment, and commission workflows.
- Simple local execution and single-artifact deployment.
- Clean package boundaries preserve future extraction capability if ever needed.
