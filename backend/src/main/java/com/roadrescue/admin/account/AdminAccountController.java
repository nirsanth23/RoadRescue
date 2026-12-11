package com.roadrescue.admin.account;

import com.roadrescue.admin.audit.AdminAccessGuard;
import com.roadrescue.auth.JwtPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/accounts")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin Account Sync", description = "Keycloak suspension and reactivation reconciliation endpoints")
public class AdminAccountController {

    private final AdminAccessGuard adminAccessGuard;
    private final AccountSuspensionService accountSuspensionService;

    public AdminAccountController(
            AdminAccessGuard adminAccessGuard, AccountSuspensionService accountSuspensionService) {
        this.adminAccessGuard = adminAccessGuard;
        this.accountSuspensionService = accountSuspensionService;
    }

    @GetMapping("/sync-pending")
    @Operation(summary = "List user accounts with pending Keycloak suspension or reactivation sync")
    public List<AccountSuspensionPersistenceService.AccountSyncSummaryDto> listPendingSyncAccounts(
            Authentication authentication) {
        adminAccessGuard.requireActiveAdmin(authentication);
        return accountSuspensionService.listPendingSyncAccounts();
    }

    @PostMapping("/{userId}/sync-keycloak")
    @Operation(summary = "Retry idempotent Keycloak account status synchronization for a user")
    public AccountSuspensionPersistenceService.AccountSyncSummaryDto retryKeycloakSync(
            Authentication authentication, @PathVariable UUID userId) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        return accountSuspensionService.retryKeycloakSync(actor, userId);
    }
}
