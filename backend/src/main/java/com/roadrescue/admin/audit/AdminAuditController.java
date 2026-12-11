package com.roadrescue.admin.audit;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/audit-logs")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin Audit Logs", description = "Immutable append-only administrator audit log queries")
public class AdminAuditController {

    private final AdminAccessGuard adminAccessGuard;
    private final AdminAuditLogRepository auditLogRepository;

    public AdminAuditController(AdminAccessGuard adminAccessGuard, AdminAuditLogRepository auditLogRepository) {
        this.adminAccessGuard = adminAccessGuard;
        this.auditLogRepository = auditLogRepository;
    }

    @GetMapping
    @Operation(summary = "Search paginated append-only admin audit logs")
    public Page<AdminAuditLogDto> listAuditLogs(
            Authentication authentication,
            @RequestParam(required = false) String actionType,
            @RequestParam(required = false) String targetType,
            @RequestParam(required = false) AdminAuditOutcome outcome,
            @RequestParam(required = false) String actor,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size) {
        adminAccessGuard.requireActiveAdmin(authentication);
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int boundedPage = Math.max(page, 0);
        return auditLogRepository
                .search(
                        trimToNull(actionType),
                        trimToNull(targetType),
                        outcome,
                        trimToNull(actor),
                        from,
                        to,
                        PageRequest.of(boundedPage, boundedSize))
                .map(AdminAuditLogDto::fromEntity);
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public record AdminAuditLogDto(
            Long id,
            String actorSubject,
            String actorEmail,
            String actionType,
            String targetType,
            String targetId,
            AdminAuditOutcome outcome,
            String summary,
            String beforeState,
            String afterState,
            String failureDetail,
            Instant createdAt) {

        public static AdminAuditLogDto fromEntity(AdminAuditLogEntity entity) {
            return new AdminAuditLogDto(
                    entity.getId(),
                    entity.getActorSubject(),
                    entity.getActorEmail(),
                    entity.getActionType(),
                    entity.getTargetType(),
                    entity.getTargetId(),
                    entity.getOutcome(),
                    entity.getSummary(),
                    entity.getBeforeState(),
                    entity.getAfterState(),
                    entity.getFailureDetail(),
                    entity.getCreatedAt());
        }
    }
}
