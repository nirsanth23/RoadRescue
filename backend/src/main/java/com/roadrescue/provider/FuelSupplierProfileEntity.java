package com.roadrescue.provider;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapsId;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "fuel_supplier_profiles")
public class FuelSupplierProfileEntity {

    @Id
    @Column(name = "provider_id")
    private UUID providerId;

    @OneToOne(optional = false)
    @MapsId
    @JoinColumn(name = "provider_id")
    private ServiceProviderEntity provider;

    @Column(name = "fuel_station_affiliation", length = 180)
    private String fuelStationAffiliation;

    @Column(name = "delivery_vehicle_registration", nullable = false, length = 50)
    private String deliveryVehicleRegistration;

    @Column(name = "fuel_transport_permit_number", nullable = false, length = 100)
    private String fuelTransportPermitNumber;

    @Column(name = "drivers_licence_number", nullable = false, length = 100)
    private String driversLicenceNumber;

    @Column(name = "max_container_litres", nullable = false)
    private int maxContainerLitres;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "fuel_supplier_fuel_types", joinColumns = @JoinColumn(name = "provider_id"))
    @Enumerated(EnumType.STRING)
    @Column(name = "fuel_type", nullable = false, length = 32)
    private Set<FuelType> supportedFuelTypes = new HashSet<>();

    public UUID getProviderId() {
        return providerId;
    }

    public ServiceProviderEntity getProvider() {
        return provider;
    }

    public void setProvider(ServiceProviderEntity provider) {
        this.provider = provider;
    }

    public String getFuelStationAffiliation() {
        return fuelStationAffiliation;
    }

    public void setFuelStationAffiliation(String fuelStationAffiliation) {
        this.fuelStationAffiliation = fuelStationAffiliation;
    }

    public String getDeliveryVehicleRegistration() {
        return deliveryVehicleRegistration;
    }

    public void setDeliveryVehicleRegistration(String deliveryVehicleRegistration) {
        this.deliveryVehicleRegistration = deliveryVehicleRegistration;
    }

    public String getFuelTransportPermitNumber() {
        return fuelTransportPermitNumber;
    }

    public void setFuelTransportPermitNumber(String fuelTransportPermitNumber) {
        this.fuelTransportPermitNumber = fuelTransportPermitNumber;
    }

    public String getDriversLicenceNumber() {
        return driversLicenceNumber;
    }

    public void setDriversLicenceNumber(String driversLicenceNumber) {
        this.driversLicenceNumber = driversLicenceNumber;
    }

    public int getMaxContainerLitres() {
        return maxContainerLitres;
    }

    public void setMaxContainerLitres(int maxContainerLitres) {
        this.maxContainerLitres = maxContainerLitres;
    }

    public Set<FuelType> getSupportedFuelTypes() {
        return supportedFuelTypes;
    }

    public void setSupportedFuelTypes(Set<FuelType> supportedFuelTypes) {
        this.supportedFuelTypes = new HashSet<>(supportedFuelTypes);
    }
}
