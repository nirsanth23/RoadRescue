package com.roadrescue.auth;

import java.util.Set;

public record JwtPrincipal(
        String subject, String email, boolean emailVerified, String fullName, Set<UserRole> tokenRoles) {}
