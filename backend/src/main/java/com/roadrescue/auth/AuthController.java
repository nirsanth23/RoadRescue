package com.roadrescue.auth;

import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final CurrentUserResolver currentUserResolver;
    private final AuthSessionService authSessionService;

    public AuthController(CurrentUserResolver currentUserResolver, AuthSessionService authSessionService) {
        this.currentUserResolver = currentUserResolver;
        this.authSessionService = authSessionService;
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
}
