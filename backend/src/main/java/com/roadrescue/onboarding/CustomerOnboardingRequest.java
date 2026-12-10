package com.roadrescue.onboarding;

import com.roadrescue.auth.PreferredLanguage;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CustomerOnboardingRequest(
        @NotBlank(message = "Full name is required.") @Size(max = 150) String fullName,
        @NotBlank(message = "Mobile phone number is required.")
                @Pattern(regexp = "^[+]?[0-9\\s-]{7,20}$", message = "Enter a valid mobile phone number.")
                String phoneNumber,
        @NotNull(message = "Preferred language is required.") PreferredLanguage preferredLanguage,
        @NotBlank(message = "Home city is required.") @Size(max = 100) String city,
        @NotBlank(message = "Emergency contact name is required.") @Size(max = 150) String emergencyContactName,
        @NotBlank(message = "Emergency contact phone number is required.")
                @Pattern(regexp = "^[+]?[0-9\\s-]{7,20}$", message = "Enter a valid emergency contact phone number.")
                String emergencyContactPhone) {}
