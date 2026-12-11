package com.roadrescue.admin.account;

import com.roadrescue.admin.audit.AdminAuditOutcome;
import com.roadrescue.admin.audit.AdminAuditService;
import com.roadrescue.auth.AccountStatus;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.KeycloakIdentityGateway;
import com.roadrescue.auth.KeycloakSyncStatus;
import com.roadrescue.auth.UserRole;
import com.roadrescue.common.exception.BadRequestException;
import com.roadrescue.common.exception.IdentitySyncException;
import com.roadrescue.common.exception.OptimisticConflictException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;
import org.springframework.stereotype.Service;

@Service
public class AccountSuspensionService {

    private final AccountSuspensionPersistenceService persistenceService;
    private final KeycloakIdentityGateway keycloakIdentityGateway;
    private final AdminAuditService auditService;
    private final ConcurrentHashMap<UUID, ReentrantLock> userLocks = new ConcurrentHashMap<>();

    public AccountSuspensionService(
            AccountSuspensionPersistenceService persistenceService,
            KeycloakIdentityGateway keycloakIdentityGateway,
            AdminAuditService auditService) {
        this.persistenceService = persistenceService;
        this.keycloakIdentityGateway = keycloakIdentityGateway;
        this.auditService = auditService;
    }

    public List<AccountSuspensionPersistenceService.AccountSyncSummaryDto> listPendingSyncAccounts() {
        return persistenceService.listPendingSyncAccounts();
    }

    public AccountSuspensionPersistenceService.AccountSyncSummaryDto updateAccountStatus(
            JwtPrincipal actor,
            UUID userId,
            AccountStatus targetStatus,
            String reason,
            Long expectedVersion,
            UserRole expectedRole) {
        if (targetStatus == null) {
            throw new BadRequestException("Target account status is required.");
        }
        return targetStatus == AccountStatus.SUSPENDED
                ? suspendAccount(actor, userId, reason, expectedVersion, expectedRole)
                : reactivateAccount(actor, userId, reason, expectedVersion, expectedRole);
    }

    public AccountSuspensionPersistenceService.AccountSyncSummaryDto suspendAccount(
            JwtPrincipal actor, UUID userId, String reason, Long expectedVersion, UserRole expectedRole) {
        ReentrantLock lock = userLocks.computeIfAbsent(userId, ignored -> new ReentrantLock());
        lock.lock();
        try {
            AccountSuspensionPersistenceService.PreparedAccountTransition prepared;
            try {
                prepared = persistenceService.prepareSuspend(actor, userId, reason, expectedVersion, expectedRole);
            } catch (BadRequestException | OptimisticConflictException ex) {
                auditService.recordDetachedOutcome(
                        actor,
                        "ACCOUNT_SUSPEND_REJECTED",
                        "USER_ACCOUNT",
                        userId.toString(),
                        AdminAuditOutcome.FAILED,
                        "Account suspension request rejected.",
                        null,
                        Map.of("requestedStatus", "SUSPENDED"),
                        ex.getMessage());
                throw ex;
            }

            return executeKeycloakDisableAndReconcile(
                    actor, prepared, "ACCOUNT_SUSPENDED", "ACCOUNT_SUSPENSION_SYNC_FAILED");
        } finally {
            lock.unlock();
        }
    }

    public AccountSuspensionPersistenceService.AccountSyncSummaryDto reactivateAccount(
            JwtPrincipal actor, UUID userId, String reason, Long expectedVersion, UserRole expectedRole) {
        ReentrantLock lock = userLocks.computeIfAbsent(userId, ignored -> new ReentrantLock());
        lock.lock();
        try {
            AccountSuspensionPersistenceService.PreparedAccountTransition prepared;
            try {
                prepared = persistenceService.prepareReactivate(actor, userId, reason, expectedVersion, expectedRole);
            } catch (BadRequestException | OptimisticConflictException ex) {
                auditService.recordDetachedOutcome(
                        actor,
                        "ACCOUNT_REACTIVATE_REJECTED",
                        "USER_ACCOUNT",
                        userId.toString(),
                        AdminAuditOutcome.FAILED,
                        "Account reactivation request rejected.",
                        null,
                        Map.of("requestedStatus", "ACTIVE"),
                        ex.getMessage());
                throw ex;
            }

            return executeKeycloakEnableAndReconcile(
                    actor, prepared, "ACCOUNT_REACTIVATED", "ACCOUNT_REACTIVATION_SYNC_FAILED");
        } finally {
            lock.unlock();
        }
    }

