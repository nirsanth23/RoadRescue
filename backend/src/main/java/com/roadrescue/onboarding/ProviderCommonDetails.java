package com.roadrescue.onboarding;

import com.roadrescue.auth.PreferredLanguage;
import com.roadrescue.auth.VehicleCategory;
import com.roadrescue.provider.OperatingMode;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.Set;

public record ProviderCommonDetails(
        @NotBlank(message = "Full name is required.") @Size(max = 150) String fullName,
        @NotBlank(message = "Phone number is required.")
                @Pattern(regexp = "^[+]?[0-9\\s-]{7,20}$", message = "Enter a valid phone number.")
                String phoneNumber,
        @NotNull(message = "Preferred language is required.") PreferredLanguage preferredLanguage,
        @NotNull(message = "Operating mode is required.") OperatingMode operatingMode,
        @NotBlank(message = "Display name is required.") @Size(max = 150) String displayName,
        @Size(max = 180) String businessName,
        @Size(max = 100) String businessRegistrationNumber,
        @NotBlank(message = "National ID or passport reference is required.") @Size(max = 64) String nationalIdNumber,
        @NotBlank(message = "Service city is required.") @Size(max = 100) String serviceCity,
        @NotBlank(message = "Service district is required.") @Size(max = 100) String serviceDistrict,
        @NotNull(message = "Service radius is required.")
                @Min(value = 1, message = "Service radius must be at least 1 km.")
                @Max(value = 200, message = "Service radius cannot exceed 200 km.")
                Integer serviceRadiusKm,
        @NotEmpty(message = "Select at least one supported vehicle category.")
                Set<@NotNull VehicleCategory> supportedVehicleCategories) {}
