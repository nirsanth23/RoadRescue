package com.roadrescue.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.roadrescue.admin.account.AccountSuspensionPersistenceService;
import com.roadrescue.admin.account.AccountSuspensionService;
import com.roadrescue.admin.audit.AdminAccessGuard;
import com.roadrescue.admin.audit.AdminAuditLogEntity;
import com.roadrescue.admin.audit.AdminAuditLogRepository;
import com.roadrescue.admin.audit.AdminAuditOutcome;
import com.roadrescue.admin.audit.AdminAuditService;
import com.roadrescue.admin.catalog.AdminPricingService;
import com.roadrescue.admin.catalog.CatalogEnums;
import com.roadrescue.admin.catalog.FuelDeliveryPricingRuleRepository;
import com.roadrescue.admin.catalog.MechanicStandardPricingEntity;
import com.roadrescue.admin.catalog.MechanicStandardPricingRepository;
import com.roadrescue.admin.catalog.PlatformCommissionRuleRepository;
import com.roadrescue.admin.catalog.TowingPricingRuleRepository;
import com.roadrescue.admin.provider.ProviderChecklistPolicy;
import com.roadrescue.admin.provider.ProviderVerificationCheckCode;
import com.roadrescue.auth.AccountStatus;
import com.roadrescue.auth.CurrentUserResolver;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.KeycloakIdentityGateway;
import com.roadrescue.auth.KeycloakSyncStatus;
import com.roadrescue.auth.OnboardingStatus;
import com.roadrescue.auth.UserAccountEntity;
import com.roadrescue.auth.UserAccountRepository;
import com.roadrescue.auth.UserRole;
import com.roadrescue.auth.VehicleCategory;
import com.roadrescue.common.exception.AccountSuspendedException;
import com.roadrescue.common.exception.BadRequestException;
import com.roadrescue.common.exception.ConflictException;
import com.roadrescue.common.exception.IdentitySyncException;
import com.roadrescue.common.exception.OptimisticConflictException;
import com.roadrescue.provider.MechanicProfileEntity;
import com.roadrescue.provider.OperatingMode;
import com.roadrescue.provider.ProviderType;
import com.roadrescue.provider.ServiceProviderEntity;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import tools.jackson.databind.ObjectMapper;

class AdminUnitTests {

    @Test
    void auditServiceRedactsSecretsAndSensitivePersonalIdentifiers() {
        AdminAuditLogRepository repository = mock(AdminAuditLogRepository.class);
        AdminAuditService service = new AdminAuditService(repository, new ObjectMapper());
        JwtPrincipal actor =
                new JwtPrincipal("admin-sub", "admin@roadrescue.local", true, "Admin", Set.of(UserRole.ADMIN));

        service.recordSuccess(
                actor,
                "PROVIDER_APPROVED",
                "SERVICE_PROVIDER",
                "prov-1",
                "Approved mechanic",
                Map.of("nationalIdNumber", "199012345678", "nested", Map.of("accessToken", "secret-jwt")),
                Map.of("password", "pw123", "displayName", "Kamal Auto"));

        ArgumentCaptor<AdminAuditLogEntity> captor = ArgumentCaptor.forClass(AdminAuditLogEntity.class);
        verify(repository).save(captor.capture());
        AdminAuditLogEntity saved = captor.getValue();
        assertThat(saved.getOutcome()).isEqualTo(AdminAuditOutcome.SUCCESS);
        assertThat(saved.getBeforeState())
                .contains("[REDACTED]")
                .doesNotContain("199012345678")
                .doesNotContain("secret-jwt");
        assertThat(saved.getAfterState())
                .contains("[REDACTED]")
                .contains("Kamal Auto")
                .doesNotContain("pw123");
    }

    @Test
    void adminAccessGuardRejectsNonAdminAndSuspendedAdmin() {
        CurrentUserResolver resolver = mock(CurrentUserResolver.class);
        UserAccountRepository userRepo = mock(UserAccountRepository.class);
        AdminAccessGuard guard = new AdminAccessGuard(resolver, userRepo);
        Authentication auth = mock(Authentication.class);

        when(resolver.requirePrincipal(auth))
                .thenReturn(new JwtPrincipal("cust-sub", "c@local", true, "Cust", Set.of(UserRole.CUSTOMER)));
        assertThatThrownBy(() -> guard.requireActiveAdmin(auth)).isInstanceOf(AccessDeniedException.class);

        UserAccountEntity suspendedAdmin = new UserAccountEntity();
        suspendedAdmin.setKeycloakSubject("admin-sub");
        suspendedAdmin.setPrimaryRole(UserRole.ADMIN);
        suspendedAdmin.setOnboardingStatus(OnboardingStatus.COMPLETED);
        suspendedAdmin.setAccountStatus(AccountStatus.SUSPENDED);
        suspendedAdmin.setStatusReason("Compromised session");
        when(resolver.requirePrincipal(auth))
                .thenReturn(new JwtPrincipal("admin-sub", "a@local", true, "Admin", Set.of(UserRole.ADMIN)));
        when(userRepo.findByKeycloakSubject("admin-sub")).thenReturn(Optional.of(suspendedAdmin));

        assertThatThrownBy(() -> guard.requireActiveAdmin(auth)).isInstanceOf(AccountSuspendedException.class);
    }

