package com.roadrescue.admin.knowledge;

import com.roadrescue.auth.PreferredLanguage;
import com.roadrescue.auth.VehicleCategory;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "repair_knowledge_articles")
public class RepairKnowledgeArticleEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "slug", nullable = false, unique = true, length = 120)
    private String slug;

    @Column(name = "title", nullable = false, length = 200)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(name = "vehicle_category", length = 32)
    private VehicleCategory vehicleCategory;

    @Enumerated(EnumType.STRING)
    @Column(name = "symptom_category", nullable = false, length = 40)
    private KnowledgeEnums.SymptomCategory symptomCategory;

    @Enumerated(EnumType.STRING)
    @Column(name = "language", nullable = false, length = 8)
    private PreferredLanguage language;

    @Enumerated(EnumType.STRING)
    @Column(name = "severity_level", nullable = false, length = 32)
    private KnowledgeEnums.SeverityLevel severityLevel;

    @Column(name = "summary", nullable = false)
    private String summary;

    @Column(name = "symptoms_markdown", nullable = false)
    private String symptomsMarkdown;

    @Column(name = "safe_checks_markdown", nullable = false)
    private String safeChecksMarkdown;

    @Column(name = "do_not_do_markdown", nullable = false)
    private String doNotDoMarkdown;

    @Enumerated(EnumType.STRING)
    @Column(name = "recommended_service_type", nullable = false, length = 32)
    private KnowledgeEnums.RecommendedServiceType recommendedServiceType;

    @Column(name = "source_reference", length = 255)
    private String sourceReference;

    @Enumerated(EnumType.STRING)
    @Column(name = "publish_status", nullable = false, length = 24)
    private KnowledgeEnums.PublishStatus publishStatus = KnowledgeEnums.PublishStatus.DRAFT;

    @Enumerated(EnumType.STRING)
    @Column(name = "embedding_status", nullable = false, length = 24)
    private KnowledgeEnums.EmbeddingStatus embeddingStatus = KnowledgeEnums.EmbeddingStatus.PENDING_EMBEDDING;

    @Column(name = "created_by_subject", nullable = false, length = 128)
    private String createdBySubject;

    @Column(name = "updated_by_subject", nullable = false, length = 128)
    private String updatedBySubject;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public String getSlug() {
        return slug;
    }

    public void setSlug(String slug) {
        this.slug = slug;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public VehicleCategory getVehicleCategory() {
        return vehicleCategory;
    }

    public void setVehicleCategory(VehicleCategory vehicleCategory) {
        this.vehicleCategory = vehicleCategory;
    }

    public KnowledgeEnums.SymptomCategory getSymptomCategory() {
        return symptomCategory;
    }

    public void setSymptomCategory(KnowledgeEnums.SymptomCategory symptomCategory) {
        this.symptomCategory = symptomCategory;
    }

    public PreferredLanguage getLanguage() {
        return language;
    }

    public void setLanguage(PreferredLanguage language) {
        this.language = language;
    }

    public KnowledgeEnums.SeverityLevel getSeverityLevel() {
        return severityLevel;
    }

    public void setSeverityLevel(KnowledgeEnums.SeverityLevel severityLevel) {
        this.severityLevel = severityLevel;
    }

    public String getSummary() {
        return summary;
    }

    public void setSummary(String summary) {
        this.summary = summary;
    }

    public String getSymptomsMarkdown() {
        return symptomsMarkdown;
    }

    public void setSymptomsMarkdown(String symptomsMarkdown) {
        this.symptomsMarkdown = symptomsMarkdown;
    }

    public String getSafeChecksMarkdown() {
        return safeChecksMarkdown;
    }

    public void setSafeChecksMarkdown(String safeChecksMarkdown) {
        this.safeChecksMarkdown = safeChecksMarkdown;
    }

    public String getDoNotDoMarkdown() {
        return doNotDoMarkdown;
    }

    public void setDoNotDoMarkdown(String doNotDoMarkdown) {
        this.doNotDoMarkdown = doNotDoMarkdown;
    }

    public KnowledgeEnums.RecommendedServiceType getRecommendedServiceType() {
        return recommendedServiceType;
    }

    public void setRecommendedServiceType(KnowledgeEnums.RecommendedServiceType recommendedServiceType) {
        this.recommendedServiceType = recommendedServiceType;
    }

    public String getSourceReference() {
        return sourceReference;
    }

    public void setSourceReference(String sourceReference) {
        this.sourceReference = sourceReference;
    }

    public KnowledgeEnums.PublishStatus getPublishStatus() {
        return publishStatus;
    }

    public void setPublishStatus(KnowledgeEnums.PublishStatus publishStatus) {
        this.publishStatus = publishStatus;
    }

    public KnowledgeEnums.EmbeddingStatus getEmbeddingStatus() {
        return embeddingStatus;
    }

    public void setEmbeddingStatus(KnowledgeEnums.EmbeddingStatus embeddingStatus) {
        this.embeddingStatus = embeddingStatus;
    }

    public String getCreatedBySubject() {
        return createdBySubject;
    }

    public void setCreatedBySubject(String createdBySubject) {
        this.createdBySubject = createdBySubject;
    }

    public String getUpdatedBySubject() {
        return updatedBySubject;
    }

    public void setUpdatedBySubject(String updatedBySubject) {
        this.updatedBySubject = updatedBySubject;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public long getVersion() {
        return version;
    }
}
