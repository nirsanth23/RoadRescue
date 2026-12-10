package com.roadrescue;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
import com.roadrescue.auth.CustomerProfileRepository;
import com.roadrescue.auth.KeycloakIdentityGateway;
import com.roadrescue.auth.OnboardingStatus;
import com.roadrescue.auth.PreferredLanguage;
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
import com.roadrescue.provider.ApprovalStatus;
import com.roadrescue.provider.FuelSupplierProfileRepository;
import com.roadrescue.provider.FuelType;
import com.roadrescue.provider.OperatingMode;
import com.roadrescue.provider.ServiceProviderEntity;
import com.roadrescue.provider.ServiceProviderRepository;
import com.roadrescue.provider.TowTruckType;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.Statement;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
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
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers
class AuthenticationAndOnboardingIT {

    private static final String ISSUER = "http://localhost:8081/realms/roadrescue";
    private static final String AUDIENCE = "roadrescue-api";
    private static final String POSTGRES_IMAGE = "roadrescue-postgres:17.12-postgis3-pgvector0.8.7";

    private static RSAKey rsaJwk;
    private static HttpServer jwksServer;
    private static String jwksUri;

    @Autowired
    private ObjectMapper objectMapper;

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
    private UserAccountRepository userAccountRepository;

    @Autowired
    private ServiceProviderRepository serviceProviderRepository;

    @Autowired
    private CustomerProfileRepository customerProfileRepository;

    @Autowired
    private FuelSupplierProfileRepository fuelSupplierProfileRepository;

    @MockitoBean
    private KeycloakIdentityGateway keycloakIdentityGateway;

    @BeforeAll
    static void startInfrastructure() throws Exception {
        rsaJwk = new RSAKeyGenerator(2048).keyID("auth-it-key-1").generate();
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
        serviceProviderRepository.deleteAll();
        userAccountRepository.deleteAll();
        reset(keycloakIdentityGateway);
        doNothing().when(keycloakIdentityGateway).assignExclusiveBusinessRole(any(), any());
        doNothing().when(keycloakIdentityGateway).sendVerificationEmail(any());
    }

