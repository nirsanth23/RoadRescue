package com.roadrescue.common.web;

import java.time.Instant;
import java.util.List;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authenticated baseline endpoint used to verify OAuth2 resource server authentication and role
 * extraction during Phase 1 before business modules are introduced.
 */
@RestController
@RequestMapping("/api/v1/system")
public class SystemPingController {

    @GetMapping("/ping")
    public PingResponse ping(Authentication authentication) {
        List<String> roles = authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .filter(authority -> authority.startsWith("ROLE_"))
                .sorted()
                .toList();
        return new PingResponse("ok", authentication.getName(), roles, Instant.now());
    }

    public record PingResponse(String status, String subject, List<String> roles, Instant timestamp) {}
}
