package com.roadrescue.admin.provider;

import com.roadrescue.provider.MechanicProfileEntity;
import com.roadrescue.provider.OperatingMode;
import com.roadrescue.provider.ServiceProviderEntity;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

@Component
public class ProviderChecklistPolicy {

    /**
     * Authoritatively derives the checklist items and mandatory applicability from backend provider
     * profile data. Frontends or callers cannot mark required checks as non-applicable.
     */
    public List<ChecklistRule> resolveChecklistRules(
            ServiceProviderEntity provider, MechanicProfileEntity mechanicProfile) {
        List<ChecklistRule> rules = new ArrayList<>();
        rules.add(new ChecklistRule(
                ProviderVerificationCheckCode.NATIONAL_IDENTITY,
                true,
                true,
                "Verify submitted national ID or passport reference against applicant identity."));

        switch (provider.getProviderType()) {
            case MECHANIC -> {
                boolean mobile = mechanicProfile != null && mechanicProfile.isMobileServiceAvailable();
                boolean business = provider.getOperatingMode() == OperatingMode.BUSINESS;
                rules.add(new ChecklistRule(
                        ProviderVerificationCheckCode.MECHANIC_TRADE_COMPETENCY,
                        true,
                        true,
                        "Review repair specializations, experience, and optional trade/NVQ certificate reference."));
                rules.add(new ChecklistRule(
                        ProviderVerificationCheckCode.MECHANIC_DRIVERS_LICENCE,
                        mobile,
                        mobile,
                        mobile
                                ? "Required because this mechanic offers mobile on-site roadside repairs."
                                : "Not required for workshop-only mechanics."));
                rules.add(new ChecklistRule(
                        ProviderVerificationCheckCode.MECHANIC_WORKSHOP_ADDRESS,
                        !mobile,
                        !mobile,
                        !mobile
                                ? "Required because this mechanic operates from a fixed workshop address."
                                : "Optional for mobile-dispatched independent mechanics."));
                rules.add(new ChecklistRule(
                        ProviderVerificationCheckCode.BUSINESS_REGISTRATION,
                        business,
                        business,
                        business
                                ? "Required for registered business garages."
                                : "Not required for independent mechanics."));
            }
            case TOWING_PROVIDER -> {
                boolean business = provider.getOperatingMode() == OperatingMode.BUSINESS;
                rules.add(new ChecklistRule(
                        ProviderVerificationCheckCode.TOWING_COMMERCIAL_LICENCE,
                        true,
                        true,
                        "Verify commercial driving licence reference submitted by the towing operator."));
                rules.add(new ChecklistRule(
                        ProviderVerificationCheckCode.TOWING_CARRIER_PERMIT,
                        true,
                        true,
                        "Verify carrier / recovery transport authorization reference."));
                rules.add(new ChecklistRule(
                        ProviderVerificationCheckCode.TOWING_VEHICLE_CAPACITY,
                        true,
                        true,
                        "Verify recovery truck registration, truck type, and declared load capacity."));
                rules.add(new ChecklistRule(
                        ProviderVerificationCheckCode.BUSINESS_REGISTRATION,
                        business,
                        business,
                        business
                                ? "Required for registered towing businesses."
                                : "Not required for independent owner-operators."));
            }
            case FUEL_SUPPLIER -> {
                rules.add(new ChecklistRule(
                        ProviderVerificationCheckCode.FUEL_TRANSPORT_PERMIT,
                        true,
                        true,
                        "Verify fuel transport permit or dealer authorization reference."));
                rules.add(new ChecklistRule(
                        ProviderVerificationCheckCode.FUEL_DRIVERS_LICENCE,
                        true,
                        true,
                        "Verify delivery driver's licence reference."));
                rules.add(new ChecklistRule(
                        ProviderVerificationCheckCode.FUEL_DELIVERY_VEHICLE,
                        true,
                        true,
                        "Verify delivery vehicle registration and declared fuel grades."));
                rules.add(
                        new ChecklistRule(
                                ProviderVerificationCheckCode.FUEL_SAFE_CONTAINER_COMPLIANCE,
                                true,
                                true,
                                "Platform verification requirement: confirm supplier compliance with approved fuel-safe containers (separate from configurable per-request fuel limit policy)."));
                rules.add(
                        new ChecklistRule(
                                ProviderVerificationCheckCode.BUSINESS_REGISTRATION,
                                false,
                                false,
                                "Not required for fuel supplier onboarding; partner fuel station affiliation remains optional."));
            }
        }
        return List.copyOf(rules);
    }

    public record ChecklistRule(
            ProviderVerificationCheckCode checkCode,
            boolean applicable,
            boolean mandatoryForApproval,
            String guidance) {}
}
