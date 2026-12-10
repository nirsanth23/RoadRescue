CREATE TABLE user_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    keycloak_subject VARCHAR(128) NOT NULL,
    email VARCHAR(255) NOT NULL,
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    full_name VARCHAR(150) NOT NULL,
    phone_number VARCHAR(30),
    preferred_language VARCHAR(8) NOT NULL DEFAULT 'EN',
    primary_role VARCHAR(32) NOT NULL,
    onboarding_status VARCHAR(32) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    version BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT uq_user_accounts_keycloak_subject UNIQUE (keycloak_subject),
    CONSTRAINT chk_user_accounts_language CHECK (preferred_language IN ('EN', 'TA', 'SI')),
    CONSTRAINT chk_user_accounts_primary_role CHECK (
        primary_role IN ('ADMIN', 'CUSTOMER', 'MECHANIC', 'TOWING_PROVIDER', 'FUEL_SUPPLIER')
    ),
    CONSTRAINT chk_user_accounts_onboarding_status CHECK (
        onboarding_status IN ('ROLE_SYNC_PENDING', 'COMPLETED')
    )
);

CREATE UNIQUE INDEX ux_user_accounts_email_lower ON user_accounts (LOWER(email));

CREATE TABLE customer_profiles (
    user_account_id UUID PRIMARY KEY REFERENCES user_accounts (id) ON DELETE CASCADE,
    city VARCHAR(100),
    emergency_contact_name VARCHAR(150),
    emergency_contact_phone VARCHAR(30),
    default_vehicle_category VARCHAR(32),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_customer_profiles_vehicle_category CHECK (
        default_vehicle_category IS NULL
        OR default_vehicle_category IN ('MOTORCYCLE', 'THREE_WHEELER', 'CAR', 'MINIVAN')
    )
);

CREATE TABLE service_providers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_account_id UUID NOT NULL UNIQUE REFERENCES user_accounts (id) ON DELETE CASCADE,
    provider_type VARCHAR(32) NOT NULL,
    operating_mode VARCHAR(32) NOT NULL,
    approval_status VARCHAR(32) NOT NULL DEFAULT 'PENDING_APPROVAL',
    display_name VARCHAR(150) NOT NULL,
    business_name VARCHAR(180),
    business_registration_number VARCHAR(100),
    national_id_number VARCHAR(64) NOT NULL,
    identity_verified BOOLEAN NOT NULL DEFAULT FALSE,
    licence_verified BOOLEAN NOT NULL DEFAULT FALSE,
    service_city VARCHAR(100) NOT NULL,
    service_district VARCHAR(100) NOT NULL,
    service_radius_km INTEGER NOT NULL,
    verification_notes TEXT,
    rejection_reason TEXT,
    reviewed_at TIMESTAMPTZ,
    reviewed_by_subject VARCHAR(128),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    version BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_service_providers_type CHECK (
        provider_type IN ('MECHANIC', 'TOWING_PROVIDER', 'FUEL_SUPPLIER')
    ),
    CONSTRAINT chk_service_providers_operating_mode CHECK (operating_mode IN ('INDIVIDUAL', 'BUSINESS')),
    CONSTRAINT chk_service_providers_approval_status CHECK (
        approval_status IN ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'SUSPENDED')
    ),
    CONSTRAINT chk_service_providers_radius CHECK (service_radius_km BETWEEN 1 AND 200),
    CONSTRAINT chk_service_providers_business_name_when_business CHECK (
        operating_mode = 'INDIVIDUAL'
        OR (business_name IS NOT NULL AND LENGTH(TRIM(business_name)) > 0)
    )
);

CREATE INDEX idx_service_providers_type_status ON service_providers (provider_type, approval_status);

CREATE TABLE provider_vehicle_categories (
    provider_id UUID NOT NULL REFERENCES service_providers (id) ON DELETE CASCADE,
    vehicle_category VARCHAR(32) NOT NULL,
    PRIMARY KEY (provider_id, vehicle_category),
    CONSTRAINT chk_provider_vehicle_category CHECK (
        vehicle_category IN ('MOTORCYCLE', 'THREE_WHEELER', 'CAR', 'MINIVAN')
    )
);

CREATE TABLE mechanic_profiles (
    provider_id UUID PRIMARY KEY REFERENCES service_providers (id) ON DELETE CASCADE,
    mobile_service_available BOOLEAN NOT NULL DEFAULT TRUE,
    workshop_address VARCHAR(255),
    trade_certificate_number VARCHAR(100),
    drivers_licence_number VARCHAR(100),
    years_of_experience INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT chk_mechanic_years_experience CHECK (years_of_experience BETWEEN 0 AND 70)
);

CREATE TABLE mechanic_specializations (
    provider_id UUID NOT NULL REFERENCES mechanic_profiles (provider_id) ON DELETE CASCADE,
    specialization VARCHAR(64) NOT NULL,
    PRIMARY KEY (provider_id, specialization)
);

CREATE TABLE towing_provider_profiles (
    provider_id UUID PRIMARY KEY REFERENCES service_providers (id) ON DELETE CASCADE,
    vehicle_registration_number VARCHAR(50) NOT NULL,
    tow_truck_type VARCHAR(32) NOT NULL,
    commercial_driver_licence_number VARCHAR(100) NOT NULL,
    carrier_permit_number VARCHAR(100) NOT NULL,
    max_load_tonnes NUMERIC(5, 2) NOT NULL,
    CONSTRAINT chk_towing_truck_type CHECK (
        tow_truck_type IN ('FLATBED', 'WHEEL_LIFT', 'INTEGRATED', 'HEAVY_RECOVERY')
    ),
    CONSTRAINT chk_towing_max_load_positive CHECK (max_load_tonnes > 0)
);

CREATE TABLE fuel_supplier_profiles (
    provider_id UUID PRIMARY KEY REFERENCES service_providers (id) ON DELETE CASCADE,
    fuel_station_affiliation VARCHAR(180),
    delivery_vehicle_registration VARCHAR(50) NOT NULL,
    fuel_transport_permit_number VARCHAR(100) NOT NULL,
    drivers_licence_number VARCHAR(100) NOT NULL,
    max_container_litres INTEGER NOT NULL,
    CONSTRAINT chk_fuel_container_litres CHECK (max_container_litres BETWEEN 5 AND 5000)
);

CREATE TABLE fuel_supplier_fuel_types (
    provider_id UUID NOT NULL REFERENCES fuel_supplier_profiles (provider_id) ON DELETE CASCADE,
    fuel_type VARCHAR(32) NOT NULL,
    PRIMARY KEY (provider_id, fuel_type),
    CONSTRAINT chk_fuel_supplier_fuel_type CHECK (
        fuel_type IN ('PETROL_92', 'PETROL_95', 'AUTO_DIESEL', 'SUPER_DIESEL')
    )
);

CREATE TABLE auth_audit_events (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    keycloak_subject VARCHAR(128) NOT NULL,
    event_type VARCHAR(64) NOT NULL,
    role_attempted VARCHAR(32),
    outcome VARCHAR(32) NOT NULL,
    detail VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_auth_audit_events_subject ON auth_audit_events (keycloak_subject, created_at DESC);
