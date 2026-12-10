package com.roadrescue.onboarding;

import com.roadrescue.auth.AuthAuditService;
import com.roadrescue.auth.AuthSessionDto;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.KeycloakIdentityGateway;
import com.roadrescue.auth.RegistrationIntentTokenService;
import com.roadrescue.auth.UserRole;
import com.roadrescue.common.exception.BadRequestException;
import com.roadrescue.common.exception.ConflictException;
import com.roadrescue.common.exception.IdentitySyncException;
import com.roadrescue.provider.OperatingMode;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.Supplier;
import org.springframework.stereotype.Service;

@Service
public class OnboardingService {

    private final OnboardingPersistenceService persistenceService;
    private final KeycloakIdentityGateway keycloakIdentityGateway;
    private final AuthAuditService authAuditService;
    private final RegistrationIntentTokenService registrationIntentTokenService;
    private final ConcurrentHashMap<String, ReentrantLock> subjectLocks = new ConcurrentHashMap<>();

    public OnboardingService(
            OnboardingPersistenceService persistenceService,
            KeycloakIdentityGateway keycloakIdentityGateway,
            AuthAuditService authAuditService,
            RegistrationIntentTokenService registrationIntentTokenService) {
        this.persistenceService = persistenceService;
        this.keycloakIdentityGateway = keycloakIdentityGateway;
        this.authAuditService = authAuditService;
        this.registrationIntentTokenService = registrationIntentTokenService;
    }

    public AuthSessionDto confirmRegistrationIntent(JwtPrincipal principal, String intentToken) {
        UserRole intendedRole = registrationIntentTokenService.verify(intentToken);
        ReentrantLock lock = subjectLocks.computeIfAbsent(principal.subject(), ignored -> new ReentrantLock());
        lock.lock();
        try {
            return persistenceService.bindConfirmedIntent(principal, intendedRole);
        } finally {
            lock.unlock();
        }
    }

    public AuthSessionDto recoverRegistrationIntent(JwtPrincipal principal, UserRole intendedRole) {
        if (intendedRole == null || !intendedRole.isPublicOnboardingAllowed()) {
            throw new BadRequestException("Requested role cannot be registered publicly.");
        }
        ReentrantLock lock = subjectLocks.computeIfAbsent(principal.subject(), ignored -> new ReentrantLock());
        lock.lock();
        try {
            return persistenceService.recoverMissingIntent(principal, intendedRole);
        } finally {
            lock.unlock();
        }
    }

    public AuthSessionDto onboardCustomer(
            JwtPrincipal principal, String registrationIntentToken, CustomerOnboardingRequest request) {
        return executeOnboarding(
                principal, () -> persistenceService.prepareCustomer(principal, registrationIntentToken, request));
    }

    public AuthSessionDto onboardMechanic(
            JwtPrincipal principal, String registrationIntentToken, MechanicOnboardingRequest request) {
        validateProviderCommonDetails(request.common(), true);
        if (request.mobileServiceAvailable()
                && (request.driversLicenceNumber() == null
                        || request.driversLicenceNumber().isBlank())) {
            throw new BadRequestException("Driver's licence number is required when offering mobile roadside repairs.");
        }
        if (!request.mobileServiceAvailable()
                && (request.workshopAddress() == null
                        || request.workshopAddress().isBlank())) {
            throw new BadRequestException("Workshop address is required for garage-only mechanics.");
        }
        return executeOnboarding(
                principal, () -> persistenceService.prepareMechanic(principal, registrationIntentToken, request));
    }

    public AuthSessionDto onboardTowingProvider(
            JwtPrincipal principal, String registrationIntentToken, TowingOnboardingRequest request) {
        validateProviderCommonDetails(request.common(), true);
        return executeOnboarding(
                principal, () -> persistenceService.prepareTowingProvider(principal, registrationIntentToken, request));
    }

    public AuthSessionDto onboardFuelSupplier(
            JwtPrincipal principal, String registrationIntentToken, FuelSupplierOnboardingRequest request) {
        validateProviderCommonDetails(request.common(), false);
        return executeOnboarding(
                principal, () -> persistenceService.prepareFuelSupplier(principal, registrationIntentToken, request));
    }

    public AuthSessionDto retryPendingOnboarding(JwtPrincipal principal) {
        return executeOnboarding(principal, () -> persistenceService.prepareRetry(principal));
    }

    private AuthSessionDto executeOnboarding(
            JwtPrincipal principal, Supplier<OnboardingPersistenceService.PreparedOnboarding> preparationStep) {
        ReentrantLock lock = subjectLocks.computeIfAbsent(principal.subject(), ignored -> new ReentrantLock());
        lock.lock();
        try {
            OnboardingPersistenceService.PreparedOnboarding prepared = preparationStep.get();
            UserRole targetRole = prepared.targetRole();

            try {
                keycloakIdentityGateway.assignExclusiveBusinessRole(principal.subject(), targetRole);
            } catch (ConflictException ex) {
                authAuditService.record(
                        principal.subject(), "ROLE_SYNC_CONFLICT", targetRole.name(), "CONFLICT", ex.getMessage());
                throw ex;
            } catch (IdentitySyncException ex) {
                authAuditService.record(
                        principal.subject(), "ROLE_SYNC_FAILED", targetRole.name(), "FAILED", ex.getMessage());
                throw ex;
            }

            return persistenceService.markCompleted(principal.subject());
        } finally {
            lock.unlock();
        }
    }

    private static void validateProviderCommonDetails(ProviderCommonDetails common, boolean operatingModeRequired) {
        if (operatingModeRequired && common.operatingMode() == null) {
            throw new BadRequestException("Operating mode is required.");
        }
        if (operatingModeRequired && common.operatingMode() == OperatingMode.BUSINESS) {
            if (common.businessName() == null || common.businessName().isBlank()) {
                throw new BadRequestException("Business name is required when registering as a business.");
            }
            if (common.businessRegistrationNumber() == null
                    || common.businessRegistrationNumber().isBlank()) {
                throw new BadRequestException(
                        "Business registration number is required when registering as a business.");
            }
        }
    }
}
