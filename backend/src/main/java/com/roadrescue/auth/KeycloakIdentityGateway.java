package com.roadrescue.auth;

import java.util.Set;

public interface KeycloakIdentityGateway {

    Set<UserRole> getAssignedBusinessRoles(String subject);

    void assignExclusiveBusinessRole(String subject, UserRole targetRole);

    void sendVerificationEmail(String subject);

    void setUserEnabled(String subject, boolean enabled);

    void revokeUserSessions(String subject);
}
