ALTER TABLE user_accounts
    ADD COLUMN account_status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN keycloak_sync_status VARCHAR(32) NOT NULL DEFAULT 'SYNCED',
    ADD COLUMN status_reason TEXT,
    ADD COLUMN sync_error_detail VARCHAR(500),
    ADD COLUMN status_updated_at TIMESTAMPTZ,
    ADD COLUMN status_updated_by_subject VARCHAR(128);

ALTER TABLE user_accounts
    ADD CONSTRAINT chk_user_accounts_account_status CHECK (account_status IN ('ACTIVE', 'SUSPENDED')),
    ADD CONSTRAINT chk_user_accounts_keycloak_sync_status CHECK (
        keycloak_sync_status IN ('SYNCED', 'SUSPEND_SYNC_PENDING', 'REACTIVATE_SYNC_PENDING')
    );

CREATE INDEX idx_user_accounts_role_account_status
    ON user_accounts (primary_role, account_status);

CREATE INDEX idx_user_accounts_sync_pending
    ON user_accounts (keycloak_sync_status)
    WHERE keycloak_sync_status <> 'SYNCED';

CREATE TABLE provider_verification_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider_id UUID NOT NULL REFERENCES service_providers (id) ON DELETE CASCADE,
    check_code VARCHAR(64) NOT NULL,
    applicable BOOLEAN NOT NULL DEFAULT TRUE,
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    notes TEXT,
    verified_by_subject VARCHAR(128),
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_provider_verification_item UNIQUE (provider_id, check_code),
    CONSTRAINT chk_provider_verification_code CHECK (
        check_code IN (
            'NATIONAL_IDENTITY',
            'BUSINESS_REGISTRATION',
            'MECHANIC_DRIVERS_LICENCE',
            'MECHANIC_WORKSHOP_ADDRESS',
            'MECHANIC_TRADE_COMPETENCY',
            'TOWING_COMMERCIAL_LICENCE',
            'TOWING_CARRIER_PERMIT',
            'TOWING_VEHICLE_CAPACITY',
            'FUEL_TRANSPORT_PERMIT',
            'FUEL_DRIVERS_LICENCE',
            'FUEL_DELIVERY_VEHICLE',
            'FUEL_SAFE_CONTAINER_COMPLIANCE'
        )
    )
);

CREATE INDEX idx_provider_verification_items_provider
    ON provider_verification_items (provider_id);

CREATE TABLE vehicle_brands (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    country_of_origin VARCHAR(100),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    version BIGINT NOT NULL DEFAULT 0
);

CREATE UNIQUE INDEX ux_vehicle_brands_name_lower
    ON vehicle_brands (LOWER(name));

CREATE TABLE vehicle_models (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    brand_id UUID NOT NULL REFERENCES vehicle_brands (id) ON DELETE RESTRICT,
    name VARCHAR(120) NOT NULL,
    vehicle_category VARCHAR(32) NOT NULL,
    year_from INTEGER,
    year_to INTEGER,
    fuel_type_hint VARCHAR(32),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    version BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_vehicle_models_category CHECK (
        vehicle_category IN ('MOTORCYCLE', 'THREE_WHEELER', 'CAR', 'MINIVAN')
    ),
    CONSTRAINT chk_vehicle_models_year_from CHECK (
        year_from IS NULL OR year_from BETWEEN 1950 AND 2100
    ),
    CONSTRAINT chk_vehicle_models_year_to CHECK (
        year_to IS NULL OR (year_to BETWEEN 1950 AND 2100 AND (year_from IS NULL OR year_to >= year_from))
    )
);

CREATE UNIQUE INDEX ux_vehicle_models_unique_lower
    ON vehicle_models (brand_id, LOWER(name), vehicle_category);

CREATE TABLE mechanic_standard_pricings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_group_id UUID NOT NULL,
    version_number INTEGER NOT NULL CHECK (version_number >= 1),
    service_code VARCHAR(64) NOT NULL,
    title VARCHAR(150) NOT NULL,
    description TEXT,
    vehicle_category VARCHAR(32) NOT NULL,
    fixed_price NUMERIC(12, 2) NOT NULL CHECK (fixed_price >= 0),
    currency CHAR(3) NOT NULL DEFAULT 'LKR',
    effective_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    effective_to TIMESTAMPTZ,
    is_current BOOLEAN NOT NULL DEFAULT TRUE,
    created_by_subject VARCHAR(128) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_mechanic_pricing_group_version UNIQUE (rule_group_id, version_number),
    CONSTRAINT chk_mechanic_pricing_vehicle_category CHECK (
        vehicle_category IN ('MOTORCYCLE', 'THREE_WHEELER', 'CAR', 'MINIVAN')
    )
);

CREATE UNIQUE INDEX ux_mechanic_pricing_current_code_category
    ON mechanic_standard_pricings (UPPER(service_code), vehicle_category)
    WHERE is_current = TRUE;

