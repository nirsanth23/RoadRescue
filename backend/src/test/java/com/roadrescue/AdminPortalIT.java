package com.roadrescue;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
import com.roadrescue.admin.audit.AdminAuditLogRepository;
import com.roadrescue.admin.catalog.FuelDeliveryPricingRuleRepository;
import com.roadrescue.admin.catalog.MechanicStandardPricingRepository;
import com.roadrescue.admin.catalog.PlatformCommissionRuleRepository;
import com.roadrescue.admin.catalog.SparePartCatalogRepository;
import com.roadrescue.admin.catalog.TowingPricingRuleRepository;
import com.roadrescue.admin.catalog.VehicleBrandRepository;
import com.roadrescue.admin.catalog.VehicleModelRepository;
import com.roadrescue.admin.knowledge.KnowledgeEnums;
import com.roadrescue.admin.knowledge.RepairKnowledgeArticleRepository;
import com.roadrescue.admin.provider.ProviderVerificationCheckCode;
import com.roadrescue.admin.provider.ProviderVerificationItemRepository;
import com.roadrescue.admin.provider.ProviderVerificationService;
import com.roadrescue.auth.AccountStatus;
import com.roadrescue.auth.CustomerProfileRepository;
import com.roadrescue.auth.KeycloakIdentityGateway;
import com.roadrescue.auth.OnboardingStatus;
import com.roadrescue.auth.PreferredLanguage;
import com.roadrescue.auth.UserAccountEntity;
import com.roadrescue.auth.UserAccountRepository;
import com.roadrescue.auth.UserRole;
import com.roadrescue.auth.VehicleCategory;
import com.roadrescue.common.exception.IdentitySyncException;
import com.roadrescue.onboarding.CustomerOnboardingRequest;
import com.roadrescue.onboarding.FuelSupplierOnboardingRequest;
import com.roadrescue.onboarding.MechanicOnboardingRequest;
import com.roadrescue.onboarding.OnboardingController;
import com.roadrescue.onboarding.ProviderCommonDetails;
import com.roadrescue.onboarding.TowingOnboardingRequest;
import com.roadrescue.provider.FuelType;
import com.roadrescue.provider.OperatingMode;
import com.roadrescue.provider.ServiceProviderRepository;
import com.roadrescue.provider.TowTruckType;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.DockerClientFactory;
import org.testcontainers.images.builder.ImageFromDockerfile;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers
class AdminPortalIT {

    private static final String ISSUER = "http://localhost:8081/realms/roadrescue";
    private static final String AUDIENCE = "roadrescue-api";
    private static final String POSTGRES_IMAGE = "roadrescue-postgres:17.12-postgis3-pgvector0.8.7";

    private static RSAKey rsaJwk;
    private static HttpServer jwksServer;
    private static String jwksUri;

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
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserAccountRepository userAccountRepository;

    @Autowired
    private ServiceProviderRepository serviceProviderRepository;

    @Autowired
    private CustomerProfileRepository customerProfileRepository;

    @Autowired
    private ProviderVerificationItemRepository verificationItemRepository;

    @Autowired
    private VehicleBrandRepository brandRepository;

    @Autowired
    private VehicleModelRepository modelRepository;

    @Autowired
    private MechanicStandardPricingRepository mechanicPricingRepository;

    @Autowired
    private TowingPricingRuleRepository towingPricingRepository;

    @Autowired
    private FuelDeliveryPricingRuleRepository fuelPricingRepository;

    @Autowired
    private PlatformCommissionRuleRepository commissionRuleRepository;

    @Autowired
    private SparePartCatalogRepository sparePartRepository;

    @Autowired
    private RepairKnowledgeArticleRepository knowledgeRepository;

    @Autowired
    private AdminAuditLogRepository auditLogRepository;

    @MockitoBean
    private KeycloakIdentityGateway keycloakIdentityGateway;

