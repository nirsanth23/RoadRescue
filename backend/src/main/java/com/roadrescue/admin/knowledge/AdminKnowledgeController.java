package com.roadrescue.admin.knowledge;

import com.roadrescue.admin.audit.AdminAccessGuard;
import com.roadrescue.admin.audit.AdminAuditOutcome;
import com.roadrescue.admin.audit.AdminAuditService;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.PreferredLanguage;
import com.roadrescue.auth.VehicleCategory;
import com.roadrescue.common.exception.ConflictException;
import com.roadrescue.common.exception.NotFoundException;
import com.roadrescue.common.exception.OptimisticConflictException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/knowledge-articles")
@PreAuthorize("hasRole('ADMIN')")
@Tag(
        name = "Admin Repair Knowledge Base",
        description = "Curated multilingual repair troubleshooting articles ready for future Phase 5 AI RAG")
public class AdminKnowledgeController {

    private final AdminAccessGuard adminAccessGuard;
    private final RepairKnowledgeArticleRepository articleRepository;
    private final AdminAuditService auditService;

    public AdminKnowledgeController(
            AdminAccessGuard adminAccessGuard,
            RepairKnowledgeArticleRepository articleRepository,
            AdminAuditService auditService) {
        this.adminAccessGuard = adminAccessGuard;
        this.articleRepository = articleRepository;
        this.auditService = auditService;
    }

