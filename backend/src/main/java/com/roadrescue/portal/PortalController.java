package com.roadrescue.portal;

import com.roadrescue.admin.audit.AdminAccessGuard;
import com.roadrescue.auth.CurrentUserResolver;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.UserAccountEntity;
import com.roadrescue.auth.UserRole;
import com.roadrescue.provider.ProviderAccessGuard;
import com.roadrescue.provider.ServiceProviderEntity;
import java.time.Instant;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/portals")
public class PortalController {

    private final CurrentUserResolver currentUserResolver;
    private final ProviderAccessGuard providerAccessGuard;
    private final AdminAccessGuard adminAccessGuard;

    public PortalController(
            CurrentUserResolver currentUserResolver,
            ProviderAccessGuard providerAccessGuard,
            AdminAccessGuard adminAccessGuard) {
        this.currentUserResolver = currentUserResolver;
        this.providerAccessGuard = providerAccessGuard;
        this.adminAccessGuard = adminAccessGuard;
    }

    @GetMapping("/admin/overview")
    @PreAuthorize("hasRole('ADMIN')")
    public PortalOverviewResponse adminOverview(Authentication authentication) {
        JwtPrincipal principal = adminAccessGuard.requireActiveAdmin(authentication);
        return new PortalOverviewResponse(
                UserRole.ADMIN,
                principal.fullName(),
                "Admin Portal",
                "Provider verification, service-specific pricing, reference catalogues, knowledge base, and governance controls are active.",
                List.of(
                        "Role-specific provider verification",
                        "Versioned pricing, commissions, and platform policies",
                        "Repair knowledge base & append-only audit logs"),
                Instant.now());
    }

    @GetMapping("/customer/overview")
    @PreAuthorize("hasRole('CUSTOMER')")
    public PortalOverviewResponse customerOverview(Authentication authentication) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        UserAccountEntity account = providerAccessGuard.requireCompletedAccount(principal, UserRole.CUSTOMER);
        return new PortalOverviewResponse(
                UserRole.CUSTOMER,
                account.getFullName(),
                "Customer Portal",
                "Roadside assistance requests, fuel orders, vehicle profiles, and AI diagnostics unlock in Phases 4 and 5.",
                List.of("Request roadside repair or towing (Phase 4)", "AI roadside assistant (Phase 5)"),
                Instant.now());
    }

    @GetMapping("/mechanic/overview")
    @PreAuthorize("hasRole('MECHANIC')")
    public PortalOverviewResponse mechanicOverview(Authentication authentication) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        ServiceProviderEntity provider = providerAccessGuard.requireApprovedProvider(principal, UserRole.MECHANIC);
        return new PortalOverviewResponse(
                UserRole.MECHANIC,
                provider.getDisplayName(),
                "Mechanic Portal",
                "Live repair dispatch, inspection quotations, and earnings tracking unlock in Phase 6.",
                List.of("Accept nearby repair requests (Phase 6)", "Submit itemised repair quotes (Phase 6)"),
                Instant.now());
    }

    @GetMapping("/towing/overview")
    @PreAuthorize("hasRole('TOWING_PROVIDER')")
    public PortalOverviewResponse towingOverview(Authentication authentication) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        ServiceProviderEntity provider =
                providerAccessGuard.requireApprovedProvider(principal, UserRole.TOWING_PROVIDER);
        return new PortalOverviewResponse(
                UserRole.TOWING_PROVIDER,
                provider.getDisplayName(),
                "Towing Provider Portal",
                "Recovery dispatch, distance fare calculations, and live route tracking unlock in Phase 7.",
                List.of("Accept towing dispatch requests (Phase 7)", "Live recovery status updates (Phase 7)"),
                Instant.now());
    }

    @GetMapping("/fuel/overview")
    @PreAuthorize("hasRole('FUEL_SUPPLIER')")
    public PortalOverviewResponse fuelOverview(Authentication authentication) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        ServiceProviderEntity provider = providerAccessGuard.requireApprovedProvider(principal, UserRole.FUEL_SUPPLIER);
        return new PortalOverviewResponse(
                UserRole.FUEL_SUPPLIER,
                provider.getDisplayName(),
                "Fuel Supplier Portal",
                "Emergency petrol and diesel delivery orders and fuel station stock controls unlock in Phase 8.",
                List.of("Manage available fuel grades (Phase 8)", "Fulfil emergency fuel orders (Phase 8)"),
                Instant.now());
    }

    public record PortalOverviewResponse(
            UserRole role,
            String displayName,
            String portalTitle,
            String summary,
            List<String> upcomingModules,
            Instant checkedAt) {}
}
