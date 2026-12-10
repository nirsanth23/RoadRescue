package com.roadrescue.onboarding;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.roadrescue.auth.AuthAuditService;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.KeycloakIdentityGateway;
import com.roadrescue.auth.PreferredLanguage;
import com.roadrescue.auth.RegistrationIntentTokenService;
import com.roadrescue.auth.UserRole;
import com.roadrescue.auth.VehicleCategory;
import com.roadrescue.common.exception.BadRequestException;
import com.roadrescue.config.RegistrationIntentProperties;
import com.roadrescue.provider.FuelType;
import com.roadrescue.provider.OperatingMode;
import java.math.BigDecimal;
import java.time.Duration;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

class OnboardingServiceUnitTest {

    private OnboardingPersistenceService persistenceService;
    private KeycloakIdentityGateway identityGateway;
    private OnboardingService onboardingService;
    private JwtPrincipal verifiedPrincipal;

    @BeforeEach
    void setUp() {
        persistenceService = mock(OnboardingPersistenceService.class);
        identityGateway = mock(KeycloakIdentityGateway.class);
        AuthAuditService auditService = mock(AuthAuditService.class);
        RegistrationIntentTokenService tokenService = new RegistrationIntentTokenService(
                new RegistrationIntentProperties(
                        "test-only-registration-intent-hmac-secret-key-2026", Duration.ofMinutes(30)),
                new ObjectMapper());
        onboardingService = new OnboardingService(persistenceService, identityGateway, auditService, tokenService);
        verifiedPrincipal = new JwtPrincipal("sub-unit-1", "tech@roadrescue.local", true, "Nimal Perera", Set.of());
    }

    @Test
    void rejectsAdminInIntentRecovery() {
        assertThatThrownBy(() -> onboardingService.recoverRegistrationIntent(verifiedPrincipal, UserRole.ADMIN))
                .isInstanceOf(BadRequestException.class);
        verifyNoInteractions(persistenceService, identityGateway);
    }

    @Test
    void requiresOperatingModeForMechanicAndTowing() {
        ProviderCommonDetails missingMode = new ProviderCommonDetails(
                "Kamal Silva",
                "+94779876543",
                PreferredLanguage.SI,
                null,
                "Kamal Mobile Repairs",
                null,
                null,
                "199201234567",
                "Kandy",
                "Kandy",
                20,
                Set.of(VehicleCategory.MOTORCYCLE));

        MechanicOnboardingRequest mechReq =
                new MechanicOnboardingRequest(missingMode, true, null, Set.of("ENGINE"), null, "DL-11", 4);
        assertThatThrownBy(() -> onboardingService.onboardMechanic(verifiedPrincipal, "tok", mechReq))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Operating mode");

        TowingOnboardingRequest towReq = new TowingOnboardingRequest(
                missingMode,
                "WP-1",
                com.roadrescue.provider.TowTruckType.FLATBED,
                "CDL-1",
                "PERM-1",
                new BigDecimal("3.0"));
        assertThatThrownBy(() -> onboardingService.onboardTowingProvider(verifiedPrincipal, "tok", towReq))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Operating mode");
        verifyNoInteractions(persistenceService, identityGateway);
    }

    @Test
    void allowsFuelSupplierWithoutOperatingMode() {
        ProviderCommonDetails noOperatingMode = new ProviderCommonDetails(
                "Tharindu Perera",
                "+94771234567",
                PreferredLanguage.EN,
                null,
                "Tharindu Fuel Dispatch",
                null,
                null,
                "199512345678",
                "Colombo",
                "Colombo",
                15,
                Set.of(VehicleCategory.CAR));

        FuelSupplierOnboardingRequest request = new FuelSupplierOnboardingRequest(
                noOperatingMode,
                null,
                "WP CAA-1020",
                "FUEL-PERMIT-77",
                "DL-998877",
                Set.of(FuelType.PETROL_92, FuelType.AUTO_DIESEL));

        when(persistenceService.prepareFuelSupplier(any(), any(), any()))
                .thenReturn(new OnboardingPersistenceService.PreparedOnboarding(UserRole.FUEL_SUPPLIER, false));

        onboardingService.onboardFuelSupplier(verifiedPrincipal, "tok", request);

        verify(identityGateway).assignExclusiveBusinessRole("sub-unit-1", UserRole.FUEL_SUPPLIER);
        verify(persistenceService).markCompleted("sub-unit-1");
    }

    @Test
    void requiresBusinessNameAndBrnWhenMechanicOperatesAsBusiness() {
        ProviderCommonDetails businessMissingDetails = new ProviderCommonDetails(
                "Nimal Perera",
                "+94771234567",
                PreferredLanguage.EN,
                OperatingMode.BUSINESS,
                "Nimal Auto Works",
                "   ",
                "",
                "199512345678",
                "Colombo",
                "Colombo",
                15,
                Set.of(VehicleCategory.CAR));

        MechanicOnboardingRequest request = new MechanicOnboardingRequest(
                businessMissingDetails, false, "123 Kandy Rd", Set.of("ENGINE"), "CERT-1", null, 5);

        assertThatThrownBy(() -> onboardingService.onboardMechanic(verifiedPrincipal, "tok", request))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Business name");
        verifyNoInteractions(persistenceService, identityGateway);
    }

    @Test
    void requiresDriversLicenceWhenMechanicOffersMobileService() {
        ProviderCommonDetails individualDetails = new ProviderCommonDetails(
                "Kamal Silva",
                "+94779876543",
                PreferredLanguage.SI,
                OperatingMode.INDIVIDUAL,
                "Kamal Mobile Repairs",
                null,
                null,
                "199201234567",
                "Kandy",
                "Kandy",
                20,
                Set.of(VehicleCategory.MOTORCYCLE, VehicleCategory.CAR));

        MechanicOnboardingRequest request = new MechanicOnboardingRequest(
                individualDetails, true, null, Set.of("ENGINE", "ELECTRICAL"), "CERT-22", "  ", 6);

        assertThatThrownBy(() -> onboardingService.onboardMechanic(verifiedPrincipal, "tok", request))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Driver's licence");
        verifyNoInteractions(persistenceService, identityGateway);
    }

    @Test
    void requiresWorkshopAddressForGarageOnlyMechanic() {
        ProviderCommonDetails details = new ProviderCommonDetails(
                "Kamal Silva",
                "+94779876543",
                PreferredLanguage.EN,
                OperatingMode.INDIVIDUAL,
                "Kamal Garage",
                null,
                null,
                "199201234567",
                "Galle",
                "Galle",
                10,
                Set.of(VehicleCategory.THREE_WHEELER));

        MechanicOnboardingRequest request =
                new MechanicOnboardingRequest(details, false, " ", Set.of("TYRES"), "CERT-23", null, 4);

        assertThatThrownBy(() -> onboardingService.onboardMechanic(verifiedPrincipal, "tok", request))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Workshop address");
        verifyNoInteractions(persistenceService, identityGateway);
    }
}
