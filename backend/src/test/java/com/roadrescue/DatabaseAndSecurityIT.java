package com.roadrescue;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nimbusds.jose.JOSEObjectType;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.roadrescue.config.AudienceValidator;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.Statement;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtValidationException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.DockerClientFactory;
import org.testcontainers.images.builder.ImageFromDockerfile;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers
class DatabaseAndSecurityIT {

    private static final String ISSUER = "http://localhost:8081/realms/roadrescue";
    private static final String AUDIENCE = "roadrescue-api";

    private static RSAKey rsaJwk;
    private static HttpServer jwksServer;
    private static String jwksUri;

    private static final String POSTGRES_IMAGE = "roadrescue-postgres:17.12-postgis3-pgvector0.8.7";

    @Container
    static final PostgreSQLContainer postgres = new PostgreSQLContainer(resolvePostgresImage())
            .withDatabaseName("postgres")
            .withUsername("postgres")
            .withPassword("it_superuser_pass");

    private static DockerImageName resolvePostgresImage() {
        boolean prebuiltExists = !DockerClientFactory.instance()
                .client()
                .listImagesCmd()
                .withImageNameFilter(POSTGRES_IMAGE)
                .exec()
                .isEmpty();
        String imageName = prebuiltExists
                ? POSTGRES_IMAGE
                : new ImageFromDockerfile("roadrescue-postgres-it", false)
                        .withDockerfile(Path.of("../infrastructure/postgres/Dockerfile"))
                        .get();
        return DockerImageName.parse(imageName).asCompatibleSubstituteFor("postgres");
    }

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtDecoder jwtDecoder;

    @BeforeAll
    static void startJwksAndInitializeLeastPrivilegeRoles() throws Exception {
        rsaJwk = new RSAKeyGenerator(2048).keyID("it-key-1").generate();
        byte[] jwksBytes = new JWKSet(rsaJwk.toPublicJWK()).toString().getBytes();

        jwksServer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        jwksServer.createContext("/certs", exchange -> {
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, jwksBytes.length);
            exchange.getResponseBody().write(jwksBytes);
            exchange.close();
        });
        jwksServer.start();
        jwksUri = "http://127.0.0.1:" + jwksServer.getAddress().getPort() + "/certs";

        try (Connection conn = DriverManager.getConnection(
                        postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
                Statement stmt = conn.createStatement()) {
            stmt.execute(
                    "CREATE ROLE roadrescue_migrator WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD 'it_migrator_pass'");
            stmt.execute(
                    "CREATE ROLE roadrescue_app WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD 'it_app_pass'");
            stmt.execute("CREATE DATABASE roadrescue OWNER roadrescue_migrator");
            stmt.execute("REVOKE ALL ON DATABASE roadrescue FROM PUBLIC");
        }

        String roadrescueJdbcUrl = postgres.getJdbcUrl().replace("/postgres", "/roadrescue");
        try (Connection conn =
                        DriverManager.getConnection(roadrescueJdbcUrl, postgres.getUsername(), postgres.getPassword());
                Statement stmt = conn.createStatement()) {
            stmt.execute("CREATE EXTENSION IF NOT EXISTS postgis");
            stmt.execute("CREATE EXTENSION IF NOT EXISTS vector");
            stmt.execute("CREATE EXTENSION IF NOT EXISTS pgcrypto");
            stmt.execute("REVOKE CREATE ON SCHEMA public FROM PUBLIC");
            stmt.execute("GRANT ALL ON SCHEMA public TO roadrescue_migrator");
            stmt.execute("GRANT CONNECT ON DATABASE roadrescue TO roadrescue_app");
            stmt.execute("GRANT USAGE ON SCHEMA public TO roadrescue_app");
            stmt.execute("GRANT SELECT ON TABLE public.spatial_ref_sys TO roadrescue_app");
            stmt.execute(
                    "ALTER DEFAULT PRIVILEGES FOR ROLE roadrescue_migrator IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO roadrescue_app");
            stmt.execute(
                    "ALTER DEFAULT PRIVILEGES FOR ROLE roadrescue_migrator IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO roadrescue_app");
        }
    }

