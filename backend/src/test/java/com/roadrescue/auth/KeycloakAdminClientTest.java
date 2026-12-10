package com.roadrescue.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.roadrescue.common.exception.BadRequestException;
import com.roadrescue.common.exception.ConflictException;
import com.roadrescue.common.exception.IdentitySyncException;
import com.roadrescue.config.KeycloakAdminProperties;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class KeycloakAdminClientTest {

    private HttpServer server;
    private String baseUrl;
    private KeycloakAdminClient client;

    private final AtomicInteger rolePostCount = new AtomicInteger(0);
    private final AtomicInteger verifyEmailPutCount = new AtomicInteger(0);
    private final AtomicBoolean returnConflictRole = new AtomicBoolean(false);
    private final AtomicBoolean returnAlreadyAssigned = new AtomicBoolean(false);
    private final AtomicBoolean failRoleAssign = new AtomicBoolean(false);

    @BeforeEach
    void setUp() throws IOException {
        rolePostCount.set(0);
        verifyEmailPutCount.set(0);
        returnConflictRole.set(false);
        returnAlreadyAssigned.set(false);
        failRoleAssign.set(false);

        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/realms/roadrescue/protocol/openid-connect/token", exchange -> {
            byte[] body = "{\"access_token\":\"kc-sa-token\",\"expires_in\":300}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.createContext("/admin/realms/roadrescue/users/sub-1/role-mappings/realm", exchange -> {
            if ("GET".equalsIgnoreCase(exchange.getRequestMethod())) {
                String json = "[]";
                if (returnConflictRole.get()) {
                    json = "[{\"id\":\"r-cust\",\"name\":\"CUSTOMER\"}]";
                } else if (returnAlreadyAssigned.get()) {
                    json = "[{\"id\":\"r-mech\",\"name\":\"MECHANIC\"}]";
                }
                byte[] body = json.getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, body.length);
                exchange.getResponseBody().write(body);
                exchange.close();
                return;
            }
            if ("POST".equalsIgnoreCase(exchange.getRequestMethod())) {
                rolePostCount.incrementAndGet();
                if (failRoleAssign.get()) {
                    exchange.sendResponseHeaders(500, -1);
                } else {
                    exchange.sendResponseHeaders(204, -1);
                }
                exchange.close();
            }
        });
        server.createContext("/admin/realms/roadrescue/roles/MECHANIC", exchange -> {
            byte[] body = "{\"id\":\"r-mech\",\"name\":\"MECHANIC\"}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.createContext("/admin/realms/roadrescue/users/sub-1/send-verify-email", exchange -> {
            verifyEmailPutCount.incrementAndGet();
            exchange.sendResponseHeaders(204, -1);
            exchange.close();
        });
        server.start();
        baseUrl = "http://127.0.0.1:" + server.getAddress().getPort();
        KeycloakAdminProperties props = new KeycloakAdminProperties(
                baseUrl,
                "roadrescue",
                baseUrl + "/realms/roadrescue/protocol/openid-connect/token",
                "roadrescue-backend-admin",
                "test-secret");
        client = new KeycloakAdminClient(props);
    }

    @AfterEach
    void tearDown() {
        if (server != null) {
            server.stop(0);
        }
    }

    @Test
    void rejectsAdminRoleAssignmentUnconditionally() {
        assertThatThrownBy(() -> client.assignExclusiveBusinessRole("sub-1", UserRole.ADMIN))
                .isInstanceOf(BadRequestException.class);
        assertThat(rolePostCount.get()).isZero();
    }

    @Test
    void assignsExclusiveBusinessRoleAndIsIdempotentOnRetry() {
        client.assignExclusiveBusinessRole("sub-1", UserRole.MECHANIC);
        assertThat(rolePostCount.get()).isEqualTo(1);

        returnAlreadyAssigned.set(true);
        client.assignExclusiveBusinessRole("sub-1", UserRole.MECHANIC);
        assertThat(rolePostCount.get()).isEqualTo(1);
    }

    @Test
    void rejectsConflictingExistingBusinessRole() {
        returnConflictRole.set(true);
        assertThatThrownBy(() -> client.assignExclusiveBusinessRole("sub-1", UserRole.MECHANIC))
                .isInstanceOf(ConflictException.class);
        assertThat(rolePostCount.get()).isZero();
    }

    @Test
    void wrapsKeycloakFailuresAsRetryableIdentitySyncExceptionAndSendsVerifyEmail() {
        failRoleAssign.set(true);
        assertThatThrownBy(() -> client.assignExclusiveBusinessRole("sub-1", UserRole.MECHANIC))
                .isInstanceOf(IdentitySyncException.class);

        client.sendVerificationEmail("sub-1");
        assertThat(verifyEmailPutCount.get()).isEqualTo(1);
    }
}
