package com.roadrescue.auth;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.roadrescue.common.exception.BadRequestException;
import com.roadrescue.common.exception.ConflictException;
import com.roadrescue.common.exception.IdentitySyncException;
import com.roadrescue.config.KeycloakAdminProperties;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.locks.ReentrantLock;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Component
public class KeycloakAdminClient implements KeycloakIdentityGateway {

    private static final long TOKEN_REFRESH_BUFFER_SECONDS = 30L;

    private final RestClient restClient;
    private final KeycloakAdminProperties properties;
    private final ReentrantLock tokenLock = new ReentrantLock();

    private volatile CachedToken cachedToken;

    @Autowired
    public KeycloakAdminClient(KeycloakAdminProperties properties) {
        this(RestClient.builder().build(), properties);
    }

    KeycloakAdminClient(RestClient restClient, KeycloakAdminProperties properties) {
        this.restClient = restClient;
        this.properties = properties;
    }

    @Override
    public Set<UserRole> getAssignedBusinessRoles(String subject) {
        List<RoleRepresentation> existingRoles = fetchUserRealmRoles(subject);
        return extractBusinessRoles(existingRoles);
    }

    @Override
    public void assignExclusiveBusinessRole(String subject, UserRole targetRole) {
        if (targetRole == null || !targetRole.isPublicOnboardingAllowed()) {
            throw new BadRequestException("Requested role cannot be assigned through onboarding.");
        }

        Set<UserRole> existingBusinessRoles = getAssignedBusinessRoles(subject);
        if (existingBusinessRoles.contains(UserRole.ADMIN)) {
            throw new ConflictException("ROLE_CONFLICT", "Administrator accounts cannot be modified via onboarding.");
        }
        Set<UserRole> conflicting = existingBusinessRoles.stream()
                .filter(role -> role != targetRole)
                .collect(Collectors.toSet());
        if (!conflicting.isEmpty()) {
            throw new ConflictException(
                    "ROLE_CONFLICT",
                    "Account already holds another RoadRescue role and cannot acquire multiple roles.");
        }
        if (existingBusinessRoles.contains(targetRole)) {
            return;
        }

        RoleRepresentation roleRepresentation = fetchRealmRole(targetRole.name());
        assignRealmRole(subject, roleRepresentation);
    }

    @Override
    public void sendVerificationEmail(String subject) {
        String token = obtainAccessToken();
        try {
            restClient
                    .put()
                    .uri(adminBaseUrl() + "/realms/{realm}/users/{id}/send-verify-email", properties.realm(), subject)
                    .headers(headers -> headers.setBearerAuth(token))
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientException ex) {
            throw new IdentitySyncException("Failed to trigger verification email in Keycloak.", ex);
        }
    }

    @Override
    public void setUserEnabled(String subject, boolean enabled) {
        String token = obtainAccessToken();
        try {
            restClient
                    .put()
                    .uri(adminBaseUrl() + "/realms/{realm}/users/{id}", properties.realm(), subject)
                    .headers(headers -> headers.setBearerAuth(token))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(java.util.Map.of("enabled", enabled))
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientException ex) {
            throw new IdentitySyncException(
                    "Unable to update Keycloak account enabled status right now. Retry synchronization.", ex);
        }
    }

    @Override
    public void revokeUserSessions(String subject) {
        String token = obtainAccessToken();
        try {
            restClient
                    .post()
                    .uri(adminBaseUrl() + "/realms/{realm}/users/{id}/logout", properties.realm(), subject)
                    .headers(headers -> headers.setBearerAuth(token))
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientException ex) {
            throw new IdentitySyncException(
                    "Unable to revoke active Keycloak sessions right now. Retry synchronization.", ex);
        }
    }

