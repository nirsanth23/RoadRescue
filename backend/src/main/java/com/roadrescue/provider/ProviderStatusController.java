package com.roadrescue.provider;

import com.roadrescue.auth.CurrentUserResolver;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.UserRole;
import com.roadrescue.auth.VehicleCategory;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/provider")
public class ProviderStatusController {

    private final CurrentUserResolver currentUserResolver;
    private final ProviderAccessGuard providerAccessGuard;

    public ProviderStatusController(CurrentUserResolver currentUserResolver, ProviderAccessGuard providerAccessGuard) {
        this.currentUserResolver = currentUserResolver;
        this.providerAccessGuard = providerAccessGuard;
    }

    @GetMapping("/status")
    @PreAuthorize("hasAnyRole('MECHANIC', 'TOWING_PROVIDER', 'FUEL_SUPPLIER')")
    public ProviderStatusResponse getProviderStatus(Authentication authentication) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        ServiceProviderEntity provider = providerAccessGuard.requireProviderProfile(principal);
        return new ProviderStatusResponse(
                provider.getId(),
                provider.getProviderType(),
                provider.getOperatingMode(),
                provider.getApprovalStatus(),
                provider.getDisplayName(),
                provider.getBusinessName(),
                provider.isIdentityVerified(),
                provider.isLicenceVerified(),
                provider.canOperate(),
                provider.getServiceCity(),
                provider.getServiceDistrict(),
                provider.getServiceRadiusKm(),
                provider.getSupportedVehicleCategories(),
                provider.getRejectionReason(),
                provider.getVerificationNotes(),
                provider.getReviewedAt());
    }

    @GetMapping("/operations/eligibility")
    @PreAuthorize("hasAnyRole('MECHANIC', 'TOWING_PROVIDER', 'FUEL_SUPPLIER')")
    public ServiceEligibilityResponse checkServiceOperationsEligibility(Authentication authentication) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        UserRole providerRole = principal.tokenRoles().stream()
                .filter(UserRole::isProvider)
                .findFirst()
                .orElse(UserRole.MECHANIC);
        ServiceProviderEntity provider = providerAccessGuard.requireApprovedProvider(principal, providerRole);
        return new ServiceEligibilityResponse(true, provider.getProviderType(), provider.getApprovalStatus());
    }

    public record ProviderStatusResponse(
            UUID id,
            ProviderType providerType,
            OperatingMode operatingMode,
            ApprovalStatus approvalStatus,
            String displayName,
            String businessName,
            boolean identityVerified,
            boolean licenceVerified,
            boolean canAccessServiceOperations,
            String serviceCity,
            String serviceDistrict,
            int serviceRadiusKm,
            Set<VehicleCategory> supportedVehicleCategories,
            String rejectionReason,
            String verificationNotes,
            Instant reviewedAt) {}

    public record ServiceEligibilityResponse(
            boolean eligible, ProviderType providerType, ApprovalStatus approvalStatus) {}
}
