package com.roadrescue.onboarding;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Set;

public record MechanicOnboardingRequest(
        @Valid @NotNull(message = "Provider profile details are required.") ProviderCommonDetails common,
        boolean mobileServiceAvailable,
        @Size(max = 255) String workshopAddress,
        @NotEmpty(message = "Select at least one mechanic specialization.")
                Set<@NotBlank @Size(max = 64) String> specializations,
        @Size(max = 100) String tradeCertificateNumber,
        @Size(max = 100) String driversLicenceNumber,
        @NotNull(message = "Years of experience is required.")
                @Min(value = 0, message = "Years of experience cannot be negative.")
                @Max(value = 70, message = "Years of experience cannot exceed 70.")
                Integer yearsOfExperience) {}
