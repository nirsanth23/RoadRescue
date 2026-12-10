package com.roadrescue.auth;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final CurrentUserResolver currentUserResolver;
    private final AuthSessionService authSessionService;
    private final RegistrationIntentTokenService registrationIntentTokenService;

    public AuthController(
            CurrentUserResolver currentUserResolver,
            AuthSessionService authSessionService,
            RegistrationIntentTokenService registrationIntentTokenService) {
        this.currentUserResolver = currentUserResolver;
        this.authSessionService = authSessionService;
        this.registrationIntentTokenService = registrationIntentTokenService;
    }

    @PostMapping("/registration-intents")
    public RegistrationIntentResponse createRegistrationIntent(
            @Valid @RequestBody CreateRegistrationIntentRequest request) {
        RegistrationIntentTokenService.IssuedRegistrationIntent issued =
                registrationIntentTokenService.issue(request.intendedRole());
        return new RegistrationIntentResponse(issued.intentToken(), issued.intendedRole(), issued.expiresAt());
    }

    @GetMapping("/me")
    public AuthSessionDto getCurrentSession(Authentication authentication) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        return authSessionService.getOrReconcileSession(principal);
    }

    @PostMapping("/verify-email/resend")
    public ResponseEntity<Map<String, String>> resendVerificationEmail(Authentication authentication) {
        JwtPrincipal principal = currentUserResolver.requirePrincipal(authentication);
        authSessionService.resendVerificationEmail(principal);
        return ResponseEntity.accepted().body(Map.of("status", "verification_email_sent"));
    }

    public record CreateRegistrationIntentRequest(
            @NotNull(message = "Intended role is required.") UserRole intendedRole) {}

    public record RegistrationIntentResponse(String intentToken, UserRole intendedRole, Instant expiresAt) {}
}
