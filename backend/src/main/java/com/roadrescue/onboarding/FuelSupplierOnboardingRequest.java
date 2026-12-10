package com.roadrescue.onboarding;

import com.roadrescue.provider.FuelType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Set;

public record FuelSupplierOnboardingRequest(
        @Valid @NotNull(message = "Provider profile details are required.") ProviderCommonDetails common,
        @Size(max = 180) String fuelStationAffiliation,
        @NotBlank(message = "Delivery vehicle registration number is required.") @Size(max = 50)
                String deliveryVehicleRegistration,
        @NotBlank(message = "Fuel transport permit or dealer authorization number is required.") @Size(max = 100)
                String fuelTransportPermitNumber,
        @NotBlank(message = "Driver's licence number is required.") @Size(max = 100) String driversLicenceNumber,
        @NotNull(message = "Maximum container capacity is required.")
                @Min(value = 5, message = "Maximum container capacity must be at least 5 litres.")
                @Max(value = 5000, message = "Maximum container capacity cannot exceed 5000 litres.")
                Integer maxContainerLitres,
        @NotEmpty(message = "Select at least one supported fuel type.") Set<@NotNull FuelType> supportedFuelTypes) {}
