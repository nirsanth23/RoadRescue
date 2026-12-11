package com.roadrescue.admin.catalog;

import com.roadrescue.auth.VehicleCategory;
import com.roadrescue.provider.TowTruckType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TowingPricingRuleRepository extends JpaRepository<TowingPricingRuleEntity, UUID> {

    long countByCurrentTrue();

    Optional<TowingPricingRuleEntity> findByRuleGroupIdAndCurrentTrue(UUID ruleGroupId);

    List<TowingPricingRuleEntity> findByRuleGroupIdOrderByVersionNumberDesc(UUID ruleGroupId);

    @Query(
            """
            SELECT COUNT(t) > 0 FROM TowingPricingRuleEntity t
            WHERE t.current = true
              AND t.vehicleCategory = :vehicleCategory
              AND ((:towTruckType IS NULL AND t.towTruckType IS NULL) OR t.towTruckType = :towTruckType)
            """)
    boolean existsCurrentScope(
            @Param("vehicleCategory") VehicleCategory vehicleCategory,
            @Param("towTruckType") TowTruckType towTruckType);

    @Query(
            """
            SELECT t FROM TowingPricingRuleEntity t
            WHERE (:currentOnly = false OR t.current = true)
              AND (:vehicleCategory IS NULL OR t.vehicleCategory = :vehicleCategory)
              AND (:towTruckType IS NULL OR t.towTruckType = :towTruckType)
            ORDER BY t.current DESC, t.vehicleCategory ASC, t.towTruckType ASC, t.versionNumber DESC
            """)
    List<TowingPricingRuleEntity> search(
            @Param("currentOnly") boolean currentOnly,
            @Param("vehicleCategory") VehicleCategory vehicleCategory,
            @Param("towTruckType") TowTruckType towTruckType);
}