    @Test
    void rejectsExpiredAndUntrustedTokensAndRequiresVerifiedEmail() throws Exception {
        String expiredToken = signToken(
                "sub-exp",
                "exp@roadrescue.local",
                true,
                List.of("CUSTOMER"),
                Instant.now().minusSeconds(60));
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + expiredToken))
                .andExpect(status().isUnauthorized());

        RSAKey rogueKey = new RSAKeyGenerator(2048).keyID("rogue").generate();
        SignedJWT rogueJwt = new SignedJWT(
                new JWSHeader.Builder(JWSAlgorithm.RS256)
                        .type(JOSEObjectType.JWT)
                        .keyID(rogueKey.getKeyID())
                        .build(),
                new JWTClaimsSet.Builder()
                        .subject("sub-rogue")
                        .issuer(ISSUER)
                        .audience(List.of(AUDIENCE))
                        .expirationTime(Date.from(Instant.now().plusSeconds(300)))
                        .claim("email", "rogue@roadrescue.local")
                        .claim("email_verified", true)
                        .claim("realm_access", Map.of("roles", List.of("ADMIN")))
                        .build());
        rogueJwt.sign(new RSASSASigner(rogueKey.toPrivateKey()));

        mockMvc.perform(get("/api/v1/portals/admin/overview").header("Authorization", "Bearer " + rogueJwt.serialize()))
                .andExpect(status().isUnauthorized());

        String unverifiedToken = signToken("sub-unverified", "unverified@roadrescue.local", false, List.of(), null);
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + unverifiedToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.emailVerified").value(false))
                .andExpect(jsonPath("$.onboardingRequired").value(true));

        String customerIntentToken = issueIntentToken(UserRole.CUSTOMER);
        CustomerOnboardingRequest customerReq = new CustomerOnboardingRequest(
                "Asha Kumari", "+94771112222", PreferredLanguage.EN, "Colombo", "Suresh Kumari", "+94770009999");
        mockMvc.perform(post("/api/v1/onboarding/customer")
                        .header("Authorization", "Bearer " + unverifiedToken)
                        .header(OnboardingController.REGISTRATION_INTENT_HEADER, customerIntentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(customerReq)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));

        mockMvc.perform(post("/api/v1/auth/verify-email/resend").header("Authorization", "Bearer " + unverifiedToken))
                .andExpect(status().isAccepted());
        mockMvc.perform(post("/api/v1/auth/verify-email/resend").header("Authorization", "Bearer " + unverifiedToken))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    void customerOnboardingAndRoleBasedAccessAndAdminProvisioning() throws Exception {
        String preOnboardToken = signToken("sub-cust-1", "asha@roadrescue.local", true, List.of(), null);
        String customerIntentToken = issueIntentToken(UserRole.CUSTOMER);

        // Confirm registration intent locks the user to CUSTOMER before onboarding form submission.
        mockMvc.perform(post("/api/v1/onboarding/intent/confirm")
                        .header("Authorization", "Bearer " + preOnboardToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("intentToken", customerIntentToken))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.primaryRole").value("CUSTOMER"))
                .andExpect(jsonPath("$.onboardingStatus").value("INTENT_BOUND"))
                .andExpect(jsonPath("$.onboardingRequired").value(true));

        // Direct bypass attempt to change locked role via recovery or mechanic endpoint is rejected.
        mockMvc.perform(post("/api/v1/onboarding/intent/recover")
                        .header("Authorization", "Bearer " + preOnboardToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("intendedRole", "MECHANIC"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ROLE_CONFLICT"));

        // Customer onboarding enforces mandatory home city and emergency contact details.
        CustomerOnboardingRequest incompleteCustomer =
                new CustomerOnboardingRequest("Asha Kumari", "+94771112222", PreferredLanguage.EN, " ", "", "");
        mockMvc.perform(post("/api/v1/onboarding/customer")
                        .header("Authorization", "Bearer " + preOnboardToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(incompleteCustomer)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        CustomerOnboardingRequest req = new CustomerOnboardingRequest(
                "Asha Kumari", "+94771112222", PreferredLanguage.EN, "Colombo", "Suresh Kumari", "+94770009999");

        mockMvc.perform(post("/api/v1/onboarding/customer")
                        .header("Authorization", "Bearer " + preOnboardToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.primaryRole").value("CUSTOMER"))
                .andExpect(jsonPath("$.onboardingStatus").value("COMPLETED"));

        var savedAccount =
                userAccountRepository.findByKeycloakSubject("sub-cust-1").orElseThrow();
        var savedCustomerProfile =
                customerProfileRepository.findById(savedAccount.getId()).orElseThrow();
        assertThat(savedCustomerProfile.getDefaultVehicleCategory()).isNull();
        assertThat(savedCustomerProfile.getCity()).isEqualTo("Colombo");
        assertThat(savedCustomerProfile.getEmergencyContactName()).isEqualTo("Suresh Kumari");
        assertThat(savedCustomerProfile.getEmergencyContactPhone()).isEqualTo("+94770009999");

        String customerToken = signToken("sub-cust-1", "asha@roadrescue.local", true, List.of("CUSTOMER"), null);
        mockMvc.perform(get("/api/v1/portals/customer/overview").header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("CUSTOMER"));

        // Customer cannot escalate privileges to admin or access mechanic portal.
        mockMvc.perform(get("/api/v1/portals/admin/overview").header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/portals/mechanic/overview").header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());

        // Provisioned ADMIN token synchronizes automatically via GET /auth/me and unlocks admin overview.
        String adminToken = signToken("sub-admin-1", "admin@roadrescue.local", true, List.of("ADMIN"), null);
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.primaryRole").value("ADMIN"))
                .andExpect(jsonPath("$.onboardingRequired").value(false));

        mockMvc.perform(get("/api/v1/portals/admin/overview").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.portalTitle").value("Admin Portal"));
    }

    @Test
    void providerTypesIndividualAndBusinessApprovalGatesAndLicenceChecks() throws Exception {
        // 1. Independent individual mechanic (no business name or BRN required)
        String mechSubject = "sub-mech-ind";
        String mechInitialToken = signToken(mechSubject, "mech@roadrescue.local", true, List.of(), null);
        String mechIntentToken = issueIntentToken(UserRole.MECHANIC);
        MechanicOnboardingRequest mechReq = new MechanicOnboardingRequest(
                new ProviderCommonDetails(
                        "Ruwan Dias",
                        "+94772223344",
                        PreferredLanguage.SI,
                        OperatingMode.INDIVIDUAL,
                        "Ruwan Roadside Mechanic",
                        null,
                        null,
                        "199011223344",
                        "Gampaha",
                        "Gampaha",
                        25,
                        Set.of(VehicleCategory.MOTORCYCLE, VehicleCategory.THREE_WHEELER, VehicleCategory.CAR)),
                true,
                null,
                Set.of("ENGINE", "BATTERY", "ELECTRICAL"),
                "NVQ-L4-881",
                "DL-B123456",
                8);

        // Calling mechanic onboarding without a bound account or valid intent token is rejected.
        mockMvc.perform(post("/api/v1/onboarding/mechanic")
                        .header("Authorization", "Bearer " + mechInitialToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(mechReq)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("REGISTRATION_INTENT_REQUIRED"));

        // Mismatched intent token (CUSTOMER attempting mechanic onboarding) is rejected.
        mockMvc.perform(post("/api/v1/onboarding/mechanic")
                        .header("Authorization", "Bearer " + mechInitialToken)
                        .header(OnboardingController.REGISTRATION_INTENT_HEADER, issueIntentToken(UserRole.CUSTOMER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(mechReq)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ROLE_CONFLICT"));

        mockMvc.perform(post("/api/v1/onboarding/mechanic")
                        .header("Authorization", "Bearer " + mechInitialToken)
                        .header(OnboardingController.REGISTRATION_INTENT_HEADER, mechIntentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(mechReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.primaryRole").value("MECHANIC"))
                .andExpect(jsonPath("$.providerSummary.operatingMode").value("INDIVIDUAL"))
                .andExpect(jsonPath("$.providerSummary.approvalStatus").value("PENDING_APPROVAL"))
                .andExpect(jsonPath("$.canAccessServiceOperations").value(false));

        String mechRoleToken = signToken(mechSubject, "mech@roadrescue.local", true, List.of("MECHANIC"), null);
        mockMvc.perform(get("/api/v1/provider/status").header("Authorization", "Bearer " + mechRoleToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.approvalStatus").value("PENDING_APPROVAL"))
                .andExpect(jsonPath("$.canAccessServiceOperations").value(false));

        // Unapproved provider is blocked from portal and service operations at backend level
        mockMvc.perform(get("/api/v1/portals/mechanic/overview").header("Authorization", "Bearer " + mechRoleToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("PROVIDER_NOT_APPROVED"));

        mockMvc.perform(get("/api/v1/provider/operations/eligibility")
                        .header("Authorization", "Bearer " + mechRoleToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("PROVIDER_NOT_APPROVED"));

        // Rejected & suspended & unverified-licence providers are also blocked
        ServiceProviderEntity provider = serviceProviderRepository
                .findByUserAccountKeycloakSubject(mechSubject)
                .orElseThrow();

        provider.setApprovalStatus(ApprovalStatus.REJECTED);
        provider = serviceProviderRepository.saveAndFlush(provider);
        mockMvc.perform(get("/api/v1/portals/mechanic/overview").header("Authorization", "Bearer " + mechRoleToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.approvalStatus").value("REJECTED"));

        provider.setApprovalStatus(ApprovalStatus.SUSPENDED);
        provider = serviceProviderRepository.saveAndFlush(provider);
        mockMvc.perform(get("/api/v1/portals/mechanic/overview").header("Authorization", "Bearer " + mechRoleToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.approvalStatus").value("SUSPENDED"));

        provider.setApprovalStatus(ApprovalStatus.APPROVED);
        provider.setIdentityVerified(true);
        provider.setLicenceVerified(false);
        provider = serviceProviderRepository.saveAndFlush(provider);
        mockMvc.perform(get("/api/v1/portals/mechanic/overview").header("Authorization", "Bearer " + mechRoleToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.licenceVerified").value(false));

        // Approved with verified identity & licences -> succeeds
        provider.setLicenceVerified(true);
        serviceProviderRepository.saveAndFlush(provider);
        mockMvc.perform(get("/api/v1/portals/mechanic/overview").header("Authorization", "Bearer " + mechRoleToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.portalTitle").value("Mechanic Portal"));
        mockMvc.perform(get("/api/v1/provider/operations/eligibility")
                        .header("Authorization", "Bearer " + mechRoleToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.eligible").value(true));

        // 2. Business towing provider
        String towingToken = signToken("sub-tow-1", "towing@roadrescue.local", true, List.of(), null);
        TowingOnboardingRequest towingReq = new TowingOnboardingRequest(
                new ProviderCommonDetails(
                        "Saman Fernando",
                        "+94773334455",
                        PreferredLanguage.EN,
                        OperatingMode.BUSINESS,
                        "Island Flatbed Recovery",
                        "Island Towing (Pvt) Ltd",
                        "PV-90881",
                        "198501234567",
                        "Negombo",
                        "Gampaha",
                        50,
                        Set.of(VehicleCategory.CAR, VehicleCategory.MINIVAN)),
                "WP LK-7741",
                TowTruckType.FLATBED,
                "CDL-55412",
                "CARRIER-PERM-09",
                new BigDecimal("4.5"));
        mockMvc.perform(post("/api/v1/onboarding/towing")
                        .header("Authorization", "Bearer " + towingToken)
                        .header(
                                OnboardingController.REGISTRATION_INTENT_HEADER,
                                issueIntentToken(UserRole.TOWING_PROVIDER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(towingReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.primaryRole").value("TOWING_PROVIDER"))
                .andExpect(jsonPath("$.providerSummary.businessName").value("Island Towing (Pvt) Ltd"));

        // 3. Fuel supplier without operating mode or container capacity (without partner fuel station)
        String fuelToken = signToken("sub-fuel-1", "fuel.ind@roadrescue.local", true, List.of(), null);
        FuelSupplierOnboardingRequest fuelReq = new FuelSupplierOnboardingRequest(
                new ProviderCommonDetails(
                        "Tharindu Jayawardena",
                        "+94774445566",
                        PreferredLanguage.TA,
                        null,
                        "Tharindu Express Fuel Delivery",
                        null,
                        null,
                        "199412345678",
                        "Matara",
                        "Matara",
                        18,
                        Set.of(VehicleCategory.MOTORCYCLE, VehicleCategory.THREE_WHEELER, VehicleCategory.CAR)),
                null,
                "SP BGT-4410",
                "DG-FUEL-204",
                "DL-900112",
                Set.of(FuelType.PETROL_92, FuelType.AUTO_DIESEL));
        mockMvc.perform(post("/api/v1/onboarding/fuel")
                        .header("Authorization", "Bearer " + fuelToken)
                        .header(
                                OnboardingController.REGISTRATION_INTENT_HEADER,
                                issueIntentToken(UserRole.FUEL_SUPPLIER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(fuelReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.primaryRole").value("FUEL_SUPPLIER"))
                .andExpect(jsonPath("$.providerSummary.operatingMode").doesNotExist())
                .andExpect(jsonPath("$.providerSummary.approvalStatus").value("PENDING_APPROVAL"));

        var savedFuelProvider = serviceProviderRepository
                .findByUserAccountKeycloakSubject("sub-fuel-1")
                .orElseThrow();
        assertThat(savedFuelProvider.getOperatingMode()).isNull();
        var savedFuelProfile = fuelSupplierProfileRepository
                .findById(savedFuelProvider.getId())
                .orElseThrow();
        assertThat(savedFuelProfile.getMaxContainerLitres()).isNull();
        assertThat(savedFuelProfile.getFuelStationAffiliation()).isNull();

        // 4. Fuel supplier with optional partner fuel station name
        String fuelPartnerToken = signToken("sub-fuel-2", "fuel.partner@roadrescue.local", true, List.of(), null);
        FuelSupplierOnboardingRequest fuelPartnerReq = new FuelSupplierOnboardingRequest(
                new ProviderCommonDetails(
                        "Niroshan Dias",
                        "+94775551122",
                        PreferredLanguage.EN,
                        null,
                        "Ceypetco Express Fuel",
                        null,
                        null,
                        "199012345679",
                        "Galle",
                        "Galle",
                        20,
                        Set.of(VehicleCategory.CAR)),
                "Ceypetco Wakwella Station",
                "SP CAD-9090",
                "DG-FUEL-909",
                "DL-909090",
                Set.of(FuelType.PETROL_95));
        mockMvc.perform(post("/api/v1/onboarding/fuel")
                        .header("Authorization", "Bearer " + fuelPartnerToken)
                        .header(
                                OnboardingController.REGISTRATION_INTENT_HEADER,
                                issueIntentToken(UserRole.FUEL_SUPPLIER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(fuelPartnerReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.primaryRole").value("FUEL_SUPPLIER"));
        var savedPartnerProvider = serviceProviderRepository
                .findByUserAccountKeycloakSubject("sub-fuel-2")
                .orElseThrow();
        assertThat(fuelSupplierProfileRepository
                        .findById(savedPartnerProvider.getId())
                        .orElseThrow()
                        .getFuelStationAffiliation())
                .isEqualTo("Ceypetco Wakwella Station");
    }

    @Test
    void handlesPartialFailureRecoveryDuplicateEmailAndConcurrentOnboarding() throws Exception {
        // Simulate Keycloak failure during initial mechanic onboarding -> recoverable ROLE_SYNC_PENDING
        doThrow(new IdentitySyncException("Simulated Keycloak outage", null))
                .when(keycloakIdentityGateway)
                .assignExclusiveBusinessRole(eq("sub-recover-1"), eq(UserRole.MECHANIC));

        String token = signToken("sub-recover-1", "recover@roadrescue.local", true, List.of(), null);
        MechanicOnboardingRequest mechReq = new MechanicOnboardingRequest(
                new ProviderCommonDetails(
                        "Kasun Bandara",
                        "+94775556677",
                        PreferredLanguage.EN,
                        OperatingMode.INDIVIDUAL,
                        "Kasun Repairs",
                        null,
                        null,
                        "199312345678",
                        "Kurunegala",
                        "Kurunegala",
                        20,
                        Set.of(VehicleCategory.CAR)),
                true,
                null,
                Set.of("ENGINE"),
                null,
                "DL-3311",
                5);

        mockMvc.perform(post("/api/v1/onboarding/mechanic")
                        .header("Authorization", "Bearer " + token)
                        .header(OnboardingController.REGISTRATION_INTENT_HEADER, issueIntentToken(UserRole.MECHANIC))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(mechReq)))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("IDENTITY_SYNC_FAILED"))
                .andExpect(jsonPath("$.retryable").value(true));

        assertThat(userAccountRepository.findByKeycloakSubject("sub-recover-1"))
                .isPresent()
                .get()
                .satisfies(acc -> assertThat(acc.getOnboardingStatus()).isEqualTo(OnboardingStatus.ROLE_SYNC_PENDING));

        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roleSyncPending").value(true))
                .andExpect(jsonPath("$.primaryRole").value("MECHANIC"));

        // Switching roles during pending recovery must be rejected (prevents multiple unauthorized roles)
        CustomerOnboardingRequest switchReq = new CustomerOnboardingRequest(
                "Kasun Bandara", "+94775556677", PreferredLanguage.EN, "Kurunegala", "Nimali", "+94771110000");
        mockMvc.perform(post("/api/v1/onboarding/customer")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(switchReq)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ROLE_CONFLICT"));

        // Recover smoothly once Keycloak recovers without duplicate rows
        doNothing()
                .when(keycloakIdentityGateway)
                .assignExclusiveBusinessRole(eq("sub-recover-1"), eq(UserRole.MECHANIC));
        mockMvc.perform(post("/api/v1/onboarding/retry").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.onboardingStatus").value("COMPLETED"))
                .andExpect(jsonPath("$.roleSyncPending").value(false));
        assertThat(userAccountRepository.findByKeycloakSubject("sub-recover-1")).isPresent();

        // Safe recovery flow when no prior intent was saved, plus blocking /retry until profile is submitted
        String fallbackToken = signToken("sub-fallback-1", "fallback@roadrescue.local", true, List.of(), null);
        mockMvc.perform(post("/api/v1/onboarding/intent/recover")
                        .header("Authorization", "Bearer " + fallbackToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("intendedRole", "CUSTOMER"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.primaryRole").value("CUSTOMER"))
                .andExpect(jsonPath("$.onboardingStatus").value("INTENT_BOUND"));
        mockMvc.perform(post("/api/v1/onboarding/retry").header("Authorization", "Bearer " + fallbackToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("PROFILE_ONBOARDING_REQUIRED"));

        // Duplicate email across different subject is rejected
        String otherSubjectToken = signToken("sub-other-email", "recover@roadrescue.local", true, List.of(), null);
        mockMvc.perform(post("/api/v1/onboarding/customer")
                        .header("Authorization", "Bearer " + otherSubjectToken)
                        .header(OnboardingController.REGISTRATION_INTENT_HEADER, issueIntentToken(UserRole.CUSTOMER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(switchReq)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_ALREADY_REGISTERED"));

        // Concurrent conflicting onboarding requests for the same subject serialize safely
        doAnswer(inv -> {
                    Thread.sleep(50);
                    return null;
                })
                .when(keycloakIdentityGateway)
                .assignExclusiveBusinessRole(eq("sub-race-1"), any());

        String raceToken = signToken("sub-race-1", "race@roadrescue.local", true, List.of(), null);
        String raceCustomerIntent = issueIntentToken(UserRole.CUSTOMER);
        String raceMechanicIntent = issueIntentToken(UserRole.MECHANIC);
        CustomerOnboardingRequest raceCustomer = new CustomerOnboardingRequest(
                "Race User", "+94776667788", PreferredLanguage.EN, "Colombo", "Guardian", "+94771112233");
        MechanicOnboardingRequest raceMechanic = new MechanicOnboardingRequest(
                new ProviderCommonDetails(
                        "Race User",
                        "+94776667788",
                        PreferredLanguage.EN,
                        OperatingMode.INDIVIDUAL,
                        "Race Garage",
                        null,
                        null,
                        "199112345678",
                        "Colombo",
                        "Colombo",
                        10,
                        Set.of(VehicleCategory.CAR)),
                true,
                null,
                Set.of("GENERAL"),
                null,
                "DL-7788",
                3);

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch startGate = new CountDownLatch(1);
        List<Future<Integer>> results = new ArrayList<>();
        results.add(pool.submit(() -> {
            startGate.await();
            return mockMvc.perform(post("/api/v1/onboarding/customer")
                            .header("Authorization", "Bearer " + raceToken)
                            .header(OnboardingController.REGISTRATION_INTENT_HEADER, raceCustomerIntent)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(raceCustomer)))
                    .andReturn()
                    .getResponse()
                    .getStatus();
        }));
        results.add(pool.submit(() -> {
            startGate.await();
            return mockMvc.perform(post("/api/v1/onboarding/mechanic")
                            .header("Authorization", "Bearer " + raceToken)
                            .header(OnboardingController.REGISTRATION_INTENT_HEADER, raceMechanicIntent)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(raceMechanic)))
                    .andReturn()
                    .getResponse()
                    .getStatus();
        }));
        startGate.countDown();
        List<Integer> statuses = List.of(results.get(0).get(), results.get(1).get());
        pool.shutdown();

        assertThat(statuses).containsExactlyInAnyOrder(200, 409);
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

    private static String signToken(
            String subject, String email, boolean emailVerified, List<String> roles, Instant customExpiry)
            throws Exception {
        Instant now = Instant.now();
        Instant exp = customExpiry != null ? customExpiry : now.plusSeconds(300);
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .subject(subject)
                .issuer(ISSUER)
                .audience(List.of(AUDIENCE))
                .issueTime(Date.from(now))
                .expirationTime(Date.from(exp))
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
}
