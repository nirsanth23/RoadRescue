package com.roadrescue.onboarding;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

import com.roadrescue.auth.AuthAuditService;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.KeycloakIdentityGateway;
import com.roadrescue.auth.PreferredLanguage;
import com.roadrescue.auth.VehicleCategory;
import com.roadrescue.common.exception.BadRequestException;
import com.roadrescue.provider.FuelType;
import com.roadrescue.provider.OperatingMode;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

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
        onboardingService = new OnboardingService(persistenceService, identityGateway, auditService);
        verifiedPrincipal = new JwtPrincipal("sub-unit-1", "tech@roadrescue.local", true, "Nimal Perera", Set.of());
    }

    @Test
    void requiresBusinessNameAndBrnWhenOperatingAsBusiness() {
        ProviderCommonDetails businessMissingDetails = new ProviderCommonDetails(
                "Nimal Perera",
                "+94771234567",
                PreferredLanguage.EN,
                OperatingMode.BUSINESS,
                "Nimal Fuel Dispatch",
                "   ",
                "",
                "199512345678",
                "Colombo",
                "Colombo",
                15,
                Set.of(VehicleCategory.CAR));

        FuelSupplierOnboardingRequest request = new FuelSupplierOnboardingRequest(
                businessMissingDetails,
                "Ceypetco Partner",
                "WP CAA-1020",
                "FUEL-PERMIT-77",
                "DL-998877",
                200,
                Set.of(FuelType.PETROL_92, FuelType.AUTO_DIESEL));

        assertThatThrownBy(() -> onboardingService.onboardFuelSupplier(verifiedPrincipal, request))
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

        assertThatThrownBy(() -> onboardingService.onboardMechanic(verifiedPrincipal, request))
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

        assertThatThrownBy(() -> onboardingService.onboardMechanic(verifiedPrincipal, request))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Workshop address");
        verifyNoInteractions(persistenceService, identityGateway);
    }
}
