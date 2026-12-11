package com.roadrescue.admin.provider;

public enum ProviderVerificationCheckCode {
    NATIONAL_IDENTITY("National Identity Verification", true),
    BUSINESS_REGISTRATION("Business Registration Verification", false),
    MECHANIC_DRIVERS_LICENCE("Mobile Mechanic Driver Licence Verification", false),
    MECHANIC_WORKSHOP_ADDRESS("Garage / Workshop Address Verification", false),
    MECHANIC_TRADE_COMPETENCY("Mechanic Credentials & Trade Competency Review", false),
    TOWING_COMMERCIAL_LICENCE("Commercial Driving Licence Verification", false),
    TOWING_CARRIER_PERMIT("Carrier / Recovery Transport Permit Verification", false),
    TOWING_VEHICLE_CAPACITY("Recovery Vehicle Registration & Load Capacity Review", false),
    FUEL_TRANSPORT_PERMIT("Fuel Transport Permit / Dealer Authorization Check", false),
    FUEL_DRIVERS_LICENCE("Fuel Delivery Driver Licence Check", false),
    FUEL_DELIVERY_VEHICLE("Fuel Delivery Vehicle & Supported Grades Review", false),
    FUEL_SAFE_CONTAINER_COMPLIANCE("Platform Approved Fuel-Safe Container Compliance", false);

    private final String label;
    private final boolean identityCheck;

    ProviderVerificationCheckCode(String label, boolean identityCheck) {
        this.label = label;
        this.identityCheck = identityCheck;
    }

    public String label() {
        return label;
    }

    public boolean isIdentityCheck() {
        return identityCheck;
    }
}
