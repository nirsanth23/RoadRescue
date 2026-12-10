package com.roadrescue.provider;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapsId;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "towing_provider_profiles")
public class TowingProviderProfileEntity {

    @Id
    @Column(name = "provider_id")
    private UUID providerId;

    @OneToOne(optional = false)
    @MapsId
    @JoinColumn(name = "provider_id")
    private ServiceProviderEntity provider;

    @Column(name = "vehicle_registration_number", nullable = false, length = 50)
    private String vehicleRegistrationNumber;

    @Enumerated(EnumType.STRING)
    @Column(name = "tow_truck_type", nullable = false, length = 32)
    private TowTruckType towTruckType;

    @Column(name = "commercial_driver_licence_number", nullable = false, length = 100)
    private String commercialDriverLicenceNumber;

    @Column(name = "carrier_permit_number", nullable = false, length = 100)
    private String carrierPermitNumber;

    @Column(name = "max_load_tonnes", nullable = false, precision = 5, scale = 2)
    private BigDecimal maxLoadTonnes;

    public UUID getProviderId() {
        return providerId;
    }

    public ServiceProviderEntity getProvider() {
        return provider;
    }

    public void setProvider(ServiceProviderEntity provider) {
        this.provider = provider;
    }

    public String getVehicleRegistrationNumber() {
        return vehicleRegistrationNumber;
    }

    public void setVehicleRegistrationNumber(String vehicleRegistrationNumber) {
        this.vehicleRegistrationNumber = vehicleRegistrationNumber;
    }

    public TowTruckType getTowTruckType() {
        return towTruckType;
    }

    public void setTowTruckType(TowTruckType towTruckType) {
        this.towTruckType = towTruckType;
    }

    public String getCommercialDriverLicenceNumber() {
        return commercialDriverLicenceNumber;
    }

    public void setCommercialDriverLicenceNumber(String commercialDriverLicenceNumber) {
        this.commercialDriverLicenceNumber = commercialDriverLicenceNumber;
    }

    public String getCarrierPermitNumber() {
        return carrierPermitNumber;
    }

    public void setCarrierPermitNumber(String carrierPermitNumber) {
        this.carrierPermitNumber = carrierPermitNumber;
    }

    public BigDecimal getMaxLoadTonnes() {
        return maxLoadTonnes;
    }

    public void setMaxLoadTonnes(BigDecimal maxLoadTonnes) {
        this.maxLoadTonnes = maxLoadTonnes;
    }
}
