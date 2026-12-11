package com.roadrescue.admin.catalog;

import com.roadrescue.auth.VehicleCategory;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FuelDeliveryPricingRuleRepository extends JpaRepository<FuelDeliveryPricingRuleEntity, UUID> {

    long countByCurrentTrue();

    Optional<FuelDeliveryPricingRuleEntity> findByRuleGroupIdAndCurrentTrue(UUID ruleGroupId);

    List<FuelDeliveryPricingRuleEntity> findByRuleGroupIdOrderByVersionNumberDesc(UUID ruleGroupId);

    @Query(
            """
            SELECT COUNT(f) > 0 FROM FuelDeliveryPricingRuleEntity f
            WHERE f.current = true
              AND ((:vehicleCategory IS NULL AND f.vehicleCategory IS NULL) OR f.vehicleCategory = :vehicleCategory)
            """)
    boolean existsCurrentScope(@Param("vehicleCategory") VehicleCategory vehicleCategory);

    @Query(
            """
            SELECT f FROM FuelDeliveryPricingRuleEntity f
            WHERE (:currentOnly = false OR f.current = true)
              AND (:vehicleCategory IS NULL OR f.vehicleCategory = :vehicleCategory)
            ORDER BY f.current DESC, f.vehicleCategory ASC, f.versionNumber DESC
            """)
    List<FuelDeliveryPricingRuleEntity> search(
            @Param("currentOnly") boolean currentOnly, @Param("vehicleCategory") VehicleCategory vehicleCategory);
}
