package com.roadrescue.admin.catalog;

import com.roadrescue.auth.VehicleCategory;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface VehicleModelRepository extends JpaRepository<VehicleModelEntity, UUID> {

    boolean existsByBrandIdAndNameIgnoreCaseAndVehicleCategory(UUID brandId, String name, VehicleCategory category);

    boolean existsByBrandIdAndNameIgnoreCaseAndVehicleCategoryAndIdNot(
            UUID brandId, String name, VehicleCategory category, UUID id);

    long countByActiveTrue();

    @Query(
            """
            SELECT m FROM VehicleModelEntity m
            JOIN m.brand b
            WHERE (:brandId IS NULL OR b.id = :brandId)
              AND (:category IS NULL OR m.vehicleCategory = :category)
              AND (:active IS NULL OR m.active = :active)
              AND (CAST(:search AS string) IS NULL
                   OR LOWER(m.name) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                   OR LOWER(b.name) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')))
            ORDER BY b.name ASC, m.name ASC
            """)
    Page<VehicleModelEntity> search(
            @Param("brandId") UUID brandId,
            @Param("category") VehicleCategory category,
            @Param("active") Boolean active,
            @Param("search") String search,
            Pageable pageable);
}
