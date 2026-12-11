package com.roadrescue.admin.catalog;

import com.roadrescue.auth.VehicleCategory;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "spare_parts_catalog")
public class SparePartCatalogEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "part_code", nullable = false, unique = true, length = 64)
    private String partCode;

    @Column(name = "part_name", nullable = false, length = 160)
    private String partName;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", nullable = false, length = 32)
    private CatalogEnums.SparePartCategory category;

    @Enumerated(EnumType.STRING)
    @Column(name = "vehicle_category", nullable = false, length = 32)
    private VehicleCategory vehicleCategory;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "brand_id")
    private VehicleBrandEntity brand;

    @Column(name = "compatible_model_note", length = 200)
    private String compatibleModelNote;

    @Enumerated(EnumType.STRING)
    @Column(name = "unit", nullable = false, length = 24)
    private CatalogEnums.SparePartUnit unit;

    @Column(name = "min_indicative_price", nullable = false, precision = 12, scale = 2)
    private BigDecimal minIndicativePrice;

    @Column(name = "max_indicative_price", nullable = false, precision = 12, scale = 2)
    private BigDecimal maxIndicativePrice;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "currency", nullable = false, columnDefinition = "bpchar(3)", length = 3)
    private String currency = "LKR";

    @Enumerated(EnumType.STRING)
    @Column(name = "part_grade", nullable = false, length = 24)
    private CatalogEnums.PartGrade partGrade;

    @Column(name = "notes")
    private String notes;

    @Column(name = "active", nullable = false)
    private boolean active = true;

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

    public String getPartCode() {
        return partCode;
    }

    public void setPartCode(String partCode) {
        this.partCode = partCode;
    }

    public String getPartName() {
        return partName;
    }

    public void setPartName(String partName) {
        this.partName = partName;
    }

    public CatalogEnums.SparePartCategory getCategory() {
        return category;
    }

    public void setCategory(CatalogEnums.SparePartCategory category) {
        this.category = category;
    }

    public VehicleCategory getVehicleCategory() {
        return vehicleCategory;
    }

    public void setVehicleCategory(VehicleCategory vehicleCategory) {
        this.vehicleCategory = vehicleCategory;
    }

    public VehicleBrandEntity getBrand() {
        return brand;
    }

    public void setBrand(VehicleBrandEntity brand) {
        this.brand = brand;
    }

    public String getCompatibleModelNote() {
        return compatibleModelNote;
    }

    public void setCompatibleModelNote(String compatibleModelNote) {
        this.compatibleModelNote = compatibleModelNote;
    }

    public CatalogEnums.SparePartUnit getUnit() {
        return unit;
    }

    public void setUnit(CatalogEnums.SparePartUnit unit) {
        this.unit = unit;
    }

    public BigDecimal getMinIndicativePrice() {
        return minIndicativePrice;
    }

    public void setMinIndicativePrice(BigDecimal minIndicativePrice) {
        this.minIndicativePrice = minIndicativePrice;
    }

    public BigDecimal getMaxIndicativePrice() {
        return maxIndicativePrice;
    }

    public void setMaxIndicativePrice(BigDecimal maxIndicativePrice) {
        this.maxIndicativePrice = maxIndicativePrice;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public CatalogEnums.PartGrade getPartGrade() {
        return partGrade;
    }

    public void setPartGrade(CatalogEnums.PartGrade partGrade) {
        this.partGrade = partGrade;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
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