CREATE TABLE towing_pricing_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_group_id UUID NOT NULL,
    version_number INTEGER NOT NULL CHECK (version_number >= 1),
    vehicle_category VARCHAR(32) NOT NULL,
    tow_truck_type VARCHAR(32),
    title VARCHAR(150) NOT NULL,
    base_charge NUMERIC(12, 2) NOT NULL CHECK (base_charge >= 0),
    included_base_km NUMERIC(6, 2) NOT NULL CHECK (included_base_km >= 0),
    per_km_rate NUMERIC(12, 2) NOT NULL CHECK (per_km_rate >= 0),
    minimum_charge NUMERIC(12, 2) NOT NULL CHECK (minimum_charge >= 0),
    currency CHAR(3) NOT NULL DEFAULT 'LKR',
    effective_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    effective_to TIMESTAMPTZ,
    is_current BOOLEAN NOT NULL DEFAULT TRUE,
    created_by_subject VARCHAR(128) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_towing_pricing_group_version UNIQUE (rule_group_id, version_number),
    CONSTRAINT chk_towing_pricing_vehicle_category CHECK (
        vehicle_category IN ('MOTORCYCLE', 'THREE_WHEELER', 'CAR', 'MINIVAN')
    ),
    CONSTRAINT chk_towing_pricing_truck_type CHECK (
        tow_truck_type IS NULL OR tow_truck_type IN ('FLATBED', 'WHEEL_LIFT', 'INTEGRATED', 'HEAVY_RECOVERY')
    )
);

CREATE UNIQUE INDEX ux_towing_pricing_current_scope
    ON towing_pricing_rules (vehicle_category, COALESCE(tow_truck_type, 'DEFAULT'))
    WHERE is_current = TRUE;

CREATE TABLE fuel_delivery_pricing_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_group_id UUID NOT NULL,
    version_number INTEGER NOT NULL CHECK (version_number >= 1),
    vehicle_category VARCHAR(32),
    title VARCHAR(150) NOT NULL,
    standard_delivery_fee NUMERIC(12, 2) NOT NULL CHECK (standard_delivery_fee >= 0),
    currency CHAR(3) NOT NULL DEFAULT 'LKR',
    notes TEXT,
    effective_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    effective_to TIMESTAMPTZ,
    is_current BOOLEAN NOT NULL DEFAULT TRUE,
    created_by_subject VARCHAR(128) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_fuel_pricing_group_version UNIQUE (rule_group_id, version_number),
    CONSTRAINT chk_fuel_pricing_vehicle_category CHECK (
        vehicle_category IS NULL OR vehicle_category IN ('MOTORCYCLE', 'THREE_WHEELER', 'CAR', 'MINIVAN')
    )
);

CREATE UNIQUE INDEX ux_fuel_pricing_current_scope
    ON fuel_delivery_pricing_rules (COALESCE(vehicle_category, 'ALL'))
    WHERE is_current = TRUE;

CREATE TABLE platform_commission_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_group_id UUID NOT NULL,
    version_number INTEGER NOT NULL CHECK (version_number >= 1),
    service_type VARCHAR(32) NOT NULL,
    commission_percentage NUMERIC(5, 2) NOT NULL CHECK (commission_percentage >= 0 AND commission_percentage <= 100),
    basis_description VARCHAR(255) NOT NULL,
    notes TEXT,
    effective_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    effective_to TIMESTAMPTZ,
    is_current BOOLEAN NOT NULL DEFAULT TRUE,
    created_by_subject VARCHAR(128) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_commission_group_version UNIQUE (rule_group_id, version_number),
    CONSTRAINT chk_commission_service_type CHECK (
        service_type IN ('MECHANIC_REPAIR', 'TOWING', 'FUEL_DELIVERY')
    )
);

CREATE UNIQUE INDEX ux_platform_commission_current_type
    ON platform_commission_rules (service_type)
    WHERE is_current = TRUE;

CREATE TABLE spare_parts_catalog (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    part_code VARCHAR(64) NOT NULL UNIQUE,
    part_name VARCHAR(160) NOT NULL,
    category VARCHAR(32) NOT NULL,
    vehicle_category VARCHAR(32) NOT NULL,
    brand_id UUID REFERENCES vehicle_brands (id) ON DELETE RESTRICT,
    compatible_model_note VARCHAR(200),
    unit VARCHAR(24) NOT NULL,
    min_indicative_price NUMERIC(12, 2) NOT NULL CHECK (min_indicative_price >= 0),
    max_indicative_price NUMERIC(12, 2) NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'LKR',
    part_grade VARCHAR(24) NOT NULL,
    notes TEXT,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    version BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_spare_parts_category CHECK (
        category IN ('BATTERY', 'TYRE', 'BRAKE', 'IGNITION', 'FLUID_FILTER', 'BELT_HOSE', 'ELECTRICAL', 'OTHER')
    ),
    CONSTRAINT chk_spare_parts_vehicle_category CHECK (
        vehicle_category IN ('MOTORCYCLE', 'THREE_WHEELER', 'CAR', 'MINIVAN')
    ),
    CONSTRAINT chk_spare_parts_unit CHECK (unit IN ('PIECE', 'SET', 'LITRE')),
    CONSTRAINT chk_spare_parts_grade CHECK (part_grade IN ('OEM', 'AFTERMARKET', 'BOTH')),
    CONSTRAINT chk_spare_parts_price_range CHECK (max_indicative_price >= min_indicative_price)
);

