package com.roadrescue.auth;

import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthAuditService {

    private final AuthAuditEventRepository repository;

    public AuthAuditService(AuthAuditEventRepository repository) {
        this.repository = repository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(String subject, String eventType, String roleAttempted, String outcome, String detail) {
        AuthAuditEventEntity event = new AuthAuditEventEntity();
        event.setKeycloakSubject(subject);
        event.setEventType(eventType);
        event.setRoleAttempted(roleAttempted);
        event.setOutcome(outcome);
        event.setDetail(truncate(detail, 500));
        repository.save(event);
    }

    @Transactional(readOnly = true)
    public boolean hasRecentEvent(String subject, String eventType, Instant since) {
        return repository.existsByKeycloakSubjectAndEventTypeAndCreatedAtAfter(subject, eventType, since);
    }

    private static String truncate(String value, int maxLen) {
        if (value == null || value.length() <= maxLen) {
            return value;
        }
        return value.substring(0, maxLen);
    }
}
