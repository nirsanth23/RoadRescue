package com.roadrescue.onboarding;

import com.roadrescue.auth.AccountStatus;
import com.roadrescue.auth.AuthAuditService;
import com.roadrescue.auth.AuthSessionDto;
import com.roadrescue.auth.AuthSessionService;
import com.roadrescue.auth.CustomerProfileEntity;
import com.roadrescue.auth.CustomerProfileRepository;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.KeycloakIdentityGateway;
import com.roadrescue.auth.OnboardingStatus;
import com.roadrescue.auth.PreferredLanguage;
import com.roadrescue.auth.RegistrationIntentTokenService;
import com.roadrescue.auth.UserAccountEntity;
import com.roadrescue.auth.UserAccountRepository;
import com.roadrescue.auth.UserRole;
import com.roadrescue.common.exception.AccountSuspendedException;
import com.roadrescue.common.exception.BadRequestException;
import com.roadrescue.common.exception.ConflictException;
import com.roadrescue.common.exception.EmailNotVerifiedException;
import com.roadrescue.common.exception.NotFoundException;
import com.roadrescue.provider.ApprovalStatus;
import com.roadrescue.provider.FuelSupplierProfileEntity;
import com.roadrescue.provider.FuelSupplierProfileRepository;
import com.roadrescue.provider.MechanicProfileEntity;
import com.roadrescue.provider.MechanicProfileRepository;
import com.roadrescue.provider.OperatingMode;
import com.roadrescue.provider.ProviderType;
import com.roadrescue.provider.ServiceProviderEntity;
import com.roadrescue.provider.ServiceProviderRepository;
import com.roadrescue.provider.TowingProviderProfileEntity;
import com.roadrescue.provider.TowingProviderProfileRepository;
import java.util.Optional;
import java.util.Set;
import java.util.function.Consumer;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OnboardingPersistenceService {

    private final UserAccountRepository userAccountRepository;
    private final CustomerProfileRepository customerProfileRepository;
    private final ServiceProviderRepository serviceProviderRepository;
    private final MechanicProfileRepository mechanicProfileRepository;
    private final TowingProviderProfileRepository towingProviderProfileRepository;
    private final FuelSupplierProfileRepository fuelSupplierProfileRepository;
    private final AuthSessionService authSessionService;
    private final AuthAuditService authAuditService;
    private final KeycloakIdentityGateway keycloakIdentityGateway;
    private final RegistrationIntentTokenService registrationIntentTokenService;

    public OnboardingPersistenceService(
            UserAccountRepository userAccountRepository,
            CustomerProfileRepository customerProfileRepository,
            ServiceProviderRepository serviceProviderRepository,
            MechanicProfileRepository mechanicProfileRepository,
            TowingProviderProfileRepository towingProviderProfileRepository,
            FuelSupplierProfileRepository fuelSupplierProfileRepository,
            AuthSessionService authSessionService,
            AuthAuditService authAuditService,
            KeycloakIdentityGateway keycloakIdentityGateway,
            RegistrationIntentTokenService registrationIntentTokenService) {
        this.userAccountRepository = userAccountRepository;
        this.customerProfileRepository = customerProfileRepository;
        this.serviceProviderRepository = serviceProviderRepository;
        this.mechanicProfileRepository = mechanicProfileRepository;
        this.towingProviderProfileRepository = towingProviderProfileRepository;
        this.fuelSupplierProfileRepository = fuelSupplierProfileRepository;
        this.authSessionService = authSessionService;
        this.authAuditService = authAuditService;
        this.keycloakIdentityGateway = keycloakIdentityGateway;
        this.registrationIntentTokenService = registrationIntentTokenService;
    }

    @Transactional
    public AuthSessionDto bindConfirmedIntent(JwtPrincipal principal, UserRole intendedRole) {
        return bindInitialIntent(principal, intendedRole, "REGISTRATION_INTENT_BOUND", false);
    }

    @Transactional
    public AuthSessionDto recoverMissingIntent(JwtPrincipal principal, UserRole intendedRole) {
        return bindInitialIntent(principal, intendedRole, "REGISTRATION_INTENT_RECOVERED", true);
    }

    @Transactional
    public PreparedOnboarding prepareCustomer(
            JwtPrincipal principal, String registrationIntentToken, CustomerOnboardingRequest request) {
        return prepareAccount(
                principal,
                registrationIntentToken,
                UserRole.CUSTOMER,
                request.fullName(),
                request.phoneNumber(),
                request.preferredLanguage(),
                account -> {
                    CustomerProfileEntity profile = customerProfileRepository
                            .findById(account.getId())
                            .orElseGet(() -> {
                                CustomerProfileEntity created = new CustomerProfileEntity();
                                created.setUserAccount(account);
                                return created;
                            });
                    profile.setCity(trimToNull(request.city()));
                    profile.setEmergencyContactName(trimToNull(request.emergencyContactName()));
                    profile.setEmergencyContactPhone(trimToNull(request.emergencyContactPhone()));
                    customerProfileRepository.save(profile);
                });
    }

    @Transactional
    public PreparedOnboarding prepareMechanic(
            JwtPrincipal principal, String registrationIntentToken, MechanicOnboardingRequest request) {
        return prepareProviderAccount(
                principal,
                registrationIntentToken,
                UserRole.MECHANIC,
                ProviderType.MECHANIC,
                request.common(),
                request.common().operatingMode(),
                provider -> {
                    MechanicProfileEntity mechanic = mechanicProfileRepository
                            .findById(provider.getId())
                            .orElseGet(() -> {
                                MechanicProfileEntity created = new MechanicProfileEntity();
                                created.setProvider(provider);
                                return created;
                            });
                    mechanic.setMobileServiceAvailable(request.mobileServiceAvailable());
                    mechanic.setWorkshopAddress(trimToNull(request.workshopAddress()));
                    mechanic.setTradeCertificateNumber(trimToNull(request.tradeCertificateNumber()));
                    mechanic.setDriversLicenceNumber(trimToNull(request.driversLicenceNumber()));
                    mechanic.setYearsOfExperience(request.yearsOfExperience());
                    Set<String> normalizedSpecs = request.specializations().stream()
                            .map(String::trim)
                            .filter(s -> !s.isEmpty())
                            .collect(Collectors.toSet());
                    mechanic.setSpecializations(normalizedSpecs);
                    mechanicProfileRepository.save(mechanic);
                });
    }

    @Transactional
    public PreparedOnboarding prepareTowingProvider(
            JwtPrincipal principal, String registrationIntentToken, TowingOnboardingRequest request) {
        return prepareProviderAccount(
                principal,
                registrationIntentToken,
                UserRole.TOWING_PROVIDER,
                ProviderType.TOWING_PROVIDER,
                request.common(),
                request.common().operatingMode(),
                provider -> {
                    TowingProviderProfileEntity towing = towingProviderProfileRepository
                            .findById(provider.getId())
                            .orElseGet(() -> {
                                TowingProviderProfileEntity created = new TowingProviderProfileEntity();
                                created.setProvider(provider);
                                return created;
                            });
                    towing.setVehicleRegistrationNumber(
                            request.vehicleRegistrationNumber().trim());
                    towing.setTowTruckType(request.towTruckType());
                    towing.setCommercialDriverLicenceNumber(
                            request.commercialDriverLicenceNumber().trim());
                    towing.setCarrierPermitNumber(request.carrierPermitNumber().trim());
                    towing.setMaxLoadTonnes(request.maxLoadTonnes());
                    towingProviderProfileRepository.save(towing);
                });
    }

    @Transactional
    public PreparedOnboarding prepareFuelSupplier(
            JwtPrincipal principal, String registrationIntentToken, FuelSupplierOnboardingRequest request) {
        return prepareProviderAccount(
                principal,
                registrationIntentToken,
                UserRole.FUEL_SUPPLIER,
                ProviderType.FUEL_SUPPLIER,
                request.common(),
                null,
                provider -> {
                    FuelSupplierProfileEntity fuel = fuelSupplierProfileRepository
                            .findById(provider.getId())
                            .orElseGet(() -> {
                                FuelSupplierProfileEntity created = new FuelSupplierProfileEntity();
                                created.setProvider(provider);
                                return created;
                            });
                    fuel.setFuelStationAffiliation(trimToNull(request.fuelStationAffiliation()));
                    fuel.setDeliveryVehicleRegistration(
                            request.deliveryVehicleRegistration().trim());
                    fuel.setFuelTransportPermitNumber(
                            request.fuelTransportPermitNumber().trim());
                    fuel.setDriversLicenceNumber(request.driversLicenceNumber().trim());
                    fuel.setSupportedFuelTypes(request.supportedFuelTypes());
                    fuelSupplierProfileRepository.save(fuel);
                });
    }

    @Transactional
    public PreparedOnboarding prepareRetry(JwtPrincipal principal) {
        if (!principal.emailVerified()) {
            throw new EmailNotVerifiedException();
        }
        userAccountRepository.acquireSubjectLock(principal.subject());
        UserAccountEntity account = userAccountRepository
                .findByKeycloakSubject(principal.subject())
                .orElseThrow(() -> new NotFoundException("No onboarding profile found to recover."));
        if (account.getAccountStatus() == AccountStatus.SUSPENDED) {
            throw new AccountSuspendedException(account.getStatusReason());
        }
        if (!account.getPrimaryRole().isPublicOnboardingAllowed()) {
            throw new BadRequestException("Administrator accounts do not support onboarding recovery.");
        }
        if (account.getOnboardingStatus() == OnboardingStatus.INTENT_BOUND) {
            throw new BadRequestException(
                    "PROFILE_ONBOARDING_REQUIRED",
                    "Complete your profile onboarding form before completing role synchronization.");
        }
        return new PreparedOnboarding(
                account.getPrimaryRole(), account.getOnboardingStatus() == OnboardingStatus.COMPLETED);
    }

    @Transactional
    public AuthSessionDto markCompleted(String subject) {
        userAccountRepository.acquireSubjectLock(subject);
        UserAccountEntity account = userAccountRepository
                .findByKeycloakSubject(subject)
                .orElseThrow(() -> new NotFoundException("Onboarding account not found for completion."));

        if (account.getOnboardingStatus() != OnboardingStatus.COMPLETED) {
            account.setOnboardingStatus(OnboardingStatus.COMPLETED);
            account = userAccountRepository.save(account);
            authAuditService.record(
                    subject,
                    "ONBOARDING_COMPLETED",
                    account.getPrimaryRole().name(),
                    "SUCCESS",
                    "Completed PostgreSQL profile and Keycloak role synchronization.");
        }

        ServiceProviderEntity provider = account.getPrimaryRole().isProvider()
                ? serviceProviderRepository.findByUserAccountId(account.getId()).orElse(null)
                : null;
        return authSessionService.buildSessionDto(account, provider);
    }

    private AuthSessionDto bindInitialIntent(
            JwtPrincipal principal, UserRole intendedRole, String auditEventType, boolean rejectExistingAccount) {
        if (!principal.emailVerified()) {
            throw new EmailNotVerifiedException();
        }
        if (intendedRole == null || !intendedRole.isPublicOnboardingAllowed()) {
            throw new BadRequestException("Requested role cannot be registered publicly.");
        }

        userAccountRepository.acquireSubjectLock(principal.subject());

        if (userAccountRepository.existsByEmailIgnoreCaseAndKeycloakSubjectNot(
                principal.email(), principal.subject())) {
            throw new ConflictException(
                    "EMAIL_ALREADY_REGISTERED", "An account with this email address already exists.");
        }

        Optional<UserAccountEntity> existingOpt = userAccountRepository.findByKeycloakSubject(principal.subject());
        if (existingOpt.isPresent()) {
            UserAccountEntity existing = existingOpt.get();
            if (existing.getAccountStatus() == AccountStatus.SUSPENDED) {
                throw new AccountSuspendedException(existing.getStatusReason());
            }
            if (rejectExistingAccount || existing.getPrimaryRole() != intendedRole) {
                throw new ConflictException(
                        "ROLE_CONFLICT",
                        "Account registration track is already locked as " + existing.getPrimaryRole() + ".");
            }
            ServiceProviderEntity provider = existing.getPrimaryRole().isProvider()
                    ? serviceProviderRepository
                            .findByUserAccountId(existing.getId())
                            .orElse(null)
                    : null;
            return authSessionService.buildSessionDto(existing, provider);
        }

        assertNoConflictingKeycloakRole(principal, intendedRole);

        UserAccountEntity account = new UserAccountEntity();
        account.setKeycloakSubject(principal.subject());
        account.setEmail(principal.email());
        account.setEmailVerified(true);
        account.setFullName(resolveInitialFullName(principal));
        account.setPreferredLanguage(PreferredLanguage.EN);
        account.setPrimaryRole(intendedRole);
        account.setOnboardingStatus(OnboardingStatus.INTENT_BOUND);

        UserAccountEntity saved = userAccountRepository.save(account);
        authAuditService.record(
                principal.subject(),
                auditEventType,
                intendedRole.name(),
                "SUCCESS",
                "Bound registration portal track prior to onboarding profile submission.");
        return authSessionService.buildSessionDto(saved, null);
    }

    private PreparedOnboarding prepareProviderAccount(
            JwtPrincipal principal,
            String registrationIntentToken,
            UserRole targetRole,
            ProviderType providerType,
            ProviderCommonDetails common,
            OperatingMode operatingMode,
            Consumer<ServiceProviderEntity> subtypeWriter) {
        return prepareAccount(
                principal,
                registrationIntentToken,
                targetRole,
                common.fullName(),
                common.phoneNumber(),
                common.preferredLanguage(),
                account -> {
                    ServiceProviderEntity provider = serviceProviderRepository
                            .findByUserAccountId(account.getId())
                            .orElseGet(() -> {
                                ServiceProviderEntity created = new ServiceProviderEntity();
                                created.setUserAccount(account);
                                created.setApprovalStatus(ApprovalStatus.PENDING_APPROVAL);
                                created.setIdentityVerified(false);
                                created.setLicenceVerified(false);
                                return created;
                            });
                    provider.setProviderType(providerType);
                    provider.setOperatingMode(operatingMode);
                    provider.setDisplayName(common.displayName().trim());
                    provider.setBusinessName(operatingMode == null ? null : trimToNull(common.businessName()));
                    provider.setBusinessRegistrationNumber(
                            operatingMode == null ? null : trimToNull(common.businessRegistrationNumber()));
                    provider.setNationalIdNumber(common.nationalIdNumber().trim());
                    provider.setServiceCity(common.serviceCity().trim());
                    provider.setServiceDistrict(common.serviceDistrict().trim());
                    provider.setServiceRadiusKm(common.serviceRadiusKm());
                    provider.setSupportedVehicleCategories(common.supportedVehicleCategories());
                    ServiceProviderEntity savedProvider = serviceProviderRepository.save(provider);
                    subtypeWriter.accept(savedProvider);
                });
    }

    private PreparedOnboarding prepareAccount(
            JwtPrincipal principal,
            String registrationIntentToken,
            UserRole targetRole,
            String fullName,
            String phoneNumber,
            PreferredLanguage preferredLanguage,
            Consumer<UserAccountEntity> profileWriter) {
        if (!principal.emailVerified()) {
            throw new EmailNotVerifiedException();
        }
        if (targetRole == null || !targetRole.isPublicOnboardingAllowed()) {
            throw new BadRequestException("Requested role cannot be registered publicly.");
        }

        userAccountRepository.acquireSubjectLock(principal.subject());

        if (userAccountRepository.existsByEmailIgnoreCaseAndKeycloakSubjectNot(
                principal.email(), principal.subject())) {
            throw new ConflictException(
                    "EMAIL_ALREADY_REGISTERED", "An account with this email address already exists.");
        }

        assertNoConflictingKeycloakRole(principal, targetRole);

        Optional<UserAccountEntity> existingOpt = userAccountRepository.findByKeycloakSubject(principal.subject());
        if (existingOpt.isPresent()) {
            UserAccountEntity existing = existingOpt.get();
            if (existing.getAccountStatus() == AccountStatus.SUSPENDED) {
                throw new AccountSuspendedException(existing.getStatusReason());
            }
            if (existing.getPrimaryRole() != targetRole) {
                throw new ConflictException(
                        "ROLE_CONFLICT", "Account is already registered as " + existing.getPrimaryRole() + ".");
            }
            if (existing.getOnboardingStatus() == OnboardingStatus.COMPLETED) {
                return new PreparedOnboarding(targetRole, true);
            }
            existing.setFullName(fullName.trim());
            existing.setPhoneNumber(phoneNumber.trim());
            existing.setPreferredLanguage(preferredLanguage);
            existing.setEmailVerified(true);
            existing.setOnboardingStatus(OnboardingStatus.ROLE_SYNC_PENDING);
            UserAccountEntity updated = userAccountRepository.save(existing);
            profileWriter.accept(updated);
            return new PreparedOnboarding(targetRole, false);
        }

        if (registrationIntentToken == null || registrationIntentToken.isBlank()) {
            throw new BadRequestException(
                    "REGISTRATION_INTENT_REQUIRED",
                    "Confirm your registration portal track before completing profile onboarding.");
        }
        UserRole tokenRole = registrationIntentTokenService.verify(registrationIntentToken);
        if (tokenRole != targetRole) {
            throw new ConflictException(
                    "ROLE_CONFLICT", "Account registration intent does not match " + targetRole + ".");
        }

        UserAccountEntity account = new UserAccountEntity();
        account.setKeycloakSubject(principal.subject());
        account.setEmail(principal.email());
        account.setEmailVerified(true);
        account.setFullName(fullName.trim());
        account.setPhoneNumber(phoneNumber.trim());
        account.setPreferredLanguage(preferredLanguage);
        account.setPrimaryRole(targetRole);
        account.setOnboardingStatus(OnboardingStatus.ROLE_SYNC_PENDING);

        UserAccountEntity saved = userAccountRepository.save(account);
        profileWriter.accept(saved);
        authAuditService.record(
                principal.subject(),
                "ONBOARDING_PROFILE_SAVED",
                targetRole.name(),
                "PENDING",
                "Saved PostgreSQL onboarding profile prior to Keycloak role sync.");
        return new PreparedOnboarding(targetRole, false);
    }

    private void assertNoConflictingKeycloakRole(JwtPrincipal principal, UserRole targetRole) {
        boolean hasOtherTokenRole = principal.tokenRoles().stream().anyMatch(role -> role != targetRole);
        if (hasOtherTokenRole) {
            throw new ConflictException("ROLE_CONFLICT", "Account already holds a different RoadRescue role.");
        }
        Set<UserRole> assignedRoles = keycloakIdentityGateway.getAssignedBusinessRoles(principal.subject());
        if (assignedRoles != null && assignedRoles.stream().anyMatch(role -> role != targetRole)) {
            throw new ConflictException("ROLE_CONFLICT", "Account already holds a different RoadRescue role.");
        }
    }

    private static String resolveInitialFullName(JwtPrincipal principal) {
        String candidate = principal.fullName() != null && !principal.fullName().isBlank()
                ? principal.fullName().trim()
                : principal.email().trim();
        return candidate.length() > 150 ? candidate.substring(0, 150) : candidate;
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public record PreparedOnboarding(UserRole targetRole, boolean alreadyCompleted) {}
}