    @Test
    void checklistPolicyDerivesTypeAndOperatingModeRulesWithoutBusinessRegForIndividuals() {
        ProviderChecklistPolicy policy = new ProviderChecklistPolicy();

        ServiceProviderEntity mobileMechanic = new ServiceProviderEntity();
        mobileMechanic.setProviderType(ProviderType.MECHANIC);
        mobileMechanic.setOperatingMode(OperatingMode.INDIVIDUAL);
        MechanicProfileEntity mobileProfile = new MechanicProfileEntity();
        mobileProfile.setMobileServiceAvailable(true);

        List<ProviderChecklistPolicy.ChecklistRule> mobileRules =
                policy.resolveChecklistRules(mobileMechanic, mobileProfile);
        assertThat(mobileRules)
                .anyMatch(r -> r.checkCode() == ProviderVerificationCheckCode.MECHANIC_DRIVERS_LICENCE
                        && r.mandatoryForApproval())
                .anyMatch(r -> r.checkCode() == ProviderVerificationCheckCode.MECHANIC_WORKSHOP_ADDRESS
                        && !r.mandatoryForApproval())
                .anyMatch(r -> r.checkCode() == ProviderVerificationCheckCode.BUSINESS_REGISTRATION && !r.applicable());

        ServiceProviderEntity garageMechanic = new ServiceProviderEntity();
        garageMechanic.setProviderType(ProviderType.MECHANIC);
        garageMechanic.setOperatingMode(OperatingMode.BUSINESS);
        MechanicProfileEntity garageProfile = new MechanicProfileEntity();
        garageProfile.setMobileServiceAvailable(false);

        List<ProviderChecklistPolicy.ChecklistRule> garageRules =
                policy.resolveChecklistRules(garageMechanic, garageProfile);
        assertThat(garageRules)
                .anyMatch(r -> r.checkCode() == ProviderVerificationCheckCode.MECHANIC_WORKSHOP_ADDRESS
                        && r.mandatoryForApproval())
                .anyMatch(r -> r.checkCode() == ProviderVerificationCheckCode.BUSINESS_REGISTRATION
                        && r.mandatoryForApproval());

        ServiceProviderEntity fuelSupplier = new ServiceProviderEntity();
        fuelSupplier.setProviderType(ProviderType.FUEL_SUPPLIER);
        fuelSupplier.setOperatingMode(null);
        List<ProviderChecklistPolicy.ChecklistRule> fuelRules = policy.resolveChecklistRules(fuelSupplier, null);
        assertThat(fuelRules)
                .anyMatch(r -> r.checkCode() == ProviderVerificationCheckCode.FUEL_SAFE_CONTAINER_COMPLIANCE
                        && r.mandatoryForApproval())
                .anyMatch(r -> r.checkCode() == ProviderVerificationCheckCode.BUSINESS_REGISTRATION && !r.applicable());
    }

