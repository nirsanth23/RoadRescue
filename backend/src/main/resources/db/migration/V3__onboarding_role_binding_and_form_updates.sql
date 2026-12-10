ALTER TABLE user_accounts
    DROP CONSTRAINT chk_user_accounts_onboarding_status;

ALTER TABLE user_accounts
    ADD CONSTRAINT chk_user_accounts_onboarding_status CHECK (
        onboarding_status IN ('INTENT_BOUND', 'ROLE_SYNC_PENDING', 'COMPLETED')
    );

ALTER TABLE service_providers
    ALTER COLUMN operating_mode DROP NOT NULL;

ALTER TABLE service_providers
    DROP CONSTRAINT chk_service_providers_operating_mode,
    DROP CONSTRAINT chk_service_providers_business_name_when_business;

ALTER TABLE service_providers
    ADD CONSTRAINT chk_service_providers_operating_mode CHECK (
        operating_mode IS NULL OR operating_mode IN ('INDIVIDUAL', 'BUSINESS')
    ),
    ADD CONSTRAINT chk_service_providers_business_name_when_business CHECK (
        operating_mode IS NULL
        OR operating_mode = 'INDIVIDUAL'
        OR (business_name IS NOT NULL AND LENGTH(TRIM(business_name)) > 0)
    );

ALTER TABLE fuel_supplier_profiles
    ALTER COLUMN max_container_litres DROP NOT NULL;

ALTER TABLE fuel_supplier_profiles
    DROP CONSTRAINT chk_fuel_container_litres;

ALTER TABLE fuel_supplier_profiles
    ADD CONSTRAINT chk_fuel_container_litres CHECK (
        max_container_litres IS NULL OR max_container_litres BETWEEN 5 AND 5000
    );