    @GetMapping
    @Transactional(readOnly = true)
    @Operation(summary = "List curated repair knowledge articles")
    public KnowledgeArticlePageDto listArticles(
            Authentication authentication,
            @RequestParam(required = false) VehicleCategory vehicleCategory,
            @RequestParam(required = false) KnowledgeEnums.SymptomCategory symptomCategory,
            @RequestParam(required = false) PreferredLanguage language,
            @RequestParam(required = false) KnowledgeEnums.PublishStatus publishStatus,
            @RequestParam(required = false) String query,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        adminAccessGuard.requireActiveAdmin(authentication);
        Page<RepairKnowledgeArticleEntity> result = articleRepository.search(
                vehicleCategory,
                symptomCategory,
                language,
                publishStatus,
                trimToNull(query),
                PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 100)));
        return new KnowledgeArticlePageDto(
                result.getContent().stream().map(KnowledgeArticleDto::from).toList(),
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages());
    }

    @PostMapping
    @Transactional
    @Operation(summary = "Create a repair knowledge article in DRAFT or PUBLISHED state")
    public KnowledgeArticleDto createArticle(
            Authentication authentication, @Valid @RequestBody SaveKnowledgeArticleRequest request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        String slug = toSlug(request.title(), request.language());
        if (articleRepository.existsBySlugIgnoreCase(slug)) {
            slug = slug + "-" + UUID.randomUUID().toString().substring(0, 6);
        }

        RepairKnowledgeArticleEntity entity = new RepairKnowledgeArticleEntity();
        entity.setSlug(slug);
        entity.setTitle(request.title().trim());
        entity.setVehicleCategory(request.vehicleCategory());
        entity.setSymptomCategory(request.symptomCategory());
        entity.setLanguage(request.language());
        entity.setSeverityLevel(request.severityLevel());
        entity.setSummary(request.summary().trim());
        entity.setSymptomsMarkdown(request.symptomsMarkdown().trim());
        entity.setSafeChecksMarkdown(request.safeChecksMarkdown().trim());
        entity.setDoNotDoMarkdown(request.doNotDoMarkdown().trim());
        entity.setRecommendedServiceType(request.recommendedServiceType());
        entity.setSourceReference(trimToNull(request.sourceReference()));
        entity.setPublishStatus(
                request.publishStatus() == null ? KnowledgeEnums.PublishStatus.DRAFT : request.publishStatus());
        entity.setEmbeddingStatus(KnowledgeEnums.EmbeddingStatus.PENDING_EMBEDDING);
        entity.setCreatedBySubject(actor.subject());
        entity.setUpdatedBySubject(actor.subject());
        RepairKnowledgeArticleEntity saved = articleRepository.saveAndFlush(entity);

        auditService.recordSuccess(
                actor,
                "KNOWLEDGE_ARTICLE_CREATED",
                "REPAIR_KNOWLEDGE_ARTICLE",
                saved.getId().toString(),
                "Created repair knowledge article " + saved.getSlug() + ".",
                null,
                snapshot(saved));
        return KnowledgeArticleDto.from(saved);
    }

    @PutMapping("/{articleId}")
    @Transactional
    @Operation(summary = "Update a repair knowledge article and mark embeddings STALE when published/synced")
    public KnowledgeArticleDto updateArticle(
            Authentication authentication,
            @PathVariable UUID articleId,
            @Valid @RequestBody UpdateKnowledgeArticleRequest request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        RepairKnowledgeArticleEntity entity = articleRepository
                .findById(articleId)
                .orElseThrow(() -> new NotFoundException("Repair knowledge article not found."));
        if (request.version() == null || !request.version().equals(entity.getVersion())) {
            throw new OptimisticConflictException(
                    "This repair knowledge article was updated by another administrator. Refresh and retry.");
        }

        Map<String, Object> before = snapshot(entity);
        entity.setTitle(request.title().trim());
        entity.setVehicleCategory(request.vehicleCategory());
        entity.setSymptomCategory(request.symptomCategory());
        entity.setLanguage(request.language());
        entity.setSeverityLevel(request.severityLevel());
        entity.setSummary(request.summary().trim());
        entity.setSymptomsMarkdown(request.symptomsMarkdown().trim());
        entity.setSafeChecksMarkdown(request.safeChecksMarkdown().trim());
        entity.setDoNotDoMarkdown(request.doNotDoMarkdown().trim());
        entity.setRecommendedServiceType(request.recommendedServiceType());
        entity.setSourceReference(trimToNull(request.sourceReference()));
        if (entity.getEmbeddingStatus() == KnowledgeEnums.EmbeddingStatus.SYNCED
                || entity.getPublishStatus() == KnowledgeEnums.PublishStatus.PUBLISHED) {
            entity.setEmbeddingStatus(KnowledgeEnums.EmbeddingStatus.STALE);
        }
        entity.setUpdatedBySubject(actor.subject());
        RepairKnowledgeArticleEntity saved = articleRepository.saveAndFlush(entity);

        auditService.recordSuccess(
                actor,
                "KNOWLEDGE_ARTICLE_UPDATED",
                "REPAIR_KNOWLEDGE_ARTICLE",
                saved.getId().toString(),
                "Updated repair knowledge article " + saved.getSlug() + ".",
                before,
                snapshot(saved));
        return KnowledgeArticleDto.from(saved);
    }

    @PatchMapping("/{articleId}/publish-status")
    @Transactional
    @Operation(summary = "Change publish status (DRAFT, PUBLISHED, ARCHIVED) of a repair knowledge article")
    public KnowledgeArticleDto updatePublishStatus(
            Authentication authentication,
            @PathVariable UUID articleId,
            @Valid @RequestBody UpdatePublishStatusRequest request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        RepairKnowledgeArticleEntity entity = articleRepository
                .findById(articleId)
                .orElseThrow(() -> new NotFoundException("Repair knowledge article not found."));
        if (request.version() == null || !request.version().equals(entity.getVersion())) {
            throw new OptimisticConflictException(
                    "This repair knowledge article was updated by another administrator. Refresh and retry.");
        }
        if (entity.getPublishStatus() == request.publishStatus()) {
            auditService.recordDetachedOutcome(
                    actor,
                    "KNOWLEDGE_ARTICLE_STATUS_REJECTED",
                    "REPAIR_KNOWLEDGE_ARTICLE",
                    articleId.toString(),
                    AdminAuditOutcome.FAILED,
                    "Article publish status already equals " + request.publishStatus() + ".",
                    snapshot(entity),
                    null,
                    "NO_STATE_CHANGE");
            throw new ConflictException(
                    "NO_STATE_CHANGE", "Article publish status is already " + request.publishStatus() + ".");
        }

        Map<String, Object> before = snapshot(entity);
        entity.setPublishStatus(request.publishStatus());
        entity.setUpdatedBySubject(actor.subject());
        RepairKnowledgeArticleEntity saved = articleRepository.saveAndFlush(entity);

        auditService.recordSuccess(
                actor,
                "KNOWLEDGE_ARTICLE_STATUS_CHANGED",
                "REPAIR_KNOWLEDGE_ARTICLE",
                saved.getId().toString(),
                "Set knowledge article " + saved.getSlug() + " status to " + saved.getPublishStatus() + ".",
                before,
                snapshot(saved));
        return KnowledgeArticleDto.from(saved);
    }

    private String toSlug(String title, PreferredLanguage language) {
        String normalized = title.trim()
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        String langPrefix = language.name().toLowerCase(Locale.ROOT);
        if (normalized.isEmpty()) {
            return langPrefix + "-guide-" + UUID.randomUUID().toString().substring(0, 8);
        }
        String candidate = langPrefix + "-" + normalized;
        if (candidate.length() > 110) {
            return candidate.substring(0, 110);
        }
        return candidate;
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private Map<String, Object> snapshot(RepairKnowledgeArticleEntity entity) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("slug", entity.getSlug());
        map.put("language", entity.getLanguage().name());
        map.put("publishStatus", entity.getPublishStatus().name());
        map.put("embeddingStatus", entity.getEmbeddingStatus().name());
        return map;
    }

    public record SaveKnowledgeArticleRequest(
            @NotBlank @Size(max = 200) String title,
            VehicleCategory vehicleCategory,
            @NotNull KnowledgeEnums.SymptomCategory symptomCategory,
            @NotNull PreferredLanguage language,
            @NotNull KnowledgeEnums.SeverityLevel severityLevel,
            @NotBlank @Size(max = 1000) String summary,
            @NotBlank String symptomsMarkdown,
            @NotBlank String safeChecksMarkdown,
            @NotBlank String doNotDoMarkdown,
            @NotNull KnowledgeEnums.RecommendedServiceType recommendedServiceType,
            @Size(max = 255) String sourceReference,
            KnowledgeEnums.PublishStatus publishStatus) {}

    public record UpdateKnowledgeArticleRequest(
            @NotBlank @Size(max = 200) String title,
            VehicleCategory vehicleCategory,
            @NotNull KnowledgeEnums.SymptomCategory symptomCategory,
            @NotNull PreferredLanguage language,
            @NotNull KnowledgeEnums.SeverityLevel severityLevel,
            @NotBlank @Size(max = 1000) String summary,
            @NotBlank String symptomsMarkdown,
            @NotBlank String safeChecksMarkdown,
            @NotBlank String doNotDoMarkdown,
            @NotNull KnowledgeEnums.RecommendedServiceType recommendedServiceType,
            @Size(max = 255) String sourceReference,
            @NotNull Long version) {}

    public record UpdatePublishStatusRequest(
            @NotNull KnowledgeEnums.PublishStatus publishStatus, @NotNull Long version) {}

    public record KnowledgeArticleDto(
            UUID id,
            String slug,
            String title,
            VehicleCategory vehicleCategory,
            KnowledgeEnums.SymptomCategory symptomCategory,
            PreferredLanguage language,
            KnowledgeEnums.SeverityLevel severityLevel,
            String summary,
            String symptomsMarkdown,
            String safeChecksMarkdown,
            String doNotDoMarkdown,
            KnowledgeEnums.RecommendedServiceType recommendedServiceType,
            String sourceReference,
            KnowledgeEnums.PublishStatus publishStatus,
            KnowledgeEnums.EmbeddingStatus embeddingStatus,
            String createdBySubject,
            String updatedBySubject,
            Instant createdAt,
            Instant updatedAt,
            long version) {
        public static KnowledgeArticleDto from(RepairKnowledgeArticleEntity entity) {
            return new KnowledgeArticleDto(
                    entity.getId(),
                    entity.getSlug(),
                    entity.getTitle(),
                    entity.getVehicleCategory(),
                    entity.getSymptomCategory(),
                    entity.getLanguage(),
                    entity.getSeverityLevel(),
                    entity.getSummary(),
                    entity.getSymptomsMarkdown(),
                    entity.getSafeChecksMarkdown(),
                    entity.getDoNotDoMarkdown(),
                    entity.getRecommendedServiceType(),
                    entity.getSourceReference(),
                    entity.getPublishStatus(),
                    entity.getEmbeddingStatus(),
                    entity.getCreatedBySubject(),
                    entity.getUpdatedBySubject(),
                    entity.getCreatedAt(),
                    entity.getUpdatedAt(),
                    entity.getVersion());
        }
    }

    public record KnowledgeArticlePageDto(
            List<KnowledgeArticleDto> items, int page, int size, long totalElements, int totalPages) {}
}
