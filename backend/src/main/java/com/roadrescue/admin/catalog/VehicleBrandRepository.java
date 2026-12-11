package com.roadrescue.admin.catalog;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface VehicleBrandRepository extends JpaRepository<VehicleBrandEntity, UUID> {

    boolean existsByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCaseAndIdNot(String name, UUID id);

    boolean existsBySlugIgnoreCase(String slug);

    boolean existsBySlugIgnoreCaseAndIdNot(String slug, UUID id);

    long countByActiveTrue();

    @Query(
            """
            SELECT b FROM VehicleBrandEntity b
            WHERE (:active IS NULL OR b.active = :active)
              AND (CAST(:search AS string) IS NULL
                   OR LOWER(b.name) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                   OR LOWER(COALESCE(b.countryOfOrigin, '')) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')))
            ORDER BY b.name ASC
            """)
    List<VehicleBrandEntity> search(@Param("active") Boolean active, @Param("search") String search);
}
