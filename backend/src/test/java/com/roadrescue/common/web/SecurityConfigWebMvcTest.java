package com.roadrescue.common.web;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.roadrescue.config.CorsProperties;
import com.roadrescue.config.JwtProperties;
import com.roadrescue.config.KeycloakRealmRoleConverter;
import com.roadrescue.config.SecurityConfig;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(SystemPingController.class)
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
@EnableConfigurationProperties({CorsProperties.class, JwtProperties.class})
@TestPropertySource(
        properties = {
            "app.security.jwt.issuer-uri=http://localhost:8081/realms/roadrescue",
            "app.security.jwt.jwk-set-uri=http://localhost:8081/realms/roadrescue/protocol/openid-connect/certs",
            "app.security.jwt.expected-audience=roadrescue-api",
            "app.cors.allowed-origins=http://localhost:5173",
            "springdoc.swagger-ui.enabled=false"
        })
class SecurityConfigWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @Test
    void shouldRejectUnauthenticatedPing() throws Exception {
        mockMvc.perform(get("/api/v1/system/ping")).andExpect(status().isUnauthorized());
    }

    @Test
    void shouldRejectSwaggerWhenDisabled() throws Exception {
        mockMvc.perform(get("/swagger-ui/index.html")).andExpect(status().isUnauthorized());
    }

    @Test
    void shouldReturnPrincipalAndRolesWhenAuthenticatedWithJwt() throws Exception {
        mockMvc.perform(get("/api/v1/system/ping")
                        .with(jwt().jwt(jwt -> jwt.subject("customer-123")
                                        .claim("realm_access", Map.of("roles", List.of("customer"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ok"))
                .andExpect(jsonPath("$.subject").value("customer-123"))
                .andExpect(jsonPath("$.roles[0]").value("ROLE_CUSTOMER"));
    }
}
