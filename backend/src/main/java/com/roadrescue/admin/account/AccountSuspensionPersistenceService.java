package com.roadrescue.admin.account;

import com.roadrescue.admin.audit.AdminAuditOutcome;
import com.roadrescue.admin.audit.AdminAuditService;
import com.roadrescue.auth.AccountStatus;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.KeycloakSyncStatus;
import com.roadrescue.auth.UserAccountEntity;
import com.roadrescue.auth.UserAccountRepository;
import com.roadrescue.auth.UserRole;
import com.roadrescue.common.exception.BadRequestException;
import com.roadrescue.common.exception.NotFoundException;
import com.roadrescue.common.exception.OptimisticConflictException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AccountSuspensionPersistenceService {

    private final UserAccountRepository userAccountRepository;
    private final AdminAuditService auditService;

    public AccountSuspensionPersistenceService(
            UserAccountRepository userAccountRepository, AdminAuditService auditService) {
        this.userAccountRepository = userAccountRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<AccountSyncSummaryDto> listPendingSyncAccounts() {
        return userAccountRepository
                .findTop25ByKeycloakSyncStatusNotOrderByStatusUpdatedAtDesc(KeycloakSyncStatus.SYNCED)
                .stream()
                .map(AccountSyncSummaryDto::fromEntity)
                .toList();
    }

    @Transactional
    public PreparedAccountTransition prepareSuspend(
            JwtPrincipal actor, UUID userId, String reason, Long expectedVersion, UserRole expectedRole) {
        if (reason == null || reason.isBlank()) {
            throw new BadRequestException("Suspension reason is required.");
        }
        UserAccountEntity account = loadAndLockAccount(userId, expectedRole, expectedVersion);
        if (account.getKeycloakSubject().equals(actor.subject())) {
            throw new BadRequestException("Administrators cannot suspend their own active account.");
        }
        if (account.getPrimaryRole() == UserRole.ADMIN) {
            throw new BadRequestException("Administrator accounts cannot be suspended from this workflow.");
        }

        Map<String, Object> beforeState = stateSnapshot(account);
        account.setAccountStatus(AccountStatus.SUSPENDED);
        account.setKeycloakSyncStatus(KeycloakSyncStatus.SUSPEND_SYNC_PENDING);
        account.setStatusReason(reason.trim());
        account.setSyncErrorDetail(null);
        account.setStatusUpdatedAt(Instant.now());
        account.setStatusUpdatedBySubject(actor.subject());
        UserAccountEntity saved = userAccountRepository.saveAndFlush(account);

        return new PreparedAccountTransition(
                saved.getId(),
                saved.getKeycloakSubject(),
                saved.getPrimaryRole(),
                KeycloakSyncStatus.SUSPEND_SYNC_PENDING,
                saved.getStatusReason(),
                beforeState);
    }

    @Transactional
    public PreparedAccountTransition prepareReactivate(
            JwtPrincipal actor, UUID userId, String reason, Long expectedVersion, UserRole expectedRole) {
        UserAccountEntity account = loadAndLockAccount(userId, expectedRole, expectedVersion);
        if (account.getPrimaryRole() == UserRole.ADMIN) {
            throw new BadRequestException("Administrator accounts cannot be modified from this workflow.");
        }

        Map<String, Object> beforeState = stateSnapshot(account);
        account.setKeycloakSyncStatus(KeycloakSyncStatus.REACTIVATE_SYNC_PENDING);
        if (reason != null && !reason.isBlank()) {
            account.setStatusReason(reason.trim());
        }
        account.setSyncErrorDetail(null);
        account.setStatusUpdatedAt(Instant.now());
        account.setStatusUpdatedBySubject(actor.subject());
        UserAccountEntity saved = userAccountRepository.saveAndFlush(account);

        return new PreparedAccountTransition(
                saved.getId(),
                saved.getKeycloakSubject(),
                saved.getPrimaryRole(),
                KeycloakSyncStatus.REACTIVATE_SYNC_PENDING,
                saved.getStatusReason(),
                beforeState);
    }

    @Transactional
    public PreparedAccountTransition loadPendingSync(UUID userId) {
        UserAccountEntity account = userAccountRepository
                .findById(userId)
                .orElseThrow(() -> new NotFoundException("User account not found."));
        userAccountRepository.acquireSubjectLock(account.getKeycloakSubject());
        account = userAccountRepository
                .findById(userId)
                .orElseThrow(() -> new NotFoundException("User account not found."));
        return new PreparedAccountTransition(
                account.getId(),
                account.getKeycloakSubject(),
                account.getPrimaryRole(),
                account.getKeycloakSyncStatus(),
                account.getStatusReason(),
                stateSnapshot(account));
    }

    @Transactional
    public AccountSyncSummaryDto markSuspendedSynced(
            JwtPrincipal actor, UUID userId, Map<String, Object> beforeState, String actionType) {
        UserAccountEntity account = userAccountRepository
                .findById(userId)
                .orElseThrow(() -> new NotFoundException("User account not found."));
        userAccountRepository.acquireSubjectLock(account.getKeycloakSubject());
        account.setAccountStatus(AccountStatus.SUSPENDED);
        account.setKeycloakSyncStatus(KeycloakSyncStatus.SYNCED);
        account.setSyncErrorDetail(null);
        UserAccountEntity saved = userAccountRepository.saveAndFlush(account);

        auditService.recordSuccess(
                actor,
                actionType,
                "USER_ACCOUNT",
                saved.getId().toString(),
                "Suspended " + saved.getPrimaryRole() + " account (" + saved.getEmail()
                        + ") and revoked Keycloak sessions.",
                beforeState,
                stateSnapshot(saved));
        return AccountSyncSummaryDto.fromEntity(saved);
    }

    @Transactional
    public AccountSyncSummaryDto markReactivatedSynced(
            JwtPrincipal actor, UUID userId, Map<String, Object> beforeState, String actionType) {
        UserAccountEntity account = userAccountRepository
                .findById(userId)
                .orElseThrow(() -> new NotFoundException("User account not found."));
        userAccountRepository.acquireSubjectLock(account.getKeycloakSubject());
        account.setAccountStatus(AccountStatus.ACTIVE);
        account.setKeycloakSyncStatus(KeycloakSyncStatus.SYNCED);
        account.setStatusReason(null);
        account.setSyncErrorDetail(null);
        account.setStatusUpdatedAt(Instant.now());
        account.setStatusUpdatedBySubject(actor.subject());
        UserAccountEntity saved = userAccountRepository.saveAndFlush(account);

        auditService.recordSuccess(
                actor,
                actionType,
                "USER_ACCOUNT",
                saved.getId().toString(),
                "Reactivated " + saved.getPrimaryRole() + " account (" + saved.getEmail()
                        + ") in PostgreSQL and Keycloak.",
                beforeState,
                stateSnapshot(saved));
        return AccountSyncSummaryDto.fromEntity(saved);
    }

    @Transactional
    public AccountSyncSummaryDto markSyncFailed(
            JwtPrincipal actor,
            UUID userId,
            KeycloakSyncStatus pendingStatus,
            Map<String, Object> beforeState,
            String actionType,
            String errorDetail) {
        UserAccountEntity account = userAccountRepository
                .findById(userId)
                .orElseThrow(() -> new NotFoundException("User account not found."));
        userAccountRepository.acquireSubjectLock(account.getKeycloakSubject());
        account.setKeycloakSyncStatus(pendingStatus);
        account.setSyncErrorDetail(truncate(errorDetail, 500));
        UserAccountEntity saved = userAccountRepository.saveAndFlush(account);

        auditService.recordDetachedOutcome(
                actor,
                actionType,
                "USER_ACCOUNT",
                saved.getId().toString(),
                AdminAuditOutcome.PARTIAL_FAILURE,
                "PostgreSQL updated (" + saved.getAccountStatus() + "), but Keycloak synchronization requires retry.",
                beforeState,
                stateSnapshot(saved),
                errorDetail);
        return AccountSyncSummaryDto.fromEntity(saved);
    }

    private UserAccountEntity loadAndLockAccount(UUID userId, UserRole expectedRole, Long expectedVersion) {
        UserAccountEntity initial = userAccountRepository
                .findById(userId)
                .orElseThrow(() -> new NotFoundException("User account not found."));
        userAccountRepository.acquireSubjectLock(initial.getKeycloakSubject());
        UserAccountEntity account = userAccountRepository
                .findById(userId)
                .orElseThrow(() -> new NotFoundException("User account not found."));
        if (expectedRole != null && account.getPrimaryRole() != expectedRole) {
            throw new BadRequestException("User account does not belong to role " + expectedRole + ".");
        }
        if (expectedVersion != null && !expectedVersion.equals(account.getVersion())) {
            throw new OptimisticConflictException(
                    "Account was modified concurrently by another administrator. Refresh and retry.");
        }
        return account;
    }

    public static Map<String, Object> stateSnapshot(UserAccountEntity account) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("accountStatus", account.getAccountStatus().name());
        map.put("keycloakSyncStatus", account.getKeycloakSyncStatus().name());
        map.put("primaryRole", account.getPrimaryRole().name());
        map.put("statusReason", account.getStatusReason());
        map.put("version", account.getVersion());
        return map;
    }

    private static String truncate(String value, int maxLength) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.length() > maxLength ? trimmed.substring(0, maxLength) : trimmed;
    }

    public record PreparedAccountTransition(
            UUID userId,
            String keycloakSubject,
            UserRole primaryRole,
            KeycloakSyncStatus targetSyncStatus,
            String statusReason,
            Map<String, Object> beforeState) {}

    public record AccountSyncSummaryDto(
            UUID userId,
            String email,
            String fullName,
            UserRole primaryRole,
            AccountStatus accountStatus,
            KeycloakSyncStatus keycloakSyncStatus,
            String statusReason,
            String syncErrorDetail,
            Instant statusUpdatedAt,
            long version) {

        public static AccountSyncSummaryDto fromEntity(UserAccountEntity entity) {
            return new AccountSyncSummaryDto(
                    entity.getId(),
                    entity.getEmail(),
                    entity.getFullName(),
                    entity.getPrimaryRole(),
                    entity.getAccountStatus(),
                    entity.getKeycloakSyncStatus(),
                    entity.getStatusReason(),
                    entity.getSyncErrorDetail(),
                    entity.getStatusUpdatedAt(),
                    entity.getVersion());
        }
    }
}
