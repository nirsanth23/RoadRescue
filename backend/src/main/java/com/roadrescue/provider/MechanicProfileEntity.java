package com.roadrescue.provider;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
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
@Table(name = "mechanic_profiles")
public class MechanicProfileEntity {

    @Id
    @Column(name = "provider_id")
    private UUID providerId;

    @OneToOne(optional = false)
    @MapsId
    @JoinColumn(name = "provider_id")
    private ServiceProviderEntity provider;

    @Column(name = "mobile_service_available", nullable = false)
    private boolean mobileServiceAvailable = true;

    @Column(name = "workshop_address", length = 255)
    private String workshopAddress;

    @Column(name = "trade_certificate_number", length = 100)
    private String tradeCertificateNumber;

    @Column(name = "drivers_licence_number", length = 100)
    private String driversLicenceNumber;

    @Column(name = "years_of_experience", nullable = false)
    private int yearsOfExperience;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "mechanic_specializations", joinColumns = @JoinColumn(name = "provider_id"))
    @Column(name = "specialization", nullable = false, length = 64)
    private Set<String> specializations = new HashSet<>();

    public UUID getProviderId() {
        return providerId;
    }

    public ServiceProviderEntity getProvider() {
        return provider;
    }

    public void setProvider(ServiceProviderEntity provider) {
        this.provider = provider;
    }

    public boolean isMobileServiceAvailable() {
        return mobileServiceAvailable;
    }

    public void setMobileServiceAvailable(boolean mobileServiceAvailable) {
        this.mobileServiceAvailable = mobileServiceAvailable;
    }

    public String getWorkshopAddress() {
        return workshopAddress;
    }

    public void setWorkshopAddress(String workshopAddress) {
        this.workshopAddress = workshopAddress;
    }

    public String getTradeCertificateNumber() {
        return tradeCertificateNumber;
    }

    public void setTradeCertificateNumber(String tradeCertificateNumber) {
        this.tradeCertificateNumber = tradeCertificateNumber;
    }

    public String getDriversLicenceNumber() {
        return driversLicenceNumber;
    }

    public void setDriversLicenceNumber(String driversLicenceNumber) {
        this.driversLicenceNumber = driversLicenceNumber;
    }

    public int getYearsOfExperience() {
        return yearsOfExperience;
    }

    public void setYearsOfExperience(int yearsOfExperience) {
        this.yearsOfExperience = yearsOfExperience;
    }

    public Set<String> getSpecializations() {
        return specializations;
    }

    public void setSpecializations(Set<String> specializations) {
        this.specializations = new HashSet<>(specializations);
    }
}
