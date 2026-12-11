package com.roadrescue.provider;

import com.roadrescue.auth.KeycloakSyncStatus;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ServiceProviderRepository extends JpaRepository<ServiceProviderEntity, UUID> {

    Optional<ServiceProviderEntity> findByUserAccountId(UUID userAccountId);

    Optional<ServiceProviderEntity> findByUserAccountKeycloakSubject(String keycloakSubject);

    long countByProviderType(ProviderType providerType);

    long countByApprovalStatus(ApprovalStatus approvalStatus);

    long countByProviderTypeAndApprovalStatus(ProviderType providerType, ApprovalStatus approvalStatus);

    List<ServiceProviderEntity> findTop5ByApprovalStatusOrderByCreatedAtAsc(ApprovalStatus approvalStatus);

    @Query(
            """
            SELECT p FROM ServiceProviderEntity p
            JOIN p.userAccount u
            WHERE (:providerType IS NULL OR p.providerType = :providerType)
              AND (:approvalStatus IS NULL OR p.approvalStatus = :approvalStatus)
              AND (:operatingMode IS NULL OR p.operatingMode = :operatingMode)
              AND (:syncStatus IS NULL OR u.keycloakSyncStatus = :syncStatus)
              AND (CAST(:search AS string) IS NULL
                   OR LOWER(p.displayName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                   OR LOWER(COALESCE(p.businessName, '')) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                   OR LOWER(u.fullName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                   OR LOWER(u.email) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                   OR LOWER(p.serviceCity) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                   OR LOWER(p.serviceDistrict) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')))
            ORDER BY p.createdAt DESC, p.id DESC
            """)
    Page<ServiceProviderEntity> searchProviders(
            @Param("providerType") ProviderType providerType,
            @Param("approvalStatus") ApprovalStatus approvalStatus,
            @Param("operatingMode") OperatingMode operatingMode,
            @Param("syncStatus") KeycloakSyncStatus syncStatus,
            @Param("search") String search,
            Pageable pageable);
}
