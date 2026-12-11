package com.roadrescue.auth;

import com.roadrescue.provider.ApprovalStatus;
import com.roadrescue.provider.OperatingMode;
import com.roadrescue.provider.ProviderType;
import java.util.Set;
import java.util.UUID;

public record AuthSessionDto(
        String subject,
        String email,
        boolean emailVerified,
        String fullName,
        String phoneNumber,
        PreferredLanguage preferredLanguage,
        UserRole primaryRole,
        boolean onboardingRequired,
        OnboardingStatus onboardingStatus,
        boolean roleSyncPending,
        AccountStatus accountStatus,
        String accountStatusReason,
        ProviderSummaryDto providerSummary,
        boolean canAccessServiceOperations) {

    public record ProviderSummaryDto(
            UUID id,
            ProviderType providerType,
            OperatingMode operatingMode,
            ApprovalStatus approvalStatus,
            String displayName,
            String businessName,
            boolean identityVerified,
            boolean licenceVerified,
            String serviceCity,
            String serviceDistrict,
            int serviceRadiusKm,
            Set<VehicleCategory> supportedVehicleCategories,
            String rejectionReason,
            String verificationNotes) {}
}
