package com.roadrescue.provider;

import com.roadrescue.auth.AccountStatus;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.OnboardingStatus;
import com.roadrescue.auth.UserAccountEntity;
import com.roadrescue.auth.UserAccountRepository;
import com.roadrescue.auth.UserRole;
import com.roadrescue.common.exception.AccountSuspendedException;
import com.roadrescue.common.exception.EmailNotVerifiedException;
import com.roadrescue.common.exception.NotFoundException;
import com.roadrescue.common.exception.ProviderNotApprovedException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class ProviderAccessGuard {

    private final UserAccountRepository userAccountRepository;
    private final ServiceProviderRepository serviceProviderRepository;

    public ProviderAccessGuard(
            UserAccountRepository userAccountRepository, ServiceProviderRepository serviceProviderRepository) {
        this.userAccountRepository = userAccountRepository;
        this.serviceProviderRepository = serviceProviderRepository;
    }

    @Transactional(readOnly = true)
    public UserAccountEntity requireCompletedAccount(JwtPrincipal principal, UserRole expectedRole) {
        if (!principal.emailVerified()) {
            throw new EmailNotVerifiedException();
        }
        UserAccountEntity account = userAccountRepository
                .findByKeycloakSubject(principal.subject())
                .orElseThrow(() -> new AccessDeniedException("Complete RoadRescue onboarding first."));
        if (account.getAccountStatus() == AccountStatus.SUSPENDED) {
            throw new AccountSuspendedException(account.getStatusReason());
        }
        if (account.getPrimaryRole() != expectedRole || account.getOnboardingStatus() != OnboardingStatus.COMPLETED) {
            throw new AccessDeniedException("Account does not hold active role " + expectedRole + ".");
        }
        return account;
    }

    @Transactional(readOnly = true)
    public ServiceProviderEntity requireProviderProfile(JwtPrincipal principal) {
        if (!principal.emailVerified()) {
            throw new EmailNotVerifiedException();
        }
        ServiceProviderEntity provider = serviceProviderRepository
                .findByUserAccountKeycloakSubject(principal.subject())
                .orElseThrow(() -> new NotFoundException("Service provider profile not found."));
        if (provider.getUserAccount().getAccountStatus() == AccountStatus.SUSPENDED) {
            throw new AccountSuspendedException(provider.getUserAccount().getStatusReason());
        }
        return provider;
    }

    @Transactional(readOnly = true)
    public ServiceProviderEntity requireApprovedProvider(JwtPrincipal principal, UserRole expectedRole) {
        if (!expectedRole.isProvider()) {
            throw new IllegalArgumentException("Expected a service provider role.");
        }
        UserAccountEntity account = requireCompletedAccount(principal, expectedRole);
        ServiceProviderEntity provider = serviceProviderRepository
                .findByUserAccountId(account.getId())
                .orElseThrow(() -> new AccessDeniedException("Service provider profile is missing."));

        if (!provider.canOperate()) {
            throw new ProviderNotApprovedException(
                    provider.getApprovalStatus().name(),
                    provider.isIdentityVerified(),
                    provider.isLicenceVerified(),
                    buildDenialReason(provider));
        }
        return provider;
    }

    private static String buildDenialReason(ServiceProviderEntity provider) {
        return switch (provider.getApprovalStatus()) {
            case PENDING_APPROVAL -> "Provider account is awaiting administrator approval.";
            case REJECTED -> "Provider application was rejected and cannot offer services.";
            case SUSPENDED -> "Provider account is currently suspended.";
            case APPROVED -> "Identity and required operating licences must be verified before enabling services.";
        };
    }
}
