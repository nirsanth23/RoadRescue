package com.roadrescue.auth;

public enum UserRole {
    ADMIN,
    CUSTOMER,
    MECHANIC,
    TOWING_PROVIDER,
    FUEL_SUPPLIER;

    public boolean isProvider() {
        return this == MECHANIC || this == TOWING_PROVIDER || this == FUEL_SUPPLIER;
    }

    public boolean isPublicOnboardingAllowed() {
        return this != ADMIN;
    }
}
