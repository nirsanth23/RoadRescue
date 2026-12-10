package com.roadrescue.auth;

import java.time.Instant;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuthAuditEventRepository extends JpaRepository<AuthAuditEventEntity, Long> {

    boolean existsByKeycloakSubjectAndEventTypeAndCreatedAtAfter(
            String keycloakSubject, String eventType, Instant createdAfter);
}
