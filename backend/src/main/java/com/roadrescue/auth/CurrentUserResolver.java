package com.roadrescue.auth;

import java.util.Arrays;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

@Component
public class CurrentUserResolver {

    public JwtPrincipal requirePrincipal(Authentication authentication) {
        if (!(authentication instanceof JwtAuthenticationToken jwtAuth)) {
            throw new IllegalStateException("Expected JwtAuthenticationToken in security context.");
        }
        Jwt jwt = jwtAuth.getToken();
        String subject = jwt.getSubject();
        String email = firstNonBlank(
                jwt.getClaimAsString("email"), jwt.getClaimAsString("preferred_username"), subject + "@unknown.local");
        boolean emailVerified = Boolean.TRUE.equals(jwt.getClaimAsBoolean("email_verified"));
        String fullName = resolveDisplayName(jwt, email);

        Set<UserRole> tokenRoles = jwtAuth.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .filter(auth -> auth.startsWith("ROLE_"))
                .map(auth -> auth.substring("ROLE_".length()))
                .map(CurrentUserResolver::tryParseRole)
                .filter(Objects::nonNull)
                .collect(Collectors.toUnmodifiableSet());

        return new JwtPrincipal(subject, email, emailVerified, fullName, tokenRoles);
    }

    private static String resolveDisplayName(Jwt jwt, String fallback) {
        String fullName = jwt.getClaimAsString("name");
        if (fullName != null && !fullName.isBlank()) {
            return fullName.trim();
        }
        String given = jwt.getClaimAsString("given_name");
        String family = jwt.getClaimAsString("family_name");
        if (given != null && !given.isBlank()) {
            return (family != null && !family.isBlank()) ? given.trim() + " " + family.trim() : given.trim();
        }
        return fallback;
    }

    private static String firstNonBlank(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value.trim();
            }
        }
        return "";
    }

    private static UserRole tryParseRole(String value) {
        return Arrays.stream(UserRole.values())
                .filter(role -> role.name().equalsIgnoreCase(value))
                .findFirst()
                .orElse(null);
    }
}
