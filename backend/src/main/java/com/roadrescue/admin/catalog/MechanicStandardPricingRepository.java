package com.roadrescue.admin.catalog;

import com.roadrescue.auth.VehicleCategory;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MechanicStandardPricingRepository extends JpaRepository<MechanicStandardPricingEntity, UUID> {

    long countByCurrentTrue();

    Optional<MechanicStandardPricingEntity> findByRuleGroupIdAndCurrentTrue(UUID ruleGroupId);

    List<MechanicStandardPricingEntity> findByRuleGroupIdOrderByVersionNumberDesc(UUID ruleGroupId);

    boolean existsByServiceCodeIgnoreCaseAndVehicleCategoryAndCurrentTrue(
            String serviceCode, VehicleCategory vehicleCategory);

    boolean existsByServiceCodeIgnoreCaseAndVehicleCategoryAndCurrentTrueAndRuleGroupIdNot(
            String serviceCode, VehicleCategory vehicleCategory, UUID ruleGroupId);

    @Query(
            """
            SELECT m FROM MechanicStandardPricingEntity m
            WHERE (:currentOnly = false OR m.current = true)
              AND (:vehicleCategory IS NULL OR m.vehicleCategory = :vehicleCategory)
              AND (CAST(:search AS string) IS NULL
                   OR LOWER(m.serviceCode) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                   OR LOWER(m.title) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')))
            ORDER BY m.current DESC, m.vehicleCategory ASC, m.serviceCode ASC, m.versionNumber DESC
            """)
    List<MechanicStandardPricingEntity> search(
            @Param("currentOnly") boolean currentOnly,
            @Param("vehicleCategory") VehicleCategory vehicleCategory,
            @Param("search") String search);
}
