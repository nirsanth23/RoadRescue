package com.roadrescue.admin.knowledge;

import com.roadrescue.auth.PreferredLanguage;
import com.roadrescue.auth.VehicleCategory;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RepairKnowledgeArticleRepository extends JpaRepository<RepairKnowledgeArticleEntity, UUID> {

    boolean existsBySlugIgnoreCase(String slug);

    long countByPublishStatus(KnowledgeEnums.PublishStatus publishStatus);

    @Query(
            """
            SELECT a FROM RepairKnowledgeArticleEntity a
            WHERE (:vehicleCategory IS NULL OR a.vehicleCategory = :vehicleCategory)
              AND (:symptomCategory IS NULL OR a.symptomCategory = :symptomCategory)
              AND (:language IS NULL OR a.language = :language)
              AND (:publishStatus IS NULL OR a.publishStatus = :publishStatus)
              AND (CAST(:search AS string) IS NULL
                   OR LOWER(a.title) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                   OR LOWER(a.slug) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                   OR LOWER(a.summary) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')))
            ORDER BY a.updatedAt DESC, a.id DESC
            """)
    Page<RepairKnowledgeArticleEntity> search(
            @Param("vehicleCategory") VehicleCategory vehicleCategory,
            @Param("symptomCategory") KnowledgeEnums.SymptomCategory symptomCategory,
            @Param("language") PreferredLanguage language,
            @Param("publishStatus") KnowledgeEnums.PublishStatus publishStatus,
            @Param("search") String search,
            Pageable pageable);
}