    public AccountSuspensionPersistenceService.AccountSyncSummaryDto retryKeycloakSync(
            JwtPrincipal actor, UUID userId) {
        ReentrantLock lock = userLocks.computeIfAbsent(userId, ignored -> new ReentrantLock());
        lock.lock();
        try {
            AccountSuspensionPersistenceService.PreparedAccountTransition current =
                    persistenceService.loadPendingSync(userId);
            if (current.targetSyncStatus() == KeycloakSyncStatus.SUSPEND_SYNC_PENDING) {
                return executeKeycloakDisableAndReconcile(
                        actor, current, "ACCOUNT_SYNC_RETRIED", "ACCOUNT_SYNC_RETRY_FAILED");
            }
            if (current.targetSyncStatus() == KeycloakSyncStatus.REACTIVATE_SYNC_PENDING) {
                return executeKeycloakEnableAndReconcile(
                        actor, current, "ACCOUNT_SYNC_RETRIED", "ACCOUNT_SYNC_RETRY_FAILED");
            }
            return persistenceService.listPendingSyncAccounts().stream()
                    .filter(item -> item.userId().equals(userId))
                    .findFirst()
                    .orElseGet(() -> {
                        var refreshed = persistenceService.loadPendingSync(userId);
                        return new AccountSuspensionPersistenceService.AccountSyncSummaryDto(
                                refreshed.userId(),
                                null,
                                null,
                                refreshed.primaryRole(),
                                AccountStatus.ACTIVE,
                                refreshed.targetSyncStatus(),
                                refreshed.statusReason(),
                                null,
                                null,
                                0L);
                    });
        } finally {
            lock.unlock();
        }
    }

    private AccountSuspensionPersistenceService.AccountSyncSummaryDto executeKeycloakDisableAndReconcile(
            JwtPrincipal actor,
            AccountSuspensionPersistenceService.PreparedAccountTransition prepared,
            String successAction,
            String failureAction) {
        try {
            keycloakIdentityGateway.setUserEnabled(prepared.keycloakSubject(), false);
            keycloakIdentityGateway.revokeUserSessions(prepared.keycloakSubject());
            return persistenceService.markSuspendedSynced(
                    actor, prepared.userId(), prepared.beforeState(), successAction);
        } catch (IdentitySyncException ex) {
            return persistenceService.markSyncFailed(
                    actor,
                    prepared.userId(),
                    KeycloakSyncStatus.SUSPEND_SYNC_PENDING,
                    prepared.beforeState(),
                    failureAction,
                    ex.getMessage());
        }
    }

    private AccountSuspensionPersistenceService.AccountSyncSummaryDto executeKeycloakEnableAndReconcile(
            JwtPrincipal actor,
            AccountSuspensionPersistenceService.PreparedAccountTransition prepared,
            String successAction,
            String failureAction) {
        try {
            keycloakIdentityGateway.setUserEnabled(prepared.keycloakSubject(), true);
            return persistenceService.markReactivatedSynced(
                    actor, prepared.userId(), prepared.beforeState(), successAction);
        } catch (IdentitySyncException ex) {
            return persistenceService.markSyncFailed(
                    actor,
                    prepared.userId(),
                    KeycloakSyncStatus.REACTIVATE_SYNC_PENDING,
                    prepared.beforeState(),
                    failureAction,
                    ex.getMessage());
        }
    }
}
