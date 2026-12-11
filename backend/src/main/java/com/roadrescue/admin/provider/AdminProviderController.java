package com.roadrescue.admin.provider;

import com.roadrescue.admin.account.AccountSuspensionPersistenceService;
import com.roadrescue.admin.audit.AdminAccessGuard;
import com.roadrescue.auth.AccountStatus;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.KeycloakSyncStatus;
import com.roadrescue.provider.ApprovalStatus;
import com.roadrescue.provider.OperatingMode;
import com.roadrescue.provider.ProviderType;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/providers")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin Providers", description = "Role-specific provider verification and lifecycle management")
public class AdminProviderController {

    private final AdminAccessGuard adminAccessGuard;
    private final ProviderVerificationService verificationService;

    public AdminProviderController(AdminAccessGuard adminAccessGuard, ProviderVerificationService verificationService) {
        this.adminAccessGuard = adminAccessGuard;
        this.verificationService = verificationService;
    }

    @GetMapping
    @Operation(summary = "Search paginated mechanics, towing providers, and fuel suppliers")
    public Page<ProviderVerificationService.AdminProviderSummaryDto> listProviders(
            Authentication authentication,
            @RequestParam(required = false) ProviderType type,
            @RequestParam(required = false) ApprovalStatus status,
            @RequestParam(required = false) OperatingMode operatingMode,
            @RequestParam(required = false) KeycloakSyncStatus syncStatus,
            @RequestParam(required = false) String query,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        adminAccessGuard.requireActiveAdmin(authentication);
        return verificationService.listProviders(type, status, operatingMode, syncStatus, query, page, size);
    }

    @GetMapping("/{providerId}")
    @Operation(summary = "Inspect full provider profile, typed credentials, and verification checklist")
    public ProviderVerificationService.AdminProviderDetailDto getProvider(
            Authentication authentication, @PathVariable UUID providerId) {
        adminAccessGuard.requireActiveAdmin(authentication);
        return verificationService.getProviderDetail(providerId);
    }

    @PutMapping("/{providerId}/verification")
    @Operation(summary = "Update provider verification checklist items and reviewer notes")
    public ProviderVerificationService.AdminProviderDetailDto updateVerification(
            Authentication authentication,
            @PathVariable UUID providerId,
            @Valid @RequestBody ChecklistUpdatePayload request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        return verificationService.updateVerificationChecklist(
                actor,
                providerId,
                new ProviderVerificationService.UpdateChecklistRequest(
                        request.items(), request.verificationNotes(), request.version()));
    }

    @PostMapping("/{providerId}/approve")
    @Operation(summary = "Approve provider once mandatory type-specific verification checks pass")
    public ProviderVerificationService.AdminProviderDetailDto approve(
            Authentication authentication,
            @PathVariable UUID providerId,
            @RequestBody(required = false) DecisionPayload request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        DecisionPayload safe = request == null ? new DecisionPayload(null, null, null) : request;
        return verificationService.approveProvider(
                actor,
                providerId,
                new ProviderVerificationService.DecisionRequest(safe.reason(), safe.notes(), safe.version()));
    }

    @PostMapping("/{providerId}/reject")
    @Operation(summary = "Reject provider application with mandatory reason")
    public ProviderVerificationService.AdminProviderDetailDto reject(
            Authentication authentication, @PathVariable UUID providerId, @Valid @RequestBody DecisionPayload request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        return verificationService.rejectProvider(
                actor,
                providerId,
                new ProviderVerificationService.DecisionRequest(request.reason(), request.notes(), request.version()));
    }

    @PostMapping("/{providerId}/suspend")
    @Operation(summary = "Suspend provider service operations with mandatory reason")
    public ProviderVerificationService.AdminProviderDetailDto suspend(
            Authentication authentication, @PathVariable UUID providerId, @Valid @RequestBody DecisionPayload request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        return verificationService.suspendProvider(
                actor,
                providerId,
                new ProviderVerificationService.DecisionRequest(request.reason(), request.notes(), request.version()));
    }

    @PostMapping("/{providerId}/reactivate")
    @Operation(summary = "Reactivate a suspended provider profile (blocked if user account is independently suspended)")
    public ProviderVerificationService.AdminProviderDetailDto reactivate(
            Authentication authentication,
            @PathVariable UUID providerId,
            @RequestBody(required = false) DecisionPayload request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        DecisionPayload safe = request == null ? new DecisionPayload(null, null, null) : request;
        return verificationService.reactivateProvider(
                actor,
                providerId,
                new ProviderVerificationService.DecisionRequest(safe.reason(), safe.notes(), safe.version()));
    }

    @PatchMapping("/{providerId}/account-status")
    @Operation(
            summary = "Suspend or reactivate the provider's underlying user account separately from provider approval")
    public AccountSuspensionPersistenceService.AccountSyncSummaryDto updateAccountStatus(
            Authentication authentication,
            @PathVariable UUID providerId,
            @Valid @RequestBody AccountStatusPayload request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        return verificationService.updateProviderUserAccountStatus(
                actor, providerId, request.accountStatus(), request.reason(), request.version());
    }

    public record ChecklistUpdatePayload(
            @NotEmpty(message = "Verification checklist items are required.")
                    List<ProviderVerificationService.ChecklistItemUpdate> items,
            @Size(max = 1000) String verificationNotes,
            Long version) {}

    public record DecisionPayload(@Size(max = 500) String reason, @Size(max = 1000) String notes, Long version) {}

    public record AccountStatusPayload(
            @NotNull(message = "Target account status is required.") AccountStatus accountStatus,
            @Size(max = 500) String reason,
            Long version) {}
}
