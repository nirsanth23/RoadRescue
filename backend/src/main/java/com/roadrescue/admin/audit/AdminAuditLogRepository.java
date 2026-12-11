package com.roadrescue.admin.audit;

import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AdminAuditLogRepository extends JpaRepository<AdminAuditLogEntity, Long> {

    @Query(
            """
            SELECT a FROM AdminAuditLogEntity a
            WHERE (CAST(:actionType AS string) IS NULL OR a.actionType = :actionType)
              AND (CAST(:targetType AS string) IS NULL OR a.targetType = :targetType)
              AND (:outcome IS NULL OR a.outcome = :outcome)
              AND (CAST(:actorSubject AS string) IS NULL
                   OR LOWER(a.actorEmail) LIKE LOWER(CONCAT('%', CAST(:actorSubject AS string), '%'))
                   OR a.actorSubject = :actorSubject)
              AND (CAST(:fromInstant AS timestamp) IS NULL OR a.createdAt >= :fromInstant)
              AND (CAST(:toInstant AS timestamp) IS NULL OR a.createdAt <= :toInstant)
            ORDER BY a.createdAt DESC, a.id DESC
            """)
    Page<AdminAuditLogEntity> search(
            @Param("actionType") String actionType,
            @Param("targetType") String targetType,
            @Param("outcome") AdminAuditOutcome outcome,
            @Param("actorSubject") String actorSubject,
            @Param("fromInstant") Instant fromInstant,
            @Param("toInstant") Instant toInstant,
            Pageable pageable);

    List<AdminAuditLogEntity> findTop10ByOrderByCreatedAtDescIdDesc();
}
