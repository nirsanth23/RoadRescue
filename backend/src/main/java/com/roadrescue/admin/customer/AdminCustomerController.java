package com.roadrescue.admin.customer;

import com.roadrescue.admin.account.AccountSuspensionPersistenceService;
import com.roadrescue.admin.account.AccountSuspensionService;
import com.roadrescue.admin.audit.AdminAccessGuard;
import com.roadrescue.auth.AccountStatus;
import com.roadrescue.auth.CustomerProfileEntity;
import com.roadrescue.auth.CustomerProfileRepository;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.KeycloakSyncStatus;
import com.roadrescue.auth.OnboardingStatus;
import com.roadrescue.auth.PreferredLanguage;
import com.roadrescue.auth.UserAccountEntity;
import com.roadrescue.auth.UserAccountRepository;
import com.roadrescue.auth.UserRole;
import com.roadrescue.common.exception.NotFoundException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/customers")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin Customers", description = "Customer directory and account suspension governance")
public class AdminCustomerController {

    private final AdminAccessGuard adminAccessGuard;
    private final UserAccountRepository userAccountRepository;
    private final CustomerProfileRepository customerProfileRepository;
    private final AccountSuspensionService accountSuspensionService;

    public AdminCustomerController(
            AdminAccessGuard adminAccessGuard,
            UserAccountRepository userAccountRepository,
            CustomerProfileRepository customerProfileRepository,
            AccountSuspensionService accountSuspensionService) {
        this.adminAccessGuard = adminAccessGuard;
        this.userAccountRepository = userAccountRepository;
        this.customerProfileRepository = customerProfileRepository;
        this.accountSuspensionService = accountSuspensionService;
    }

    @GetMapping
    @Transactional(readOnly = true)
    @Operation(summary = "Search paginated registered and onboarding-bound customer accounts")
    public Page<AdminCustomerSummaryDto> listCustomers(
            Authentication authentication,
            @RequestParam(required = false) String query,
            @RequestParam(required = false) AccountStatus accountStatus,
            @RequestParam(required = false) OnboardingStatus onboardingStatus,
            @RequestParam(required = false) PreferredLanguage language,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        adminAccessGuard.requireActiveAdmin(authentication);
        PageRequest pageRequest = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        String search = query == null || query.isBlank() ? null : query.trim();
        return userAccountRepository
                .searchCustomers(accountStatus, onboardingStatus, language, search, pageRequest)
                .map(account -> {
                    CustomerProfileEntity profile =
                            customerProfileRepository.findById(account.getId()).orElse(null);
                    return AdminCustomerSummaryDto.from(account, profile);
                });
    }

    @GetMapping("/{userId}")
    @Transactional(readOnly = true)
    @Operation(summary = "Inspect full customer account and profile details")
    public AdminCustomerDetailDto getCustomer(Authentication authentication, @PathVariable UUID userId) {
        adminAccessGuard.requireActiveAdmin(authentication);
        UserAccountEntity account = userAccountRepository
                .findById(userId)
                .filter(u -> u.getPrimaryRole() == UserRole.CUSTOMER)
                .orElseThrow(() -> new NotFoundException("Customer account not found."));
        CustomerProfileEntity profile =
                customerProfileRepository.findById(account.getId()).orElse(null);
        return AdminCustomerDetailDto.from(account, profile);
    }

    @PatchMapping("/{userId}/status")
    @Operation(summary = "Suspend or reactivate a customer account with Keycloak synchronization")
    public AccountSuspensionPersistenceService.AccountSyncSummaryDto updateCustomerStatus(
            Authentication authentication,
            @PathVariable UUID userId,
            @Valid @RequestBody UpdateCustomerAccountStatusRequest request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        return accountSuspensionService.updateAccountStatus(
                actor, userId, request.accountStatus(), request.reason(), request.version(), UserRole.CUSTOMER);
    }

    public record UpdateCustomerAccountStatusRequest(
            @NotNull(message = "Target account status is required.") AccountStatus accountStatus,
            @Size(max = 500) String reason,
            Long version) {}

    public record AdminCustomerSummaryDto(
            UUID userId,
            String email,
            boolean emailVerified,
            String fullName,
            String phoneNumber,
            PreferredLanguage preferredLanguage,
            String city,
            OnboardingStatus onboardingStatus,
            AccountStatus accountStatus,
            KeycloakSyncStatus keycloakSyncStatus,
            Instant createdAt,
            long version) {

        static AdminCustomerSummaryDto from(UserAccountEntity account, CustomerProfileEntity profile) {
            return new AdminCustomerSummaryDto(
                    account.getId(),
                    account.getEmail(),
                    account.isEmailVerified(),
                    account.getFullName(),
                    account.getPhoneNumber(),
                    account.getPreferredLanguage(),
                    profile != null ? profile.getCity() : null,
                    account.getOnboardingStatus(),
                    account.getAccountStatus(),
                    account.getKeycloakSyncStatus(),
                    account.getCreatedAt(),
                    account.getVersion());
        }
    }

    public record AdminCustomerDetailDto(
            UUID userId,
            String keycloakSubject,
            String email,
            boolean emailVerified,
            String fullName,
            String phoneNumber,
            PreferredLanguage preferredLanguage,
            String city,
            String emergencyContactName,
            String emergencyContactPhone,
            String legacyVehicleCategory,
            OnboardingStatus onboardingStatus,
            AccountStatus accountStatus,
            KeycloakSyncStatus keycloakSyncStatus,
            String statusReason,
            String syncErrorDetail,
            Instant statusUpdatedAt,
            Instant createdAt,
            Instant updatedAt,
            long version) {

        static AdminCustomerDetailDto from(UserAccountEntity account, CustomerProfileEntity profile) {
            return new AdminCustomerDetailDto(
                    account.getId(),
                    account.getKeycloakSubject(),
                    account.getEmail(),
                    account.isEmailVerified(),
                    account.getFullName(),
                    account.getPhoneNumber(),
                    account.getPreferredLanguage(),
                    profile != null ? profile.getCity() : null,
                    profile != null ? profile.getEmergencyContactName() : null,
                    profile != null ? profile.getEmergencyContactPhone() : null,
                    profile != null && profile.getDefaultVehicleCategory() != null
                            ? profile.getDefaultVehicleCategory().name()
                            : null,
                    account.getOnboardingStatus(),
                    account.getAccountStatus(),
                    account.getKeycloakSyncStatus(),
                    account.getStatusReason(),
                    account.getSyncErrorDetail(),
                    account.getStatusUpdatedAt(),
                    account.getCreatedAt(),
                    account.getUpdatedAt(),
                    account.getVersion());
        }
    }
}
