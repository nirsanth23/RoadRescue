package com.roadrescue.onboarding;

import com.roadrescue.auth.AuthAuditService;
import com.roadrescue.auth.AuthSessionDto;
import com.roadrescue.auth.AuthSessionService;
import com.roadrescue.auth.CustomerProfileEntity;
import com.roadrescue.auth.CustomerProfileRepository;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.OnboardingStatus;
import com.roadrescue.auth.PreferredLanguage;
import com.roadrescue.auth.UserAccountEntity;
import com.roadrescue.auth.UserAccountRepository;
import com.roadrescue.auth.UserRole;
import com.roadrescue.common.exception.BadRequestException;
import com.roadrescue.common.exception.ConflictException;
import com.roadrescue.common.exception.EmailNotVerifiedException;
import com.roadrescue.common.exception.NotFoundException;
import com.roadrescue.provider.ApprovalStatus;
import com.roadrescue.provider.FuelSupplierProfileEntity;
import com.roadrescue.provider.FuelSupplierProfileRepository;
import com.roadrescue.provider.MechanicProfileEntity;
import com.roadrescue.provider.MechanicProfileRepository;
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

    public OnboardingPersistenceService(
            UserAccountRepository userAccountRepository,
            CustomerProfileRepository customerProfileRepository,
            ServiceProviderRepository serviceProviderRepository,
            MechanicProfileRepository mechanicProfileRepository,
            TowingProviderProfileRepository towingProviderProfileRepository,
            FuelSupplierProfileRepository fuelSupplierProfileRepository,
            AuthSessionService authSessionService,
            AuthAuditService authAuditService) {
        this.userAccountRepository = userAccountRepository;
        this.customerProfileRepository = customerProfileRepository;
        this.serviceProviderRepository = serviceProviderRepository;
        this.mechanicProfileRepository = mechanicProfileRepository;
        this.towingProviderProfileRepository = towingProviderProfileRepository;
        this.fuelSupplierProfileRepository = fuelSupplierProfileRepository;
        this.authSessionService = authSessionService;
        this.authAuditService = authAuditService;
    }

    @Transactional
    public PreparedOnboarding prepareCustomer(JwtPrincipal principal, CustomerOnboardingRequest request) {
        return prepareAccount(
                principal,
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
                    profile.setDefaultVehicleCategory(request.defaultVehicleCategory());
                    customerProfileRepository.save(profile);
                });
    }

    @Transactional
    public PreparedOnboarding prepareMechanic(JwtPrincipal principal, MechanicOnboardingRequest request) {
        return prepareProviderAccount(
                principal, UserRole.MECHANIC, ProviderType.MECHANIC, request.common(), provider -> {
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
    public PreparedOnboarding prepareTowingProvider(JwtPrincipal principal, TowingOnboardingRequest request) {
        return prepareProviderAccount(
                principal, UserRole.TOWING_PROVIDER, ProviderType.TOWING_PROVIDER, request.common(), provider -> {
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
    public PreparedOnboarding prepareFuelSupplier(JwtPrincipal principal, FuelSupplierOnboardingRequest request) {
        return prepareProviderAccount(
                principal, UserRole.FUEL_SUPPLIER, ProviderType.FUEL_SUPPLIER, request.common(), provider -> {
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
                    fuel.setMaxContainerLitres(request.maxContainerLitres());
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
        if (!account.getPrimaryRole().isPublicOnboardingAllowed()) {
            throw new BadRequestException("Administrator accounts do not support onboarding recovery.");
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

    private PreparedOnboarding prepareProviderAccount(
            JwtPrincipal principal,
            UserRole targetRole,
            ProviderType providerType,
            ProviderCommonDetails common,
            Consumer<ServiceProviderEntity> subtypeWriter) {
        return prepareAccount(
                principal, targetRole, common.fullName(), common.phoneNumber(), common.preferredLanguage(), account -> {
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
                    provider.setOperatingMode(common.operatingMode());
                    provider.setDisplayName(common.displayName().trim());
                    provider.setBusinessName(trimToNull(common.businessName()));
                    provider.setBusinessRegistrationNumber(trimToNull(common.businessRegistrationNumber()));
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

        boolean hasOtherTokenRole = principal.tokenRoles().stream().anyMatch(role -> role != targetRole);
        if (hasOtherTokenRole) {
            throw new ConflictException("ROLE_CONFLICT", "Account already holds a different RoadRescue role.");
        }

        Optional<UserAccountEntity> existingOpt = userAccountRepository.findByKeycloakSubject(principal.subject());
        if (existingOpt.isPresent()) {
            UserAccountEntity existing = existingOpt.get();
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
            UserAccountEntity updated = userAccountRepository.save(existing);
            profileWriter.accept(updated);
            return new PreparedOnboarding(targetRole, false);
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

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public record PreparedOnboarding(UserRole targetRole, boolean alreadyCompleted) {}
}
