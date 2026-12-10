# Multi-architecture (linux/amd64, linux/arm64) PostgreSQL 17 with PostGIS 3 and pgvector 0.8.7
FROM postgres:17.12-bookworm

ARG PGVECTOR_VERSION=v0.8.7

SHELL ["/bin/bash", "-o", "pipefail", "-c"]

# hadolint ignore=DL3008
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        ca-certificates \
        git \
        build-essential \
        postgresql-server-dev-17 \
        postgresql-17-postgis-3 \
        postgresql-17-postgis-3-scripts \
    && git clone --depth 1 --branch "${PGVECTOR_VERSION}" https://github.com/pgvector/pgvector.git /tmp/pgvector \
    && make -C /tmp/pgvector clean \
    && make -C /tmp/pgvector -j"$(nproc)" \
    && make -C /tmp/pgvector install \
    && rm -rf /tmp/pgvector \
    && apt-get purge -y --auto-remove \
        git \
        build-essential \
        postgresql-server-dev-17 \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*
