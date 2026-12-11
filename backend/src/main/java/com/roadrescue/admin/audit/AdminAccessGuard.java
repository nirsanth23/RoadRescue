package com.roadrescue.admin.audit;

import com.roadrescue.auth.AccountStatus;
import com.roadrescue.auth.CurrentUserResolver;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.OnboardingStatus;
import com.roadrescue.auth.UserAccountEntity;
import com.roadrescue.auth.UserAccountRepository;
import com.roadrescue.auth.UserRole;
import com.roadrescue.common.exception.AccountSuspendedException;
import com.roadrescue.common.exception.EmailNotVerifiedException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class AdminAccessGuard {

    private final CurrentUserResolver currentUserResolver;
    private final UserAccountRepository userAccountRepository;

    public AdminAccessGuard(CurrentUserResolver currentUserResolver, UserAccountRepository userAccountRepository) {
        this.currentUserResolver = currentUserResolver;
        this.userAccountRepository = userAccountRepository;
    }

    @Transactional(readOnly = true)
    public JwtPrincipal requireActiveAdmin(Authentication authentication) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        if (!principal.emailVerified()) {
            throw new EmailNotVerifiedException();
        }
        if (!principal.tokenRoles().contains(UserRole.ADMIN)) {
            throw new AccessDeniedException("Administrator privileges required.");
        }
        UserAccountEntity account = userAccountRepository
                .findByKeycloakSubject(principal.subject())
                .orElseThrow(() -> new AccessDeniedException(
                        "Administrator session not synchronized. Call /api/v1/auth/me first."));
        if (account.getPrimaryRole() != UserRole.ADMIN || account.getOnboardingStatus() != OnboardingStatus.COMPLETED) {
            throw new AccessDeniedException("Account does not hold an active administrator profile.");
        }
        if (account.getAccountStatus() == AccountStatus.SUSPENDED) {
            throw new AccountSuspendedException(account.getStatusReason());
        }
        return principal;
    }
}
