package com.roadrescue.config;

import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "app.keycloak.admin")
public record KeycloakAdminProperties(
        @NotBlank String baseUrl,
        @NotBlank String realm,
        @NotBlank String tokenUri,
        @NotBlank String clientId,
        @NotBlank String clientSecret) {}
