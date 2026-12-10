#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "==> Verifying backend formatting, unit tests, and integration tests"
(cd "${ROOT_DIR}/backend" && ./mvnw --batch-mode spotless:check verify)

echo "==> Verifying frontend typecheck, lint, formatting, unit tests, and build"
(
    cd "${ROOT_DIR}/frontend"
    npm run typecheck
    npm run lint
    npm run format:check
    npm run test:coverage
    npm run build
)

echo "==> All local checks passed."