    @BeforeAll
    static void startInfrastructure() throws Exception {
        rsaJwk = new RSAKeyGenerator(2048).keyID("admin-it-key-1").generate();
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

    @BeforeEach
    void resetDatabaseAndMocks() {
        verificationItemRepository.deleteAll();
        serviceProviderRepository.deleteAll();
        customerProfileRepository.deleteAll();
        userAccountRepository.deleteAll();
        sparePartRepository.deleteAll();
        modelRepository.deleteAll();
        brandRepository.deleteAll();
        mechanicPricingRepository.deleteAll();
        towingPricingRepository.deleteAll();
        fuelPricingRepository.deleteAll();
        commissionRuleRepository.deleteAll();
        knowledgeRepository.deleteAll();

        reset(keycloakIdentityGateway);
        doNothing().when(keycloakIdentityGateway).assignExclusiveBusinessRole(any(), any());
        doNothing().when(keycloakIdentityGateway).setUserEnabled(any(), any(Boolean.class));
        doNothing().when(keycloakIdentityGateway).revokeUserSessions(any());
    }

    @Test
    void flywayUpgradeFromV3PreservesExistingAccountsAndNullableFuelFields() throws Exception {
        try (Connection conn = DriverManager.getConnection(
                        postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
                Statement stmt = conn.createStatement()) {
            stmt.execute("CREATE DATABASE roadrescue_v3_upgrade OWNER roadrescue_migrator");
        }
        String upgradeUrl = postgres.getJdbcUrl().replace("/postgres", "/roadrescue_v3_upgrade");
        try (Connection conn = DriverManager.getConnection(upgradeUrl, postgres.getUsername(), postgres.getPassword());
                Statement stmt = conn.createStatement()) {
            stmt.execute("CREATE EXTENSION IF NOT EXISTS postgis");
            stmt.execute("CREATE EXTENSION IF NOT EXISTS vector");
            stmt.execute("CREATE EXTENSION IF NOT EXISTS pgcrypto");
            stmt.execute("GRANT ALL ON SCHEMA public TO roadrescue_migrator");
            stmt.execute("GRANT CONNECT ON DATABASE roadrescue_v3_upgrade TO roadrescue_app");
            stmt.execute("GRANT USAGE ON SCHEMA public TO roadrescue_app");
            stmt.execute(
                    "ALTER DEFAULT PRIVILEGES FOR ROLE roadrescue_migrator IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO roadrescue_app");
            stmt.execute(
                    "ALTER DEFAULT PRIVILEGES FOR ROLE roadrescue_migrator IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO roadrescue_app");
        }

        Flyway.configure()
                .dataSource(upgradeUrl, "roadrescue_migrator", "it_migrator_pass")
                .locations("classpath:db/migration")
                .target("3")
                .load()
                .migrate();

        UUID customerId = UUID.randomUUID();
        UUID supplierUserId = UUID.randomUUID();
        UUID providerId = UUID.randomUUID();
        try (Connection conn = DriverManager.getConnection(upgradeUrl, "roadrescue_migrator", "it_migrator_pass");
                Statement stmt = conn.createStatement()) {
            stmt.execute(
                    "INSERT INTO user_accounts (id, keycloak_subject, email, email_verified, full_name, phone_number, preferred_language, primary_role, onboarding_status) "
                            + "VALUES ('" + customerId
                            + "', 'v3-cust', 'v3cust@roadrescue.local', true, 'Existing Customer', '+94771112233', 'EN', 'CUSTOMER', 'COMPLETED')");
            stmt.execute(
                    "INSERT INTO customer_profiles (user_account_id, city, emergency_contact_name, emergency_contact_phone) "
                            + "VALUES ('" + customerId + "', 'Kandy', 'Nimal', '+94772223344')");
            stmt.execute(
                    "INSERT INTO user_accounts (id, keycloak_subject, email, email_verified, full_name, phone_number, preferred_language, primary_role, onboarding_status) "
                            + "VALUES ('" + supplierUserId
                            + "', 'v3-fuel', 'v3fuel@roadrescue.local', true, 'Existing Fuel Courier', '+94775556677', 'SI', 'FUEL_SUPPLIER', 'COMPLETED')");
            stmt.execute(
                    "INSERT INTO service_providers (id, user_account_id, provider_type, operating_mode, display_name, national_id_number, service_city, service_district, service_radius_km, approval_status) "
                            + "VALUES ('" + providerId + "', '" + supplierUserId
                            + "', 'FUEL_SUPPLIER', NULL, 'Kandy Courier', '199123456789', 'Kandy', 'Kandy', 15, 'PENDING_APPROVAL')");
            stmt.execute(
                    "INSERT INTO fuel_supplier_profiles (provider_id, fuel_station_affiliation, delivery_vehicle_registration, fuel_transport_permit_number, drivers_licence_number, max_container_litres) "
                            + "VALUES ('" + providerId + "', NULL, 'WP-CAA-1234', 'FP-2026', 'DL-9988', NULL)");
        }

        Flyway.configure()
                .dataSource(upgradeUrl, "roadrescue_migrator", "it_migrator_pass")
                .locations("classpath:db/migration")
                .load()
                .migrate();

        try (Connection conn = DriverManager.getConnection(upgradeUrl, "roadrescue_app", "it_app_pass");
                Statement stmt = conn.createStatement();
                ResultSet rs = stmt.executeQuery(
                        "SELECT u.account_status, u.keycloak_sync_status, u.onboarding_status, sp.operating_mode, fs.max_container_litres "
                                + "FROM user_accounts u JOIN service_providers sp ON sp.user_account_id = u.id "
                                + "JOIN fuel_supplier_profiles fs ON fs.provider_id = sp.id WHERE u.keycloak_subject = 'v3-fuel'")) {
            assertThat(rs.next()).isTrue();
            assertThat(rs.getString("account_status")).isEqualTo("ACTIVE");
            assertThat(rs.getString("keycloak_sync_status")).isEqualTo("SYNCED");
            assertThat(rs.getString("onboarding_status")).isEqualTo("COMPLETED");
            assertThat(rs.getString("operating_mode")).isNull();
            assertThat(rs.getObject("max_container_litres")).isNull();
        }
    }

    @Test
    void enforcesAdminAuthorizationAndRejectsNonAdminRolesAndSuspendedAdmin() throws Exception {
        String customerToken = signToken("cust-auth-1", "cust@roadrescue.local", true, List.of("CUSTOMER"));
        mockMvc.perform(get("/api/v1/admin/dashboard/stats").header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());

        String unverifiedAdminToken =
                signToken("admin-unverified", "admin-unverified@roadrescue.local", false, List.of("ADMIN"));
        mockMvc.perform(get("/api/v1/admin/dashboard/stats").header("Authorization", "Bearer " + unverifiedAdminToken))
                .andExpect(status().isForbidden());

        String suspendedAdminSub = "admin-suspended";
        seedAdminUser(suspendedAdminSub, "suspended-admin@roadrescue.local", AccountStatus.SUSPENDED);
        String suspendedAdminToken =
                signToken(suspendedAdminSub, "suspended-admin@roadrescue.local", true, List.of("ADMIN"));
        mockMvc.perform(get("/api/v1/admin/dashboard/stats").header("Authorization", "Bearer " + suspendedAdminToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCOUNT_SUSPENDED"));
    }

    @Test
    void verifiesProviderChecklistsApprovesRevokesAndEnforcesAccountSuspensionHierarchy() throws Exception {
        String adminToken = seedAndAuthorizeAdmin("admin-main", "admin@roadrescue.local");

        // Onboard an individual mobile mechanic, towing provider, and individual fuel supplier (null operatingMode)
        String mechToken = signToken("mech-sub-1", "mech1@roadrescue.local", true, List.of("MECHANIC"));
        onboardMechanic(mechToken, true);
        String mechProviderId = firstProviderId(adminToken, "MECHANIC");

        String towToken = signToken("tow-sub-1", "tow1@roadrescue.local", true, List.of("TOWING_PROVIDER"));
        onboardTowing(towToken);
        String towProviderId = firstProviderId(adminToken, "TOWING_PROVIDER");

        String fuelToken = signToken("fuel-sub-1", "fuel1@roadrescue.local", true, List.of("FUEL_SUPPLIER"));
        onboardFuelSupplier(fuelToken);
        String fuelProviderId = firstProviderId(adminToken, "FUEL_SUPPLIER");

        // Approve before mandatory checklist passes must fail
        JsonNode fuelDetail = readJson(mockMvc.perform(get("/api/v1/admin/providers/" + fuelProviderId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.operatingMode").isEmpty())
                .andExpect(jsonPath("$.fuelDetails.fuelStationAffiliation").isEmpty())
                .andReturn()
                .getResponse()
                .getContentAsString());

        mockMvc.perform(post("/api/v1/admin/providers/" + fuelProviderId + "/approve")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("version", fuelDetail.get("version").asLong()))))
                .andExpect(status().isBadRequest());

        // Complete all applicable mandatory checks on Fuel Supplier, Mechanic, and Towing Provider -> Approve
        approveWithFullChecklist(adminToken, fuelProviderId);
        approveWithFullChecklist(adminToken, mechProviderId);
        approveWithFullChecklist(adminToken, towProviderId);

        // Approved Fuel Supplier can now access /api/v1/portals/fuel/overview
        mockMvc.perform(get("/api/v1/portals/fuel/overview").header("Authorization", "Bearer " + fuelToken))
                .andExpect(status().isOk());

        // Revoking FUEL_SAFE_CONTAINER_COMPLIANCE immediately blocks Fuel Supplier operations
        JsonNode approvedFuel = readJson(mockMvc.perform(get("/api/v1/admin/providers/" + fuelProviderId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString());
        mockMvc.perform(put("/api/v1/admin/providers/" + fuelProviderId + "/verification")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new MapChecklistRequest(
                                List.of(new ProviderVerificationService.ChecklistItemUpdate(
                                        ProviderVerificationCheckCode.FUEL_SAFE_CONTAINER_COMPLIANCE,
                                        false,
                                        "Container seal damaged")),
                                "Revoked container check",
                                approvedFuel.get("version").asLong()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.canOperate").value(false));

        mockMvc.perform(get("/api/v1/portals/fuel/overview").header("Authorization", "Bearer " + fuelToken))
                .andExpect(status().isForbidden());

        // Provider approval/reactivation cannot override independently suspended user account
        JsonNode mechDetail = readJson(mockMvc.perform(get("/api/v1/admin/providers/" + mechProviderId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString());

        mockMvc.perform(post("/api/v1/admin/providers/" + mechProviderId + "/suspend")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "reason",
                                "Temporary audit hold",
                                "version",
                                mechDetail.get("version").asLong()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.approvalStatus").value("SUSPENDED"));

        mockMvc.perform(patch("/api/v1/admin/providers/" + mechProviderId + "/account-status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "accountStatus", "SUSPENDED",
                                "reason", "Policy violation",
                                "version", mechDetail.get("accountVersion").asLong()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accountStatus").value("SUSPENDED"));

        verify(keycloakIdentityGateway).setUserEnabled("mech-sub-1", false);
        verify(keycloakIdentityGateway).revokeUserSessions("mech-sub-1");

        JsonNode afterAcctSuspend = readJson(mockMvc.perform(get("/api/v1/admin/providers/" + mechProviderId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString());

        mockMvc.perform(post("/api/v1/admin/providers/" + mechProviderId + "/reactivate")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "version", afterAcctSuspend.get("version").asLong()))))
                .andExpect(status().isConflict());
    }

    @Test
    void handlesCustomerSuspensionKeycloakSyncFailureAndRecovery() throws Exception {
        String adminToken = seedAndAuthorizeAdmin("admin-sync", "admin-sync@roadrescue.local");
        String custToken = signToken("cust-sync-1", "custsync@roadrescue.local", true, List.of("CUSTOMER"));
        onboardCustomer(custToken);

        JsonNode customersPage =
                readJson(mockMvc.perform(get("/api/v1/admin/customers").header("Authorization", "Bearer " + adminToken))
                        .andExpect(status().isOk())
                        .andReturn()
                        .getResponse()
                        .getContentAsString());
        JsonNode custNode = customersPage.get("content").get(0);
        String custUserId = custNode.get("userId").asText();
        long version = custNode.get("version").asLong();

        // Stale optimistic version returns 409
        mockMvc.perform(patch("/api/v1/admin/customers/" + custUserId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "accountStatus", "SUSPENDED",
                                "reason", "Stale test",
                                "version", version + 99))))
                .andExpect(status().isConflict());

        // Simulate Keycloak outage during suspension -> DB persists SUSPENDED + SUSPEND_SYNC_PENDING + partial audit
        doThrow(new IdentitySyncException("Keycloak temporarily unreachable", new RuntimeException("503")))
                .when(keycloakIdentityGateway)
                .setUserEnabled("cust-sync-1", false);

        mockMvc.perform(patch("/api/v1/admin/customers/" + custUserId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "accountStatus", "SUSPENDED",
                                "reason", "Fraud investigation",
                                "version", version))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accountStatus").value("SUSPENDED"))
                .andExpect(jsonPath("$.keycloakSyncStatus").value("SUSPEND_SYNC_PENDING"));

        // Suspended customer immediately blocked by backend even before Keycloak sync finishes
        mockMvc.perform(get("/api/v1/portals/customer/overview").header("Authorization", "Bearer " + custToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCOUNT_SUSPENDED"));

        // Retry Keycloak sync recovers cleanly to SYNCED
        reset(keycloakIdentityGateway);
        doNothing().when(keycloakIdentityGateway).setUserEnabled("cust-sync-1", false);
        doNothing().when(keycloakIdentityGateway).revokeUserSessions("cust-sync-1");

        mockMvc.perform(post("/api/v1/admin/accounts/" + custUserId + "/sync-keycloak")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.keycloakSyncStatus").value("SYNCED"));
        verify(keycloakIdentityGateway).revokeUserSessions("cust-sync-1");
    }

    @Test
    void managesCatalogVersionedPricingPoliciesKnowledgeAndAppendOnlyAuditImmutability() throws Exception {
        String adminToken = seedAndAuthorizeAdmin("admin-cat", "admin-cat@roadrescue.local");

        // 1. Vehicle brand & model
        JsonNode brand = readJson(mockMvc.perform(post("/api/v1/admin/vehicles/brands")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Toyota", "countryOfOrigin", "Japan"))))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString());

        mockMvc.perform(post("/api/v1/admin/vehicles/models")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "brandId",
                                brand.get("id").asText(),
                                "name",
                                "Corolla Axio",
                                "vehicleCategory",
                                "CAR",
                                "yearFrom",
                                2012,
                                "yearTo",
                                2020))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.brandName").value("Toyota"));

        // 2. Service-specific versioned mechanic pricing + optimistic conflict check
        JsonNode mechV1 = readJson(mockMvc.perform(post("/api/v1/admin/pricing/mechanics")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "serviceCode", "JUMP_START",
                                "title", "12V Battery Jump Start",
                                "vehicleCategory", "CAR",
                                "fixedPrice", 2500.00,
                                "currency", "LKR"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.versionNumber").value(1))
                .andReturn()
                .getResponse()
                .getContentAsString());
        String mechGroupId = mechV1.get("ruleGroupId").asText();

        mockMvc.perform(put("/api/v1/admin/pricing/mechanics/" + mechGroupId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title",
                                "12V Battery Jump Start Updated",
                                "fixedPrice",
                                2900.00,
                                "currency",
                                "LKR",
                                "expectedVersionNumber",
                                1))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.versionNumber").value(2))
                .andExpect(jsonPath("$.current").value(true));

        mockMvc.perform(get("/api/v1/admin/pricing/mechanics/" + mechGroupId + "/history")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].versionNumber").value(2))
                .andExpect(jsonPath("$[1].current").value(false));

        // 3. Towing, Fuel delivery fee, and Configurable Platform Commission
        mockMvc.perform(post("/api/v1/admin/pricing/towing")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "vehicleCategory", "CAR",
                                "title", "Standard Car Flatbed Tow",
                                "baseCharge", 4500.00,
                                "includedBaseKm", 5.00,
                                "perKmRate", 280.00,
                                "minimumCharge", 4500.00,
                                "currency", "LKR"))))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/admin/pricing/fuel")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Standard Emergency Fuel Dispatch Fee",
                                "standardDeliveryFee", 950.00,
                                "currency", "LKR",
                                "notes", "Fuel pump cost billed separately on actual pump receipt."))))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/admin/commissions")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "serviceType", "FUEL_DELIVERY",
                                "commissionPercentage", 12.50,
                                "basisDescription", "Applied to delivery fee only (excludes actual pump fuel cost)"))))
                .andExpect(status().isOk());

        // 4. Platform policy: initial '2' litres, invalid '0' rejected, valid update persists
        mockMvc.perform(get("/api/v1/admin/policies").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].policyKey").value("FUEL_MAX_EMERGENCY_DELIVERY_LITRES"))
                .andExpect(jsonPath("$[0].policyValue").value("2"));

        mockMvc.perform(put("/api/v1/admin/policies/FUEL_MAX_EMERGENCY_DELIVERY_LITRES")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("policyValue", "0", "version", 0))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/v1/admin/policies/FUEL_MAX_EMERGENCY_DELIVERY_LITRES")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("policyValue", "5", "version", 0))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.policyValue").value("5"));

        // 5. Indicative Spare parts catalog
        mockMvc.perform(post("/api/v1/admin/spare-parts")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "partCode", "BAT_12V_45AH",
                                "partName", "12V 45Ah Maintenance-Free Battery",
                                "category", "BATTERY",
                                "vehicleCategory", "CAR",
                                "brandId", brand.get("id").asText(),
                                "unit", "PIECE",
                                "minIndicativePrice", 24000.00,
                                "maxIndicativePrice", 32000.00,
                                "currency", "LKR",
                                "partGrade", "BOTH"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.indicativeReferenceOnly").value(true));

        // 6. Knowledge Base article -> publish -> edit transitions embeddingStatus to STALE
        JsonNode article = readJson(mockMvc.perform(post("/api/v1/admin/knowledge-articles")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AdminKnowledgePayload(
                                "Engine cranks slowly on cold morning",
                                VehicleCategory.CAR,
                                KnowledgeEnums.SymptomCategory.BATTERY_ELECTRICAL,
                                PreferredLanguage.EN,
                                KnowledgeEnums.SeverityLevel.MODERATE_INSPECT,
                                "Steps before requesting a battery jump start",
                                "- Slow starter cranking",
                                "- Check terminal tightness visually",
                                "- Do not reverse jumper polarity",
                                KnowledgeEnums.RecommendedServiceType.ROADSIDE_REPAIR,
                                "RoadRescue Safety Handbook",
                                KnowledgeEnums.PublishStatus.PUBLISHED))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.embeddingStatus").value("PENDING_EMBEDDING"))
                .andReturn()
                .getResponse()
                .getContentAsString());

        mockMvc.perform(put("/api/v1/admin/knowledge-articles/"
                                + article.get("id").asText())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateKnowledgePayload(
                                "Engine cranks slowly or clicks on cold morning",
                                VehicleCategory.CAR,
                                KnowledgeEnums.SymptomCategory.BATTERY_ELECTRICAL,
                                PreferredLanguage.EN,
                                KnowledgeEnums.SeverityLevel.MODERATE_INSPECT,
                                "Updated safety steps before requesting a battery jump start",
                                "- Slow starter cranking or rapid clicking",
                                "- Check terminal tightness visually",
                                "- Do not reverse jumper polarity",
                                KnowledgeEnums.RecommendedServiceType.ROADSIDE_REPAIR,
                                "RoadRescue Safety Handbook",
                                article.get("version").asLong()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.embeddingStatus").value("STALE"));

        // 7. Honest dashboard stats + real audit log query + DB-level append-only audit check
        mockMvc.perform(get("/api/v1/admin/dashboard/stats").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.catalog.activeBrands").value(1))
                .andExpect(jsonPath("$.catalog.activePricingRules").value(3))
                .andExpect(jsonPath("$.catalog.activeCommissionRules").value(1))
                .andExpect(jsonPath("$.catalog.publishedKnowledgeArticles").value(1))
                .andExpect(jsonPath("$.futureModules[0].status").value("NOT_YET_ACTIVE"));

        assertThat(auditLogRepository.count()).isGreaterThan(5);
        String roadrescueJdbcUrl = postgres.getJdbcUrl().replace("/postgres", "/roadrescue");
        try (Connection conn = DriverManager.getConnection(roadrescueJdbcUrl, "roadrescue_app", "it_app_pass");
                Statement stmt = conn.createStatement()) {
            assertThatThrownBy(() -> stmt.executeUpdate("UPDATE admin_audit_logs SET summary = 'tampered'"))
                    .isInstanceOf(SQLException.class);
            assertThatThrownBy(() -> stmt.executeUpdate("DELETE FROM admin_audit_logs"))
                    .isInstanceOf(SQLException.class);
        }
    }

    private String seedAndAuthorizeAdmin(String subject, String email) throws Exception {
        seedAdminUser(subject, email, AccountStatus.ACTIVE);
        return signToken(subject, email, true, List.of("ADMIN"));
    }

    private void seedAdminUser(String subject, String email, AccountStatus status) {
        UserAccountEntity admin = new UserAccountEntity();
        admin.setKeycloakSubject(subject);
        admin.setEmail(email);
        admin.setEmailVerified(true);
        admin.setFullName("Platform Admin");
        admin.setPreferredLanguage(PreferredLanguage.EN);
        admin.setPrimaryRole(UserRole.ADMIN);
        admin.setOnboardingStatus(OnboardingStatus.COMPLETED);
        admin.setAccountStatus(status);
        userAccountRepository.saveAndFlush(admin);
    }

    private void onboardCustomer(String token) throws Exception {
        String intent = issueIntentToken(UserRole.CUSTOMER);
        CustomerOnboardingRequest req = new CustomerOnboardingRequest(
                "Saman Perera", "+94771234567", PreferredLanguage.EN, "Colombo", "Nimali", "+94777654321");
        mockMvc.perform(post("/api/v1/onboarding/customer")
                        .header("Authorization", "Bearer " + token)
                        .header(OnboardingController.REGISTRATION_INTENT_HEADER, intent)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk());
    }

    private void onboardMechanic(String token, boolean mobile) throws Exception {
        String intent = issueIntentToken(UserRole.MECHANIC);
        MechanicOnboardingRequest req = new MechanicOnboardingRequest(
                new ProviderCommonDetails(
                        "Kamal Silva",
                        "+94772223344",
                        PreferredLanguage.EN,
                        OperatingMode.INDIVIDUAL,
                        "Kamal Mobile Auto",
                        null,
                        null,
                        "199012345678",
                        "Colombo",
                        "Colombo",
                        15,
                        Set.of(VehicleCategory.CAR, VehicleCategory.MOTORCYCLE)),
                mobile,
                mobile ? null : "12 Galle Rd",
                Set.of("ENGINE", "BATTERY"),
                "NVQ-123",
                mobile ? "DL-MECH-1" : null,
                6);
        mockMvc.perform(post("/api/v1/onboarding/mechanic")
                        .header("Authorization", "Bearer " + token)
                        .header(OnboardingController.REGISTRATION_INTENT_HEADER, intent)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk());
    }

    private void onboardTowing(String token) throws Exception {
        String intent = issueIntentToken(UserRole.TOWING_PROVIDER);
        TowingOnboardingRequest req = new TowingOnboardingRequest(
                new ProviderCommonDetails(
                        "Ruwan Fernando",
                        "+94773334455",
                        PreferredLanguage.EN,
                        OperatingMode.INDIVIDUAL,
                        "Ruwan Recovery",
                        null,
                        null,
                        "198812345678",
                        "Gampaha",
                        "Gampaha",
                        25,
                        Set.of(VehicleCategory.CAR)),
                "WP-TR-8899",
                TowTruckType.FLATBED,
                "CDL-7788",
                "CRP-4455",
                new BigDecimal("3.5"));
        mockMvc.perform(post("/api/v1/onboarding/towing")
                        .header("Authorization", "Bearer " + token)
                        .header(OnboardingController.REGISTRATION_INTENT_HEADER, intent)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk());
    }

    private void onboardFuelSupplier(String token) throws Exception {
        String intent = issueIntentToken(UserRole.FUEL_SUPPLIER);
        FuelSupplierOnboardingRequest req = new FuelSupplierOnboardingRequest(
                new ProviderCommonDetails(
                        "Nishantha Jayasinghe",
                        "+94774445566",
                        PreferredLanguage.EN,
                        null,
                        "Nishantha Fuel Dispatch",
                        null,
                        null,
                        "199212345678",
                        "Kandy",
                        "Kandy",
                        12,
                        Set.of(VehicleCategory.CAR, VehicleCategory.THREE_WHEELER)),
                null,
                "CP-BK-1122",
                "FTP-2026-01",
                "DL-FUEL-55",
                Set.of(FuelType.PETROL_92, FuelType.AUTO_DIESEL));
        mockMvc.perform(post("/api/v1/onboarding/fuel")
                        .header("Authorization", "Bearer " + token)
                        .header(OnboardingController.REGISTRATION_INTENT_HEADER, intent)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk());
    }

    private String firstProviderId(String adminToken, String type) throws Exception {
        JsonNode page = readJson(mockMvc.perform(
                        get("/api/v1/admin/providers?type=" + type).header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString());
        return page.get("content").get(0).get("providerId").asText();
    }

    private void approveWithFullChecklist(String adminToken, String providerId) throws Exception {
        JsonNode detail = readJson(mockMvc.perform(
                        get("/api/v1/admin/providers/" + providerId).header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString());

        List<ProviderVerificationService.ChecklistItemUpdate> updates = new java.util.ArrayList<>();
        for (JsonNode item : detail.get("checklist")) {
            if (item.get("applicable").asBoolean()) {
                updates.add(new ProviderVerificationService.ChecklistItemUpdate(
                        ProviderVerificationCheckCode.valueOf(
                                item.get("checkCode").asText()),
                        true,
                        "Verified in admin review"));
            }
        }
        JsonNode checked = readJson(mockMvc.perform(put("/api/v1/admin/providers/" + providerId + "/verification")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new MapChecklistRequest(
                                updates,
                                "All mandatory checks verified",
                                detail.get("version").asLong()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.identityVerified").value(true))
                .andExpect(jsonPath("$.licenceVerified").value(true))
                .andReturn()
                .getResponse()
                .getContentAsString());

        mockMvc.perform(post("/api/v1/admin/providers/" + providerId + "/approve")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("version", checked.get("version").asLong()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.canOperate").value(true));
    }

    private String issueIntentToken(UserRole role) throws Exception {
        String responseJson = mockMvc.perform(post("/api/v1/auth/registration-intents")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("intendedRole", role.name()))))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        return objectMapper.readTree(responseJson).get("intentToken").asText();
    }

    private JsonNode readJson(String body) throws Exception {
        return objectMapper.readTree(body);
    }

    private static String signToken(String subject, String email, boolean emailVerified, List<String> roles)
            throws Exception {
        Instant now = Instant.now();
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .subject(subject)
                .issuer(ISSUER)
                .audience(List.of(AUDIENCE))
                .issueTime(Date.from(now))
                .expirationTime(Date.from(now.plusSeconds(300)))
                .claim("email", email)
                .claim("email_verified", emailVerified)
                .claim("name", email.split("@")[0])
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

    private record MapChecklistRequest(
            List<ProviderVerificationService.ChecklistItemUpdate> items, String verificationNotes, Long version) {}

    private record AdminKnowledgePayload(
            String title,
            VehicleCategory vehicleCategory,
            KnowledgeEnums.SymptomCategory symptomCategory,
            PreferredLanguage language,
            KnowledgeEnums.SeverityLevel severityLevel,
            String summary,
            String symptomsMarkdown,
            String safeChecksMarkdown,
            String doNotDoMarkdown,
            KnowledgeEnums.RecommendedServiceType recommendedServiceType,
            String sourceReference,
            KnowledgeEnums.PublishStatus publishStatus) {}

    private record UpdateKnowledgePayload(
            String title,
            VehicleCategory vehicleCategory,
            KnowledgeEnums.SymptomCategory symptomCategory,
            PreferredLanguage language,
            KnowledgeEnums.SeverityLevel severityLevel,
            String summary,
            String symptomsMarkdown,
            String safeChecksMarkdown,
            String doNotDoMarkdown,
            KnowledgeEnums.RecommendedServiceType recommendedServiceType,
            String sourceReference,
            long version) {}
}