    @AfterAll
    static void stopJwksServer() throws IOException {
        if (jwksServer != null) {
            jwksServer.stop(0);
        }
    }

    @DynamicPropertySource
    static void registerDynamicProperties(DynamicPropertyRegistry registry) {
        String roadrescueJdbcUrl = postgres.getJdbcUrl().replace("/postgres", "/roadrescue");
        registry.add("spring.datasource.url", () -> roadrescueJdbcUrl);
        registry.add("spring.datasource.username", () -> "roadrescue_app");
        registry.add("spring.datasource.password", () -> "it_app_pass");
        registry.add("spring.flyway.user", () -> "roadrescue_migrator");
        registry.add("spring.flyway.password", () -> "it_migrator_pass");
        registry.add("app.security.jwt.issuer-uri", () -> ISSUER);
        registry.add("app.security.jwt.jwk-set-uri", () -> jwksUri);
        registry.add("app.security.jwt.expected-audience", () -> AUDIENCE);
    }

    @Test
    void flywayMigratedAndPostgisAndPgvectorWorkUnderLeastPrivilegeRuntimeRole() {
        String currentUser = jdbcTemplate.queryForObject("SELECT current_user", String.class);
        assertThat(currentUser).isEqualTo("roadrescue_app");

        String phase = jdbcTemplate.queryForObject("SELECT phase FROM platform_baseline_info LIMIT 1", String.class);
        assertThat(phase).isEqualTo("phase-1-foundation");

        Double distanceMeters = jdbcTemplate.queryForObject(
                "SELECT ST_DistanceSphere(ST_MakePoint(79.8612, 6.9271), ST_MakePoint(79.8650, 6.9300))", Double.class);
        assertThat(distanceMeters).isPositive();

        String vectorDims =
                jdbcTemplate.queryForObject("SELECT vector_dims('[0.1,0.2,0.3]'::vector)::text", String.class);
        assertThat(vectorDims).isEqualTo("3");

        assertThatThrownBy(() -> jdbcTemplate.execute("CREATE TABLE forbidden_ddl (id INT)"))
                .isInstanceOf(DataAccessException.class);
    }

    @Test
    void actuatorHealthIsPublicAndApiRoutesValidateJwtIssuerAndAudience() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));

        mockMvc.perform(get("/api/v1/system/ping")).andExpect(status().isUnauthorized());

        String validToken = signToken(ISSUER, List.of(AUDIENCE), List.of("customer"));
        Jwt decoded = jwtDecoder.decode(validToken);
        assertThat(decoded.getSubject()).isEqualTo("user-it-1");
        assertThat(new AudienceValidator(AUDIENCE).validate(decoded).hasErrors())
                .isFalse();

        mockMvc.perform(get("/api/v1/system/ping").header("Authorization", "Bearer " + validToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.subject").value("user-it-1"))
                .andExpect(jsonPath("$.roles[0]").value("ROLE_CUSTOMER"));

        String wrongAudienceToken = signToken(ISSUER, List.of("wrong-client"), List.of("customer"));
        assertThatThrownBy(() -> jwtDecoder.decode(wrongAudienceToken)).isInstanceOf(JwtValidationException.class);

        String wrongIssuerToken =
                signToken("https://untrusted.example.com/realms/roadrescue", List.of(AUDIENCE), List.of("customer"));
        assertThatThrownBy(() -> jwtDecoder.decode(wrongIssuerToken)).isInstanceOf(JwtValidationException.class);
    }

    private static String signToken(String issuer, List<String> audiences, List<String> roles) throws Exception {
        Instant now = Instant.now();
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .subject("user-it-1")
                .issuer(issuer)
                .audience(audiences)
                .issueTime(Date.from(now))
                .expirationTime(Date.from(now.plusSeconds(300)))
                .claim("realm_access", Map.of("roles", roles))
                .build();

        SignedJWT signedJWT = new SignedJWT(
                new JWSHeader.Builder(JWSAlgorithm.RS256)
                        .type(JOSEObjectType.JWT)
                        .keyID(rsaJwk.getKeyID())
                        .build(),
                claims);
        signedJWT.sign(new RSASSASigner(rsaJwk.toPrivateKey()));
        return signedJWT.serialize();
    }
}
