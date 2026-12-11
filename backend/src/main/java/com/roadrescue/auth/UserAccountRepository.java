package com.roadrescue.auth;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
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

    long countByPrimaryRole(UserRole primaryRole);

    long countByPrimaryRoleAndAccountStatus(UserRole primaryRole, AccountStatus accountStatus);

    long countByPrimaryRoleAndOnboardingStatus(UserRole primaryRole, OnboardingStatus onboardingStatus);

    long countByKeycloakSyncStatusNot(KeycloakSyncStatus status);

    List<UserAccountEntity> findTop25ByKeycloakSyncStatusNotOrderByStatusUpdatedAtDesc(KeycloakSyncStatus status);

    @Query(
            """
            SELECT u FROM UserAccountEntity u
            WHERE u.primaryRole = com.roadrescue.auth.UserRole.CUSTOMER
              AND (:accountStatus IS NULL OR u.accountStatus = :accountStatus)
              AND (:onboardingStatus IS NULL OR u.onboardingStatus = :onboardingStatus)
              AND (:language IS NULL OR u.preferredLanguage = :language)
              AND (CAST(:search AS string) IS NULL
                   OR LOWER(u.fullName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                   OR LOWER(u.email) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                   OR LOWER(COALESCE(u.phoneNumber, '')) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')))
            ORDER BY u.createdAt DESC, u.id DESC
            """)
    Page<UserAccountEntity> searchCustomers(
            @Param("accountStatus") AccountStatus accountStatus,
            @Param("onboardingStatus") OnboardingStatus onboardingStatus,
            @Param("language") PreferredLanguage language,
            @Param("search") String search,
            Pageable pageable);
}
