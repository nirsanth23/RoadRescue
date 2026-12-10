-- Verify required PostgreSQL extensions (initialized by cluster bootstrap)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'postgis') THEN
        RAISE EXCEPTION 'Required PostgreSQL extension "postgis" is not installed.';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector') THEN
        RAISE EXCEPTION 'Required PostgreSQL extension "vector" is not installed.';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pgcrypto') THEN
        RAISE EXCEPTION 'Required PostgreSQL extension "pgcrypto" is not installed.';
    END IF;
END
$$;

CREATE TABLE platform_baseline_info (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    phase VARCHAR(64) NOT NULL UNIQUE,
    initialized_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO platform_baseline_info (phase)
VALUES ('phase-1-foundation');
