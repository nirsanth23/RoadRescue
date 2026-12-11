package com.roadrescue.admin.audit;

import com.roadrescue.auth.JwtPrincipal;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

@Service
public class AdminAuditService {

    private static final Set<String> REDACTED_KEYS = Set.of(
            "password",
            "token",
            "accessToken",
            "refreshToken",
            "secret",
            "authorization",
            "nationalIdNumber",
            "national_id_number");

    private final AdminAuditLogRepository auditLogRepository;
    private final ObjectMapper objectMapper;

    public AdminAuditService(AdminAuditLogRepository auditLogRepository, ObjectMapper objectMapper) {
        this.auditLogRepository = auditLogRepository;
        this.objectMapper = objectMapper;
    }

    /**
     * Participates in the active business transaction so successful audit entries commit atomically
     * with the underlying domain change and never persist if the transaction rolls back.
     */
    @Transactional(propagation = Propagation.REQUIRED)
    public void recordSuccess(
            JwtPrincipal actor,
            String actionType,
            String targetType,
            String targetId,
            String summary,
            Map<String, Object> beforeState,
            Map<String, Object> afterState) {
        saveEntry(
                actor,
                actionType,
                targetType,
                targetId,
                AdminAuditOutcome.SUCCESS,
                summary,
                beforeState,
                afterState,
                null);
    }

    /**
     * Persists failed or partially completed administrative operations in a detached transaction so
     * failures remain auditable even when the business transaction rolls back.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordDetachedOutcome(
            JwtPrincipal actor,
            String actionType,
            String targetType,
            String targetId,
            AdminAuditOutcome outcome,
            String summary,
            Map<String, Object> beforeState,
            Map<String, Object> afterState,
            String failureDetail) {
        saveEntry(actor, actionType, targetType, targetId, outcome, summary, beforeState, afterState, failureDetail);
    }

    private void saveEntry(
            JwtPrincipal actor,
            String actionType,
            String targetType,
            String targetId,
            AdminAuditOutcome outcome,
            String summary,
            Map<String, Object> beforeState,
            Map<String, Object> afterState,
            String failureDetail) {
        AdminAuditLogEntity entry = new AdminAuditLogEntity();
        entry.setActorSubject(actor.subject());
        entry.setActorEmail(truncate(actor.email(), 255));
        entry.setActionType(truncate(actionType, 64));
        entry.setTargetType(truncate(targetType, 64));
        entry.setTargetId(truncate(targetId, 128));
        entry.setOutcome(outcome);
        entry.setSummary(truncate(summary, 500));
        entry.setBeforeState(serializeSanitized(beforeState));
        entry.setAfterState(serializeSanitized(afterState));
        entry.setFailureDetail(truncate(failureDetail, 500));
        auditLogRepository.save(entry);
    }

    private String serializeSanitized(Map<String, Object> state) {
        if (state == null || state.isEmpty()) {
            return null;
        }
        Map<String, Object> sanitized = sanitizeMap(state);
        try {
            return objectMapper.writeValueAsString(sanitized);
        } catch (Exception ex) {
            return "{\"error\":\"serialization_skipped\"}";
        }
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> sanitizeMap(Map<String, Object> input) {
        Map<String, Object> clean = new LinkedHashMap<>();
        for (Map.Entry<String, Object> entry : input.entrySet()) {
            String key = entry.getKey();
            if (REDACTED_KEYS.stream().anyMatch(blocked -> blocked.equalsIgnoreCase(key))) {
                clean.put(key, "[REDACTED]");
                continue;
            }
            Object val = entry.getValue();
            if (val instanceof Map<?, ?> nested) {
                clean.put(key, sanitizeMap((Map<String, Object>) nested));
            } else {
                clean.put(key, val);
            }
        }
        return clean;
    }

    private static String truncate(String value, int maxLength) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.length() > maxLength ? trimmed.substring(0, maxLength) : trimmed;
    }
}