    private List<RoleRepresentation> fetchUserRealmRoles(String subject) {
        String token = obtainAccessToken();
        try {
            List<RoleRepresentation> roles = restClient
                    .get()
                    .uri(adminBaseUrl() + "/realms/{realm}/users/{id}/role-mappings/realm", properties.realm(), subject)
                    .headers(headers -> headers.setBearerAuth(token))
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
            return roles == null ? List.of() : roles;
        } catch (RestClientException ex) {
            throw new IdentitySyncException("Unable to inspect Keycloak role mappings right now.", ex);
        }
    }

    private RoleRepresentation fetchRealmRole(String roleName) {
        String token = obtainAccessToken();
        try {
            RoleRepresentation role = restClient
                    .get()
                    .uri(adminBaseUrl() + "/realms/{realm}/roles/{roleName}", properties.realm(), roleName)
                    .headers(headers -> headers.setBearerAuth(token))
                    .retrieve()
                    .body(RoleRepresentation.class);
            if (role == null || role.id() == null) {
                throw new IdentitySyncException("Keycloak role definition missing for " + roleName, null);
            }
            return role;
        } catch (RestClientException ex) {
            throw new IdentitySyncException("Unable to fetch Keycloak role definition for " + roleName, ex);
        }
    }

    private void assignRealmRole(String subject, RoleRepresentation roleRepresentation) {
        String token = obtainAccessToken();
        try {
            restClient
                    .post()
                    .uri(adminBaseUrl() + "/realms/{realm}/users/{id}/role-mappings/realm", properties.realm(), subject)
                    .headers(headers -> headers.setBearerAuth(token))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(List.of(roleRepresentation))
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientException ex) {
            throw new IdentitySyncException("Unable to assign Keycloak role right now. Safe to retry.", ex);
        }
    }

    private String adminBaseUrl() {
        return properties.baseUrl().replaceAll("/+$", "") + "/admin";
    }

    private String obtainAccessToken() {
        CachedToken current = this.cachedToken;
        Instant now = Instant.now();
        if (current != null && current.expiresAt().isAfter(now.plusSeconds(TOKEN_REFRESH_BUFFER_SECONDS))) {
            return current.token();
        }

        tokenLock.lock();
        try {
            current = this.cachedToken;
            now = Instant.now();
            if (current != null && current.expiresAt().isAfter(now.plusSeconds(TOKEN_REFRESH_BUFFER_SECONDS))) {
                return current.token();
            }

            MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
            form.add("grant_type", "client_credentials");
            form.add("client_id", properties.clientId());
            form.add("client_secret", properties.clientSecret());

            TokenResponse response = restClient
                    .post()
                    .uri(properties.tokenUri())
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .body(TokenResponse.class);

            if (response == null
                    || response.accessToken() == null
                    || response.accessToken().isBlank()) {
                throw new IdentitySyncException("Keycloak returned an empty service account token.", null);
            }
            long expiresIn = Math.max(response.expiresIn(), 60L);
            this.cachedToken =
                    new CachedToken(response.accessToken(), Instant.now().plusSeconds(expiresIn));
            return this.cachedToken.token();
        } catch (RestClientException ex) {
            throw new IdentitySyncException("Unable to authenticate backend service account with Keycloak.", ex);
        } finally {
            tokenLock.unlock();
        }
    }

    private static Set<UserRole> extractBusinessRoles(List<RoleRepresentation> roles) {
        return roles.stream()
                .map(RoleRepresentation::name)
                .filter(Objects::nonNull)
                .map(KeycloakAdminClient::tryParseRole)
                .filter(Objects::nonNull)
                .collect(Collectors.toUnmodifiableSet());
    }

    private static UserRole tryParseRole(String name) {
        return Arrays.stream(UserRole.values())
                .filter(role -> role.name().equalsIgnoreCase(name.trim()))
                .findFirst()
                .orElse(null);
    }

    private record CachedToken(String token, Instant expiresAt) {}

    private record RoleRepresentation(String id, String name) {}

    private record TokenResponse(
            @JsonProperty("access_token") String accessToken, @JsonProperty("expires_in") long expiresIn) {}
}
