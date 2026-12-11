package com.roadrescue.admin.provider;

import com.roadrescue.provider.ServiceProviderEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "provider_verification_items")
public class ProviderVerificationItemEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "provider_id", nullable = false)
    private ServiceProviderEntity provider;

    @Enumerated(EnumType.STRING)
    @Column(name = "check_code", nullable = false, length = 64)
    private ProviderVerificationCheckCode checkCode;

    @Column(name = "applicable", nullable = false)
    private boolean applicable = true;

    @Column(name = "verified", nullable = false)
    private boolean verified = false;

    @Column(name = "notes")
    private String notes;

    @Column(name = "verified_by_subject", length = 128)
    private String verifiedBySubject;

    @Column(name = "verified_at")
    private Instant verifiedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public ServiceProviderEntity getProvider() {
        return provider;
    }

    public void setProvider(ServiceProviderEntity provider) {
        this.provider = provider;
    }

    public ProviderVerificationCheckCode getCheckCode() {
        return checkCode;
    }

    public void setCheckCode(ProviderVerificationCheckCode checkCode) {
        this.checkCode = checkCode;
    }

    public boolean isApplicable() {
        return applicable;
    }

    public void setApplicable(boolean applicable) {
        this.applicable = applicable;
    }

    public boolean isVerified() {
        return verified;
    }

    public void setVerified(boolean verified) {
        this.verified = verified;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public String getVerifiedBySubject() {
        return verifiedBySubject;
    }

    public void setVerifiedBySubject(String verifiedBySubject) {
        this.verifiedBySubject = verifiedBySubject;
    }

    public Instant getVerifiedAt() {
        return verifiedAt;
    }

    public void setVerifiedAt(Instant verifiedAt) {
        this.verifiedAt = verifiedAt;
    }
}
