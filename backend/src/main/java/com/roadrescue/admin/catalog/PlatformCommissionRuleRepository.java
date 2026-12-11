package com.roadrescue.admin.catalog;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PlatformCommissionRuleRepository extends JpaRepository<PlatformCommissionRuleEntity, UUID> {

    long countByCurrentTrue();

    Optional<PlatformCommissionRuleEntity> findByRuleGroupIdAndCurrentTrue(UUID ruleGroupId);

    List<PlatformCommissionRuleEntity> findByRuleGroupIdOrderByVersionNumberDesc(UUID ruleGroupId);

    boolean existsByServiceTypeAndCurrentTrue(CatalogEnums.ServiceType serviceType);

    @Query(
            """
            SELECT c FROM PlatformCommissionRuleEntity c
            WHERE (:currentOnly = false OR c.current = true)
              AND (:serviceType IS NULL OR c.serviceType = :serviceType)
            ORDER BY c.current DESC, c.serviceType ASC, c.versionNumber DESC
            """)
    List<PlatformCommissionRuleEntity> search(
            @Param("currentOnly") boolean currentOnly, @Param("serviceType") CatalogEnums.ServiceType serviceType);
}
