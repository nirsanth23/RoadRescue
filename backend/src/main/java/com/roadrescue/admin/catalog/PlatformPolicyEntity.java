package com.roadrescue.admin.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;

@Entity
@Table(name = "platform_policies")
public class PlatformPolicyEntity {

    @Id
    @Column(name = "policy_key", nullable = false, length = 64)
    private String policyKey;

    @Column(name = "policy_value", nullable = false, length = 120)
    private String policyValue;

    @Enumerated(EnumType.STRING)
    @Column(name = "value_type", nullable = false, length = 16)
    private CatalogEnums.PolicyValueType valueType;

    @Column(name = "unit", length = 32)
    private String unit;

    @Column(name = "description", nullable = false)
    private String description;

    @Column(name = "updated_by_subject", length = 128)
    private String updatedBySubject;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getPolicyKey() {
        return policyKey;
    }

    public void setPolicyKey(String policyKey) {
        this.policyKey = policyKey;
    }

    public String getPolicyValue() {
        return policyValue;
    }

    public void setPolicyValue(String policyValue) {
        this.policyValue = policyValue;
    }

    public CatalogEnums.PolicyValueType getValueType() {
        return valueType;
    }

    public void setValueType(CatalogEnums.PolicyValueType valueType) {
        this.valueType = valueType;
    }

    public String getUnit() {
        return unit;
    }

    public void setUnit(String unit) {
        this.unit = unit;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getUpdatedBySubject() {
        return updatedBySubject;
    }

    public void setUpdatedBySubject(String updatedBySubject) {
        this.updatedBySubject = updatedBySubject;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public long getVersion() {
        return version;
    }
}