    @Test
    void accountSuspensionRecordsPartialFailureWhenKeycloakSyncFailsAndRecoversOnRetry() {
        AccountSuspensionPersistenceService persistence = mock(AccountSuspensionPersistenceService.class);
        KeycloakIdentityGateway keycloak = mock(KeycloakIdentityGateway.class);
        AdminAuditService auditService = mock(AdminAuditService.class);
        AccountSuspensionService service = new AccountSuspensionService(persistence, keycloak, auditService);

        UUID userId = UUID.randomUUID();
        JwtPrincipal actor = new JwtPrincipal("admin-sub", "admin@local", true, "Admin", Set.of(UserRole.ADMIN));
        AccountSuspensionPersistenceService.PreparedAccountTransition prepared =
                new AccountSuspensionPersistenceService.PreparedAccountTransition(
                        userId,
                        "target-sub",
                        UserRole.CUSTOMER,
                        KeycloakSyncStatus.SUSPEND_SYNC_PENDING,
                        "Policy abuse",
                        Map.of());

        when(persistence.prepareSuspend(actor, userId, "Policy abuse", 0L, UserRole.CUSTOMER))
                .thenReturn(prepared);
        doThrow(new IdentitySyncException("Keycloak 503", new RuntimeException("503")))
                .when(keycloak)
                .setUserEnabled("target-sub", false);
        AccountSuspensionPersistenceService.AccountSyncSummaryDto pendingDto =
                new AccountSuspensionPersistenceService.AccountSyncSummaryDto(
                        userId,
                        "target@local",
                        "Target User",
                        UserRole.CUSTOMER,
                        AccountStatus.SUSPENDED,
                        KeycloakSyncStatus.SUSPEND_SYNC_PENDING,
                        "Policy abuse",
                        "Keycloak 503",
                        Instant.now(),
                        1L);
        when(persistence.markSyncFailed(
                        eq(actor),
                        eq(userId),
                        eq(KeycloakSyncStatus.SUSPEND_SYNC_PENDING),
                        any(),
                        eq("ACCOUNT_SUSPENSION_SYNC_FAILED"),
                        eq("Keycloak 503")))
                .thenReturn(pendingDto);

        AccountSuspensionPersistenceService.AccountSyncSummaryDto partialResult =
                service.suspendAccount(actor, userId, "Policy abuse", 0L, UserRole.CUSTOMER);
        assertThat(partialResult.accountStatus()).isEqualTo(AccountStatus.SUSPENDED);
        assertThat(partialResult.keycloakSyncStatus()).isEqualTo(KeycloakSyncStatus.SUSPEND_SYNC_PENDING);

        // Retry succeeds
        when(persistence.loadPendingSync(userId)).thenReturn(prepared);
        doNothing().when(keycloak).setUserEnabled("target-sub", false);
        doNothing().when(keycloak).revokeUserSessions("target-sub");
        AccountSuspensionPersistenceService.AccountSyncSummaryDto syncedDto =
                new AccountSuspensionPersistenceService.AccountSyncSummaryDto(
                        userId,
                        "target@local",
                        "Target User",
                        UserRole.CUSTOMER,
                        AccountStatus.SUSPENDED,
                        KeycloakSyncStatus.SYNCED,
                        "Policy abuse",
                        null,
                        Instant.now(),
                        2L);
        when(persistence.markSuspendedSynced(eq(actor), eq(userId), any(), eq("ACCOUNT_SYNC_RETRIED")))
                .thenReturn(syncedDto);

        AccountSuspensionPersistenceService.AccountSyncSummaryDto retryResult =
                service.retryKeycloakSync(actor, userId);
        assertThat(retryResult.keycloakSyncStatus()).isEqualTo(KeycloakSyncStatus.SYNCED);
        verify(keycloak).revokeUserSessions("target-sub");
    }

    @Test
    void pricingServiceEnforcesOptimisticVersioningTowingFloorAndCommissionBounds() {
        MechanicStandardPricingRepository mechRepo = mock(MechanicStandardPricingRepository.class);
        TowingPricingRuleRepository towRepo = mock(TowingPricingRuleRepository.class);
        FuelDeliveryPricingRuleRepository fuelRepo = mock(FuelDeliveryPricingRuleRepository.class);
        PlatformCommissionRuleRepository commRepo = mock(PlatformCommissionRuleRepository.class);
        AdminAuditService audit = mock(AdminAuditService.class);
        AdminPricingService service = new AdminPricingService(mechRepo, towRepo, fuelRepo, commRepo, audit);
        JwtPrincipal actor = new JwtPrincipal("admin-sub", "admin@local", true, "Admin", Set.of(UserRole.ADMIN));

        when(mechRepo.existsByServiceCodeIgnoreCaseAndVehicleCategoryAndCurrentTrue("JUMP_START", VehicleCategory.CAR))
                .thenReturn(true);
        assertThatThrownBy(() -> service.createMechanicPricing(
                        actor,
                        new AdminPricingService.SaveMechanicPricingRequest(
                                "jump_start",
                                "Battery Jump Start",
                                null,
                                VehicleCategory.CAR,
                                new BigDecimal("2500.00"),
                                "LKR")))
                .isInstanceOf(ConflictException.class);

        UUID groupId = UUID.randomUUID();
        MechanicStandardPricingEntity current = new MechanicStandardPricingEntity();
        current.setRuleGroupId(groupId);
        current.setVersionNumber(3);
        current.setServiceCode("TYRE_CHANGE");
        current.setVehicleCategory(VehicleCategory.CAR);
        current.setFixedPrice(new BigDecimal("2000.00"));
        when(mechRepo.findByRuleGroupIdAndCurrentTrue(groupId)).thenReturn(Optional.of(current));
        assertThatThrownBy(() -> service.updateMechanicPricing(
                        actor,
                        groupId,
                        new AdminPricingService.UpdateMechanicPricingRequest(
                                "Tyre Change", null, new BigDecimal("2200.00"), "LKR", 2)))
                .isInstanceOf(OptimisticConflictException.class);

        assertThatThrownBy(() -> service.createTowingPricing(
                        actor,
                        new AdminPricingService.SaveTowingPricingRequest(
                                VehicleCategory.CAR,
                                null,
                                "Standard Car Tow",
                                new BigDecimal("5000.00"),
                                new BigDecimal("5.00"),
                                new BigDecimal("250.00"),
                                new BigDecimal("4000.00"),
                                "LKR")))
                .isInstanceOf(BadRequestException.class);

        assertThatThrownBy(() -> service.createCommissionRule(
                        actor,
                        new AdminPricingService.SaveCommissionRuleRequest(
                                CatalogEnums.ServiceType.FUEL_DELIVERY,
                                new BigDecimal("101.00"),
                                "Delivery fee only",
                                null)))
                .isInstanceOf(BadRequestException.class);
    }
}
