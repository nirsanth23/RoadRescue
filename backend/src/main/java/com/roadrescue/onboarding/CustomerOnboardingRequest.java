package com.roadrescue.onboarding;

import com.roadrescue.auth.PreferredLanguage;
import com.roadrescue.auth.VehicleCategory;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CustomerOnboardingRequest(
        @NotBlank(message = "Full name is required.") @Size(max = 150) String fullName,
        @NotBlank(message = "Phone number is required.")
                @Pattern(regexp = "^[+]?[0-9\\s-]{7,20}$", message = "Enter a valid phone number.")
                String phoneNumber,
        @NotNull(message = "Preferred language is required.") PreferredLanguage preferredLanguage,
        @Size(max = 100) String city,
        @Size(max = 150) String emergencyContactName,
        @Pattern(regexp = "^$|^[+]?[0-9\\s-]{7,20}$", message = "Enter a valid emergency contact phone number.")
                String emergencyContactPhone,
        VehicleCategory defaultVehicleCategory) {}
