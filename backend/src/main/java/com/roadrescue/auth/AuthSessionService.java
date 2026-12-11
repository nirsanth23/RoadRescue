package com.roadrescue.auth;

import com.roadrescue.common.exception.BadRequestException;
import com.roadrescue.common.exception.TooManyRequestsException;
import com.roadrescue.provider.ServiceProviderEntity;
import com.roadrescue.provider.ServiceProviderRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthSessionService {

    private static final Duration VERIFICATION_RESEND_COOLDOWN = Duration.ofSeconds(30);

    private final UserAccountRepository userAccountRepository;
    private final ServiceProviderRepository serviceProviderRepository;
    private final KeycloakIdentityGateway keycloakIdentityGateway;
    private final AuthAuditService authAuditService;

    public AuthSessionService(
            UserAccountRepository userAccountRepository,
            ServiceProviderRepository serviceProviderRepository,
            KeycloakIdentityGateway keycloakIdentityGateway,
            AuthAuditService authAuditService) {
        this.userAccountRepository = userAccountRepository;
        this.serviceProviderRepository = serviceProviderRepository;
        this.keycloakIdentityGateway = keycloakIdentityGateway;
        this.authAuditService = authAuditService;
    }

    @Transactional
    public AuthSessionDto getOrReconcileSession(JwtPrincipal principal) {
        Optional<UserAccountEntity> existingOpt = userAccountRepository.findByKeycloakSubject(principal.subject());

        // Admins provisioned out-of-band in Keycloak sync their profile on first authenticated login.
        if (existingOpt.isEmpty() && principal.tokenRoles().contains(UserRole.ADMIN)) {
            UserAccountEntity adminAccount = createProvisionedAdminAccount(principal);
            return toSessionDto(adminAccount, null);
        }

        if (existingOpt.isEmpty()) {
            return new AuthSessionDto(
                    principal.subject(),
                    principal.email(),
                    principal.emailVerified(),
                    principal.fullName(),
                    null,
                    PreferredLanguage.EN,
                    null,
                    true,
                    null,
                    false,
                    AccountStatus.ACTIVE,
                    null,
                    null,
                    false);
        }

        UserAccountEntity account = existingOpt.get();
        if (account.isEmailVerified() != principal.emailVerified()) {
            account.setEmailVerified(principal.emailVerified());
        }
        if (!account.getEmail().equalsIgnoreCase(principal.email())) {
            account.setEmail(principal.email());
        }

        if (account.getOnboardingStatus() == OnboardingStatus.ROLE_SYNC_PENDING
                && principal.tokenRoles().contains(account.getPrimaryRole())) {
            account.setOnboardingStatus(OnboardingStatus.COMPLETED);
            authAuditService.record(
                    principal.subject(),
                    "ONBOARDING_RECONCILED",
                    account.getPrimaryRole().name(),
                    "SUCCESS",
                    "Reconciled ROLE_SYNC_PENDING from verified token role claim.");
        }

        userAccountRepository.save(account);

        ServiceProviderEntity provider = account.getPrimaryRole().isProvider()
                ? serviceProviderRepository.findByUserAccountId(account.getId()).orElse(null)
                : null;

        return toSessionDto(account, provider);
    }

    public void resendVerificationEmail(JwtPrincipal principal) {
        userAccountRepository.findByKeycloakSubject(principal.subject()).ifPresent(account -> {
            if (account.getAccountStatus() == AccountStatus.SUSPENDED) {
                throw new com.roadrescue.common.exception.AccountSuspendedException(account.getStatusReason());
            }
        });
        if (principal.emailVerified()) {
            throw new BadRequestException("Email address is already verified.");
        }
        Instant cutoff = Instant.now().minus(VERIFICATION_RESEND_COOLDOWN);
        if (authAuditService.hasRecentEvent(principal.subject(), "VERIFY_EMAIL_RESEND", cutoff)) {
            throw new TooManyRequestsException("Verification email was recently sent. Please wait before retrying.");
        }

        keycloakIdentityGateway.sendVerificationEmail(principal.subject());
        authAuditService.record(
                principal.subject(), "VERIFY_EMAIL_RESEND", null, "SUCCESS", "Triggered verification email.");
    }

    public AuthSessionDto buildSessionDto(UserAccountEntity account, ServiceProviderEntity provider) {
        return toSessionDto(account, provider);
    }

    private UserAccountEntity createProvisionedAdminAccount(JwtPrincipal principal) {
        userAccountRepository.acquireSubjectLock(principal.subject());
        Optional<UserAccountEntity> doubleCheck = userAccountRepository.findByKeycloakSubject(principal.subject());
        if (doubleCheck.isPresent()) {
            return doubleCheck.get();
        }
        UserAccountEntity admin = new UserAccountEntity();
        admin.setKeycloakSubject(principal.subject());
        admin.setEmail(principal.email());
        admin.setEmailVerified(principal.emailVerified());
        admin.setFullName(principal.fullName());
        admin.setPreferredLanguage(PreferredLanguage.EN);
        admin.setPrimaryRole(UserRole.ADMIN);
        admin.setOnboardingStatus(OnboardingStatus.COMPLETED);
        UserAccountEntity saved = userAccountRepository.save(admin);
        authAuditService.record(
                principal.subject(),
                "ADMIN_PROFILE_SYNCED",
                UserRole.ADMIN.name(),
                "SUCCESS",
                "Synchronized provisioned ADMIN account on authenticated login.");
        return saved;
    }

    private static AuthSessionDto toSessionDto(UserAccountEntity account, ServiceProviderEntity provider) {
        AuthSessionDto.ProviderSummaryDto providerSummary = null;
        boolean canAccessServiceOperations = false;

        if (provider != null) {
            providerSummary = new AuthSessionDto.ProviderSummaryDto(
                    provider.getId(),
                    provider.getProviderType(),
                    provider.getOperatingMode(),
                    provider.getApprovalStatus(),
                    provider.getDisplayName(),
                    provider.getBusinessName(),
                    provider.isIdentityVerified(),
                    provider.isLicenceVerified(),
                    provider.getServiceCity(),
                    provider.getServiceDistrict(),
                    provider.getServiceRadiusKm(),
                    provider.getSupportedVehicleCategories(),
                    provider.getRejectionReason(),
                    provider.getVerificationNotes());
            canAccessServiceOperations = account.isEmailVerified()
                    && account.getAccountStatus() == AccountStatus.ACTIVE
                    && account.getOnboardingStatus() == OnboardingStatus.COMPLETED
                    && provider.canOperate();
        }

        boolean onboardingRequired = account.getOnboardingStatus() != OnboardingStatus.COMPLETED;
        boolean roleSyncPending = account.getOnboardingStatus() == OnboardingStatus.ROLE_SYNC_PENDING;
        return new AuthSessionDto(
                account.getKeycloakSubject(),
                account.getEmail(),
                account.isEmailVerified(),
                account.getFullName(),
                account.getPhoneNumber(),
                account.getPreferredLanguage(),
                account.getPrimaryRole(),
                onboardingRequired,
                account.getOnboardingStatus(),
                roleSyncPending,
                account.getAccountStatus(),
                account.getStatusReason(),
                providerSummary,
                canAccessServiceOperations);
    }
}
