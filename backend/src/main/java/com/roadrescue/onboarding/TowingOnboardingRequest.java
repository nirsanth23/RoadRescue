package com.roadrescue.onboarding;

import com.roadrescue.provider.TowTruckType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record TowingOnboardingRequest(
        @Valid @NotNull(message = "Provider profile details are required.") ProviderCommonDetails common,
        @NotBlank(message = "Recovery vehicle registration number is required.") @Size(max = 50)
                String vehicleRegistrationNumber,
        @NotNull(message = "Tow truck type is required.") TowTruckType towTruckType,
        @NotBlank(message = "Commercial driving licence number is required.") @Size(max = 100)
                String commercialDriverLicenceNumber,
        @NotBlank(message = "Carrier / recovery permit number is required.") @Size(max = 100)
                String carrierPermitNumber,
        @NotNull(message = "Maximum load capacity is required.")
                @DecimalMin(value = "0.5", message = "Maximum load capacity must be at least 0.5 tonnes.")
                @DecimalMax(value = "50.0", message = "Maximum load capacity cannot exceed 50 tonnes.")
                BigDecimal maxLoadTonnes) {}