CREATE TABLE platform_policies (
    policy_key VARCHAR(64) PRIMARY KEY,
    policy_value VARCHAR(120) NOT NULL,
    value_type VARCHAR(16) NOT NULL CHECK (value_type IN ('INTEGER', 'DECIMAL', 'BOOLEAN', 'STRING')),
    unit VARCHAR(32),
    description TEXT NOT NULL,
    updated_by_subject VARCHAR(128),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    version BIGINT NOT NULL DEFAULT 0
);

INSERT INTO platform_policies (policy_key, policy_value, value_type, unit, description)
VALUES (
    'FUEL_MAX_EMERGENCY_DELIVERY_LITRES',
    '2',
    'DECIMAL',
    'LITRES',
    'Proposed initial configurable emergency fuel delivery limit per request (not a fixed legal cap).'
);

CREATE TABLE repair_knowledge_articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(120) NOT NULL UNIQUE,
    title VARCHAR(200) NOT NULL,
    vehicle_category VARCHAR(32),
    symptom_category VARCHAR(40) NOT NULL,
    language VARCHAR(8) NOT NULL,
    severity_level VARCHAR(32) NOT NULL,
    summary TEXT NOT NULL,
    symptoms_markdown TEXT NOT NULL,
    safe_checks_markdown TEXT NOT NULL,
    do_not_do_markdown TEXT NOT NULL,
    recommended_service_type VARCHAR(32) NOT NULL,
    source_reference VARCHAR(255),
    publish_status VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
    embedding_status VARCHAR(24) NOT NULL DEFAULT 'PENDING_EMBEDDING',
    created_by_subject VARCHAR(128) NOT NULL,
    updated_by_subject VARCHAR(128) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    version BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_kb_vehicle_category CHECK (
        vehicle_category IS NULL OR vehicle_category IN ('MOTORCYCLE', 'THREE_WHEELER', 'CAR', 'MINIVAN')
    ),
    CONSTRAINT chk_kb_symptom_category CHECK (
        symptom_category IN (
            'ENGINE_NO_START',
            'BATTERY_ELECTRICAL',
            'FLAT_TYRE',
            'OVERHEATING',
            'FUEL_ISSUE',
            'BRAKES_STEERING',
            'TRANSMISSION',
            'GENERAL'
        )
    ),
    CONSTRAINT chk_kb_language CHECK (language IN ('EN', 'TA', 'SI')),
    CONSTRAINT chk_kb_severity CHECK (
        severity_level IN ('LOW_DIY_SAFE', 'MODERATE_INSPECT', 'HIGH_TOW_RECOMMENDED', 'CRITICAL_STOP_DRIVING')
    ),
    CONSTRAINT chk_kb_recommended_service CHECK (
        recommended_service_type IN ('ROADSIDE_REPAIR', 'TOWING', 'FUEL_DELIVERY')
    ),
    CONSTRAINT chk_kb_publish_status CHECK (publish_status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    CONSTRAINT chk_kb_embedding_status CHECK (embedding_status IN ('PENDING_EMBEDDING', 'SYNCED', 'STALE'))
);

CREATE TABLE admin_audit_logs (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor_subject VARCHAR(128) NOT NULL,
    actor_email VARCHAR(255) NOT NULL,
    action_type VARCHAR(64) NOT NULL,
    target_type VARCHAR(64) NOT NULL,
    target_id VARCHAR(128) NOT NULL,
    outcome VARCHAR(24) NOT NULL CHECK (outcome IN ('SUCCESS', 'FAILED', 'PARTIAL_FAILURE')),
    summary VARCHAR(500) NOT NULL,
    before_state JSONB,
    after_state JSONB,
    failure_detail VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_admin_audit_logs_created ON admin_audit_logs (created_at DESC);
CREATE INDEX idx_admin_audit_logs_target ON admin_audit_logs (target_type, target_id, created_at DESC);
CREATE INDEX idx_admin_audit_logs_actor ON admin_audit_logs (actor_subject, created_at DESC);

CREATE OR REPLACE FUNCTION prevent_admin_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'admin_audit_logs is append-only; updates and deletes are prohibited.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_admin_audit_logs_immutable
    BEFORE UPDATE OR DELETE ON admin_audit_logs
    FOR EACH ROW
    EXECUTE FUNCTION prevent_admin_audit_log_mutation();

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'roadrescue_app') THEN
        EXECUTE 'REVOKE UPDATE, DELETE, TRUNCATE ON TABLE admin_audit_logs FROM roadrescue_app';
    END IF;
END
$$;
