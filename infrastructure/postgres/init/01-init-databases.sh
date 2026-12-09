#!/usr/bin/env bash
set -euo pipefail

# Initializes isolated databases and least-privilege non-superuser roles
# for RoadRescue (migrator + runtime app user) and Keycloak.
# Executed once on fresh database cluster initialization by PostgreSQL entrypoint.

: "${POSTGRES_USER:?POSTGRES_USER is required}"
: "${ROADRESCUE_DB_NAME:?ROADRESCUE_DB_NAME is required}"
: "${ROADRESCUE_DB_MIGRATOR_USER:?ROADRESCUE_DB_MIGRATOR_USER is required}"
: "${ROADRESCUE_DB_MIGRATOR_PASSWORD:?ROADRESCUE_DB_MIGRATOR_PASSWORD is required}"
: "${ROADRESCUE_DB_APP_USER:?ROADRESCUE_DB_APP_USER is required}"
: "${ROADRESCUE_DB_APP_PASSWORD:?ROADRESCUE_DB_APP_PASSWORD is required}"
: "${KEYCLOAK_DB_NAME:?KEYCLOAK_DB_NAME is required}"
: "${KEYCLOAK_DB_USER:?KEYCLOAK_DB_USER is required}"
: "${KEYCLOAK_DB_PASSWORD:?KEYCLOAK_DB_PASSWORD is required}"

psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER}" --dbname postgres \
    -v migrator_user="${ROADRESCUE_DB_MIGRATOR_USER}" \
    -v migrator_pass="${ROADRESCUE_DB_MIGRATOR_PASSWORD}" \
    -v app_user="${ROADRESCUE_DB_APP_USER}" \
    -v app_pass="${ROADRESCUE_DB_APP_PASSWORD}" \
    -v kc_user="${KEYCLOAK_DB_USER}" \
    -v kc_pass="${KEYCLOAK_DB_PASSWORD}" <<'EOSQL'
SELECT format('CREATE ROLE %I WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD %L', :'migrator_user', :'migrator_pass')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'migrator_user') \gexec

SELECT format('CREATE ROLE %I WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD %L', :'app_user', :'app_pass')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'app_user') \gexec

SELECT format('CREATE ROLE %I WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD %L', :'kc_user', :'kc_pass')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'kc_user') \gexec
EOSQL

psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER}" --dbname postgres \
    -v rr_db="${ROADRESCUE_DB_NAME}" \
    -v migrator_user="${ROADRESCUE_DB_MIGRATOR_USER}" \
    -v kc_db="${KEYCLOAK_DB_NAME}" \
    -v kc_user="${KEYCLOAK_DB_USER}" <<'EOSQL'
SELECT format('CREATE DATABASE %I OWNER %I', :'rr_db', :'migrator_user')
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = :'rr_db') \gexec

SELECT format('CREATE DATABASE %I OWNER %I', :'kc_db', :'kc_user')
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = :'kc_db') \gexec

REVOKE ALL ON DATABASE :"rr_db" FROM PUBLIC;
REVOKE ALL ON DATABASE :"kc_db" FROM PUBLIC;
EOSQL

# Configure RoadRescue database extensions and least-privilege permissions
psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER}" --dbname "${ROADRESCUE_DB_NAME}" \
    -v rr_db="${ROADRESCUE_DB_NAME}" \
    -v migrator_user="${ROADRESCUE_DB_MIGRATOR_USER}" \
    -v app_user="${ROADRESCUE_DB_APP_USER}" <<'EOSQL'
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT ALL ON SCHEMA public TO :"migrator_user";
GRANT CONNECT ON DATABASE :"rr_db" TO :"app_user";
GRANT USAGE ON SCHEMA public TO :"app_user";
GRANT SELECT ON TABLE public.spatial_ref_sys TO :"app_user";

ALTER DEFAULT PRIVILEGES FOR ROLE :"migrator_user" IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO :"app_user";
ALTER DEFAULT PRIVILEGES FOR ROLE :"migrator_user" IN SCHEMA public
    GRANT USAGE, SELECT ON SEQUENCES TO :"app_user";
EOSQL

# Configure Keycloak database isolation
psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER}" --dbname "${KEYCLOAK_DB_NAME}" \
    -v kc_db="${KEYCLOAK_DB_NAME}" \
    -v kc_user="${KEYCLOAK_DB_USER}" <<'EOSQL'
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT ALL ON SCHEMA public TO :"kc_user";
GRANT CONNECT ON DATABASE :"kc_db" TO :"kc_user";
EOSQL
