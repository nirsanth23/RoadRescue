package com.roadrescue.onboarding;

import com.roadrescue.auth.AuthSessionDto;
import com.roadrescue.auth.CurrentUserResolver;
import com.roadrescue.auth.JwtPrincipal;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/onboarding")
public class OnboardingController {

    private final CurrentUserResolver currentUserResolver;
    private final OnboardingService onboardingService;

    public OnboardingController(CurrentUserResolver currentUserResolver, OnboardingService onboardingService) {
        this.currentUserResolver = currentUserResolver;
        this.onboardingService = onboardingService;
    }

    @PostMapping("/customer")
    public AuthSessionDto onboardCustomer(
            Authentication authentication, @Valid @RequestBody CustomerOnboardingRequest request) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        return onboardingService.onboardCustomer(principal, request);
    }

    @PostMapping("/mechanic")
    public AuthSessionDto onboardMechanic(
            Authentication authentication, @Valid @RequestBody MechanicOnboardingRequest request) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        return onboardingService.onboardMechanic(principal, request);
    }

    @PostMapping("/towing")
    public AuthSessionDto onboardTowingProvider(
            Authentication authentication, @Valid @RequestBody TowingOnboardingRequest request) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        return onboardingService.onboardTowingProvider(principal, request);
    }

    @PostMapping("/fuel")
    public AuthSessionDto onboardFuelSupplier(
            Authentication authentication, @Valid @RequestBody FuelSupplierOnboardingRequest request) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        return onboardingService.onboardFuelSupplier(principal, request);
    }

    @PostMapping("/retry")
    public AuthSessionDto retryPendingOnboarding(Authentication authentication) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        return onboardingService.retryPendingOnboarding(principal);
    }
}
