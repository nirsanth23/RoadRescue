package com.roadrescue.auth;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserAccountRepository extends JpaRepository<UserAccountEntity, UUID> {

    Optional<UserAccountEntity> findByKeycloakSubject(String keycloakSubject);

    boolean existsByEmailIgnoreCaseAndKeycloakSubjectNot(String email, String keycloakSubject);

    @Query(
            value = "SELECT 1 FROM (SELECT pg_advisory_xact_lock(hashtextextended(:subject, 0))) AS lock_acquired",
            nativeQuery = true)
    Integer acquireSubjectLock(@Param("subject") String subject);
}
