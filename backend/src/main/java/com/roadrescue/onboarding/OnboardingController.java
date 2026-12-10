package com.roadrescue.onboarding;

import com.roadrescue.auth.AuthSessionDto;
import com.roadrescue.auth.CurrentUserResolver;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.UserRole;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/onboarding")
@Tag(name = "Onboarding", description = "Role-locked onboarding and registration intent binding endpoints")
public class OnboardingController {

    public static final String REGISTRATION_INTENT_HEADER = "X-Registration-Intent";

    private final CurrentUserResolver currentUserResolver;
    private final OnboardingService onboardingService;

    public OnboardingController(CurrentUserResolver currentUserResolver, OnboardingService onboardingService) {
        this.currentUserResolver = currentUserResolver;
        this.onboardingService = onboardingService;
    }

    @PostMapping("/intent/confirm")
    @Operation(summary = "Confirm and bind a signed registration intent token to the verified account")
    public AuthSessionDto confirmRegistrationIntent(
            Authentication authentication, @Valid @RequestBody ConfirmRegistrationIntentRequest request) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        return onboardingService.confirmRegistrationIntent(principal, request.intentToken());
    }

    @PostMapping("/intent/recover")
    @Operation(summary = "Safely bind a portal track once when no registration intent or profile exists")
    public AuthSessionDto recoverRegistrationIntent(
            Authentication authentication, @Valid @RequestBody RecoverRegistrationIntentRequest request) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        return onboardingService.recoverRegistrationIntent(principal, request.intendedRole());
    }

    @PostMapping("/customer")
    @Operation(summary = "Complete mandatory customer profile onboarding for a CUSTOMER-bound account")
    public AuthSessionDto onboardCustomer(
            Authentication authentication,
            @Parameter(description = "Optional signed registration intent token if not yet bound")
                    @RequestHeader(name = REGISTRATION_INTENT_HEADER, required = false)
                    String registrationIntentToken,
            @Valid @RequestBody CustomerOnboardingRequest request) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        return onboardingService.onboardCustomer(principal, registrationIntentToken, request);
    }

    @PostMapping("/mechanic")
    @Operation(summary = "Complete mechanic onboarding for a MECHANIC-bound account")
    public AuthSessionDto onboardMechanic(
            Authentication authentication,
            @Parameter(description = "Optional signed registration intent token if not yet bound")
                    @RequestHeader(name = REGISTRATION_INTENT_HEADER, required = false)
                    String registrationIntentToken,
            @Valid @RequestBody MechanicOnboardingRequest request) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        return onboardingService.onboardMechanic(principal, registrationIntentToken, request);
    }

    @PostMapping("/towing")
    @Operation(summary = "Complete towing provider onboarding for a TOWING_PROVIDER-bound account")
    public AuthSessionDto onboardTowingProvider(
            Authentication authentication,
            @Parameter(description = "Optional signed registration intent token if not yet bound")
                    @RequestHeader(name = REGISTRATION_INTENT_HEADER, required = false)
                    String registrationIntentToken,
            @Valid @RequestBody TowingOnboardingRequest request) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        return onboardingService.onboardTowingProvider(principal, registrationIntentToken, request);
    }

    @PostMapping("/fuel")
    @Operation(summary = "Complete fuel supplier onboarding for a FUEL_SUPPLIER-bound account")
    public AuthSessionDto onboardFuelSupplier(
            Authentication authentication,
            @Parameter(description = "Optional signed registration intent token if not yet bound")
                    @RequestHeader(name = REGISTRATION_INTENT_HEADER, required = false)
                    String registrationIntentToken,
            @Valid @RequestBody FuelSupplierOnboardingRequest request) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        return onboardingService.onboardFuelSupplier(principal, registrationIntentToken, request);
    }

    @PostMapping("/retry")
    @Operation(summary = "Retry pending Keycloak role synchronization after partial onboarding persistence")
    public AuthSessionDto retryPendingOnboarding(Authentication authentication) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        return onboardingService.retryPendingOnboarding(principal);
    }

    public record ConfirmRegistrationIntentRequest(
            @NotBlank(message = "Registration intent token is required.") String intentToken) {}

    public record RecoverRegistrationIntentRequest(
            @NotNull(message = "Intended portal role is required.") UserRole intendedRole) {}
}
