package com.roadrescue.admin.catalog;

import com.roadrescue.auth.VehicleCategory;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SparePartCatalogRepository extends JpaRepository<SparePartCatalogEntity, UUID> {

    boolean existsByPartCodeIgnoreCase(String partCode);

    long countByActiveTrue();

    @Query(
            """
            SELECT s FROM SparePartCatalogEntity s
            LEFT JOIN FETCH s.brand b
            WHERE (:category IS NULL OR s.category = :category)
              AND (:vehicleCategory IS NULL OR s.vehicleCategory = :vehicleCategory)
              AND (:brandId IS NULL OR b.id = :brandId)
              AND (:active IS NULL OR s.active = :active)
              AND (CAST(:search AS string) IS NULL
                   OR LOWER(s.partCode) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                   OR LOWER(s.partName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                   OR LOWER(COALESCE(s.compatibleModelNote, '')) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')))
            ORDER BY s.active DESC, s.category ASC, s.partName ASC, s.id ASC
            """)
    Page<SparePartCatalogEntity> search(
            @Param("category") CatalogEnums.SparePartCategory category,
            @Param("vehicleCategory") VehicleCategory vehicleCategory,
            @Param("brandId") UUID brandId,
            @Param("active") Boolean active,
            @Param("search") String search,
            Pageable pageable);
}
