package com.roadrescue.admin.provider;

import com.roadrescue.admin.account.AccountSuspensionPersistenceService;
import com.roadrescue.admin.account.AccountSuspensionService;
import com.roadrescue.admin.audit.AdminAuditOutcome;
import com.roadrescue.admin.audit.AdminAuditService;
import com.roadrescue.auth.AccountStatus;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.KeycloakSyncStatus;
import com.roadrescue.auth.PreferredLanguage;
import com.roadrescue.auth.VehicleCategory;
import com.roadrescue.common.exception.BadRequestException;
import com.roadrescue.common.exception.ConflictException;
import com.roadrescue.common.exception.NotFoundException;
import com.roadrescue.common.exception.OptimisticConflictException;
import com.roadrescue.provider.ApprovalStatus;
import com.roadrescue.provider.FuelSupplierProfileEntity;
import com.roadrescue.provider.FuelSupplierProfileRepository;
import com.roadrescue.provider.FuelType;
import com.roadrescue.provider.MechanicProfileEntity;
import com.roadrescue.provider.MechanicProfileRepository;
import com.roadrescue.provider.OperatingMode;
import com.roadrescue.provider.ProviderType;
import com.roadrescue.provider.ServiceProviderEntity;
import com.roadrescue.provider.ServiceProviderRepository;
import com.roadrescue.provider.TowTruckType;
import com.roadrescue.provider.TowingProviderProfileEntity;
import com.roadrescue.provider.TowingProviderProfileRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProviderVerificationService {

    private final ServiceProviderRepository serviceProviderRepository;
    private final MechanicProfileRepository mechanicProfileRepository;
    private final TowingProviderProfileRepository towingProviderProfileRepository;
    private final FuelSupplierProfileRepository fuelSupplierProfileRepository;
    private final ProviderVerificationItemRepository verificationItemRepository;
    private final ProviderChecklistPolicy checklistPolicy;
    private final AdminAuditService auditService;
    private final AccountSuspensionService accountSuspensionService;

    public ProviderVerificationService(
            ServiceProviderRepository serviceProviderRepository,
            MechanicProfileRepository mechanicProfileRepository,
            TowingProviderProfileRepository towingProviderProfileRepository,
            FuelSupplierProfileRepository fuelSupplierProfileRepository,
            ProviderVerificationItemRepository verificationItemRepository,
            ProviderChecklistPolicy checklistPolicy,
            AdminAuditService auditService,
            AccountSuspensionService accountSuspensionService) {
        this.serviceProviderRepository = serviceProviderRepository;
        this.mechanicProfileRepository = mechanicProfileRepository;
        this.towingProviderProfileRepository = towingProviderProfileRepository;
        this.fuelSupplierProfileRepository = fuelSupplierProfileRepository;
        this.verificationItemRepository = verificationItemRepository;
        this.checklistPolicy = checklistPolicy;
        this.auditService = auditService;
        this.accountSuspensionService = accountSuspensionService;
    }

    @Transactional(readOnly = true)
    public Page<AdminProviderSummaryDto> listProviders(
            ProviderType providerType,
            ApprovalStatus approvalStatus,
            OperatingMode operatingMode,
            KeycloakSyncStatus syncStatus,
            String query,
            int page,
            int size) {
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        String search = query == null || query.isBlank() ? null : query.trim();
        return serviceProviderRepository
                .searchProviders(providerType, approvalStatus, operatingMode, syncStatus, search, pageable)
                .map(AdminProviderSummaryDto::from);
    }

    @Transactional
    public AdminProviderDetailDto getProviderDetail(UUID providerId) {
        ServiceProviderEntity provider = loadProvider(providerId);
        MechanicProfileEntity mechanic =
                mechanicProfileRepository.findById(providerId).orElse(null);
        TowingProviderProfileEntity towing =
                towingProviderProfileRepository.findById(providerId).orElse(null);
        FuelSupplierProfileEntity fuel =
                fuelSupplierProfileRepository.findById(providerId).orElse(null);
        List<ChecklistItemDto> checklist = reconcileAndBuildChecklist(provider, mechanic);
        return AdminProviderDetailDto.from(provider, mechanic, towing, fuel, checklist);
    }

    @Transactional
    public AdminProviderDetailDto updateVerificationChecklist(
            JwtPrincipal actor, UUID providerId, UpdateChecklistRequest request) {
        ServiceProviderEntity provider = loadProvider(providerId);
        assertVersionMatches(actor, provider, request.version(), "PROVIDER_VERIFICATION_UPDATE_CONFLICT");

        MechanicProfileEntity mechanic =
                mechanicProfileRepository.findById(providerId).orElse(null);
        List<ProviderChecklistPolicy.ChecklistRule> rules = checklistPolicy.resolveChecklistRules(provider, mechanic);
        Map<ProviderVerificationCheckCode, ProviderChecklistPolicy.ChecklistRule> ruleByCode = rules.stream()
                .collect(Collectors.toMap(ProviderChecklistPolicy.ChecklistRule::checkCode, Function.identity()));

        Map<ProviderVerificationCheckCode, ProviderVerificationItemEntity> itemsByCode =
                ensurePersistedItems(provider, rules);

        Map<String, Object> beforeState = providerSnapshot(provider, itemsByCode);

        for (ChecklistItemUpdate itemUpdate : request.items()) {
            ProviderChecklistPolicy.ChecklistRule rule = ruleByCode.get(itemUpdate.checkCode());
            if (rule == null) {
                auditService.recordDetachedOutcome(
                        actor,
                        "PROVIDER_VERIFICATION_UPDATE_REJECTED",
                        "SERVICE_PROVIDER",
                        providerId.toString(),
                        AdminAuditOutcome.FAILED,
                        "Rejected unsupported verification check for " + provider.getProviderType() + ".",
                        beforeState,
                        null,
                        "Unsupported check code: " + itemUpdate.checkCode());
                throw new BadRequestException("Verification check " + itemUpdate.checkCode() + " does not belong to "
                        + provider.getProviderType() + ".");
            }
            if (!rule.applicable() && itemUpdate.verified()) {
                throw new BadRequestException(
                        "Check " + itemUpdate.checkCode() + " is not applicable to this provider profile.");
            }
            ProviderVerificationItemEntity item = itemsByCode.get(itemUpdate.checkCode());
            item.setApplicable(rule.applicable());
            item.setVerified(rule.applicable() && itemUpdate.verified());
            item.setNotes(trimToNull(itemUpdate.notes()));
            item.setVerifiedBySubject(item.isVerified() ? actor.subject() : null);
            item.setVerifiedAt(item.isVerified() ? Instant.now() : null);
            verificationItemRepository.save(item);
        }

        recalculateVerificationFlags(provider, rules, itemsByCode);
        if (request.verificationNotes() != null) {
            provider.setVerificationNotes(trimToNull(request.verificationNotes()));
        }
        provider.setReviewedAt(Instant.now());
        provider.setReviewedBySubject(actor.subject());
        ServiceProviderEntity saved = serviceProviderRepository.saveAndFlush(provider);

        Map<String, Object> afterState = providerSnapshot(saved, itemsByCode);
        auditService.recordSuccess(
                actor,
                "PROVIDER_VERIFICATION_UPDATED",
                "SERVICE_PROVIDER",
                saved.getId().toString(),
                "Updated verification checklist for " + saved.getDisplayName() + ".",
                beforeState,
                afterState);

        return getProviderDetail(saved.getId());
    }

    @Transactional
    public AdminProviderDetailDto approveProvider(JwtPrincipal actor, UUID providerId, DecisionRequest request) {
        ServiceProviderEntity provider = loadProvider(providerId);
        assertVersionMatches(actor, provider, request.version(), "PROVIDER_APPROVE_CONFLICT");

        if (provider.getApprovalStatus() == ApprovalStatus.APPROVED) {
            auditService.recordDetachedOutcome(
                    actor,
                    "PROVIDER_APPROVE_REJECTED",
                    "SERVICE_PROVIDER",
                    providerId.toString(),
                    AdminAuditOutcome.FAILED,
                    "Rejected duplicate approval attempt.",
                    null,
                    null,
                    "Provider is already APPROVED.");
            throw new ConflictException("INVALID_STATE_TRANSITION", "Provider is already approved.");
        }

        if (provider.getUserAccount().getAccountStatus() == AccountStatus.SUSPENDED) {
            auditService.recordDetachedOutcome(
                    actor,
                    "PROVIDER_APPROVE_BLOCKED_SUSPENDED_ACCOUNT",
                    "SERVICE_PROVIDER",
                    providerId.toString(),
                    AdminAuditOutcome.FAILED,
                    "Blocked provider approval because underlying user account is suspended.",
                    null,
                    null,
                    "Reactivate the user account before approving provider operations.");
            throw new ConflictException(
                    "ACCOUNT_SUSPENDED",
                    "Underlying user account is suspended. Reactivate the user account before approving provider operations.");
        }

        MechanicProfileEntity mechanic =
                mechanicProfileRepository.findById(providerId).orElse(null);
        List<ProviderChecklistPolicy.ChecklistRule> rules = checklistPolicy.resolveChecklistRules(provider, mechanic);
        Map<ProviderVerificationCheckCode, ProviderVerificationItemEntity> items =
                ensurePersistedItems(provider, rules);
        recalculateVerificationFlags(provider, rules, items);

        if (!provider.isIdentityVerified() || !provider.isLicenceVerified()) {
            List<String> missing = rules.stream()
                    .filter(ProviderChecklistPolicy.ChecklistRule::mandatoryForApproval)
                    .filter(rule -> !items.get(rule.checkCode()).isVerified())
                    .map(rule -> rule.checkCode().label())
                    .toList();
            String message = "All mandatory verification checks must be completed before approval: "
                    + String.join(", ", missing);
            auditService.recordDetachedOutcome(
                    actor,
                    "PROVIDER_APPROVE_INCOMPLETE_CHECKLIST",
                    "SERVICE_PROVIDER",
                    providerId.toString(),
                    AdminAuditOutcome.FAILED,
                    "Blocked approval because mandatory verification items remain incomplete.",
                    providerSnapshot(provider, items),
                    null,
                    message);
            throw new BadRequestException("VERIFICATION_INCOMPLETE", message);
        }

        Map<String, Object> beforeState = providerSnapshot(provider, items);
        provider.setApprovalStatus(ApprovalStatus.APPROVED);
        provider.setRejectionReason(null);
        if (request.notes() != null) {
            provider.setVerificationNotes(trimToNull(request.notes()));
        }
        provider.setReviewedAt(Instant.now());
        provider.setReviewedBySubject(actor.subject());
        ServiceProviderEntity saved = serviceProviderRepository.saveAndFlush(provider);

        auditService.recordSuccess(
                actor,
                "PROVIDER_APPROVED",
                "SERVICE_PROVIDER",
                saved.getId().toString(),
                "Approved " + saved.getProviderType() + " provider " + saved.getDisplayName() + ".",
                beforeState,
                providerSnapshot(saved, items));

        return getProviderDetail(saved.getId());
    }

    @Transactional
    public AdminProviderDetailDto rejectProvider(JwtPrincipal actor, UUID providerId, DecisionRequest request) {
        if (request.reason() == null || request.reason().isBlank()) {
            throw new BadRequestException("Rejection reason is required.");
        }
        ServiceProviderEntity provider = loadProvider(providerId);
        assertVersionMatches(actor, provider, request.version(), "PROVIDER_REJECT_CONFLICT");

        if (provider.getApprovalStatus() == ApprovalStatus.REJECTED) {
            throw new ConflictException("INVALID_STATE_TRANSITION", "Provider application is already rejected.");
        }

        MechanicProfileEntity mechanic =
                mechanicProfileRepository.findById(providerId).orElse(null);
        Map<ProviderVerificationCheckCode, ProviderVerificationItemEntity> items =
                ensurePersistedItems(provider, checklistPolicy.resolveChecklistRules(provider, mechanic));
        Map<String, Object> beforeState = providerSnapshot(provider, items);

        provider.setApprovalStatus(ApprovalStatus.REJECTED);
        provider.setRejectionReason(request.reason().trim());
        if (request.notes() != null) {
            provider.setVerificationNotes(trimToNull(request.notes()));
        }
        provider.setReviewedAt(Instant.now());
        provider.setReviewedBySubject(actor.subject());
        ServiceProviderEntity saved = serviceProviderRepository.saveAndFlush(provider);

        auditService.recordSuccess(
                actor,
                "PROVIDER_REJECTED",
                "SERVICE_PROVIDER",
                saved.getId().toString(),
                "Rejected " + saved.getProviderType() + " provider " + saved.getDisplayName() + ".",
                beforeState,
                providerSnapshot(saved, items));

        return getProviderDetail(saved.getId());
    }

    @Transactional
    public AdminProviderDetailDto suspendProvider(JwtPrincipal actor, UUID providerId, DecisionRequest request) {
        if (request.reason() == null || request.reason().isBlank()) {
            throw new BadRequestException("Suspension reason is required.");
        }
        ServiceProviderEntity provider = loadProvider(providerId);
        assertVersionMatches(actor, provider, request.version(), "PROVIDER_SUSPEND_CONFLICT");

        if (provider.getApprovalStatus() == ApprovalStatus.SUSPENDED) {
            throw new ConflictException("INVALID_STATE_TRANSITION", "Provider profile is already suspended.");
        }
        if (provider.getApprovalStatus() == ApprovalStatus.REJECTED) {
            throw new ConflictException(
                    "INVALID_STATE_TRANSITION", "Rejected provider applications cannot be suspended.");
        }

        MechanicProfileEntity mechanic =
                mechanicProfileRepository.findById(providerId).orElse(null);
        Map<ProviderVerificationCheckCode, ProviderVerificationItemEntity> items =
                ensurePersistedItems(provider, checklistPolicy.resolveChecklistRules(provider, mechanic));
        Map<String, Object> beforeState = providerSnapshot(provider, items);

        provider.setApprovalStatus(ApprovalStatus.SUSPENDED);
        provider.setRejectionReason(request.reason().trim());
        if (request.notes() != null) {
            provider.setVerificationNotes(trimToNull(request.notes()));
        }
        provider.setReviewedAt(Instant.now());
        provider.setReviewedBySubject(actor.subject());
        ServiceProviderEntity saved = serviceProviderRepository.saveAndFlush(provider);

        auditService.recordSuccess(
                actor,
                "PROVIDER_SUSPENDED",
                "SERVICE_PROVIDER",
                saved.getId().toString(),
                "Suspended provider service operations for " + saved.getDisplayName() + ".",
                beforeState,
                providerSnapshot(saved, items));

        return getProviderDetail(saved.getId());
    }

    @Transactional
    public AdminProviderDetailDto reactivateProvider(JwtPrincipal actor, UUID providerId, DecisionRequest request) {
        ServiceProviderEntity provider = loadProvider(providerId);
        assertVersionMatches(actor, provider, request.version(), "PROVIDER_REACTIVATE_CONFLICT");

        if (provider.getApprovalStatus() != ApprovalStatus.SUSPENDED) {
            throw new ConflictException(
                    "INVALID_STATE_TRANSITION", "Only suspended provider profiles can be reactivated.");
        }
        if (provider.getUserAccount().getAccountStatus() == AccountStatus.SUSPENDED) {
            auditService.recordDetachedOutcome(
                    actor,
                    "PROVIDER_REACTIVATE_BLOCKED_SUSPENDED_ACCOUNT",
                    "SERVICE_PROVIDER",
                    providerId.toString(),
                    AdminAuditOutcome.FAILED,
                    "Blocked provider reactivation because underlying user account is suspended.",
                    null,
                    null,
                    "Reactivate user account separately first.");
            throw new ConflictException(
                    "ACCOUNT_SUSPENDED",
                    "Underlying user account is independently suspended. Reactivate the user account before reactivating provider status.");
        }

        MechanicProfileEntity mechanic =
                mechanicProfileRepository.findById(providerId).orElse(null);
        List<ProviderChecklistPolicy.ChecklistRule> rules = checklistPolicy.resolveChecklistRules(provider, mechanic);
        Map<ProviderVerificationCheckCode, ProviderVerificationItemEntity> items =
                ensurePersistedItems(provider, rules);
        recalculateVerificationFlags(provider, rules, items);
        Map<String, Object> beforeState = providerSnapshot(provider, items);

        ApprovalStatus nextStatus = (provider.isIdentityVerified() && provider.isLicenceVerified())
                ? ApprovalStatus.APPROVED
                : ApprovalStatus.PENDING_APPROVAL;
        provider.setApprovalStatus(nextStatus);
        provider.setRejectionReason(null);
        if (request.notes() != null) {
            provider.setVerificationNotes(trimToNull(request.notes()));
        }
        provider.setReviewedAt(Instant.now());
        provider.setReviewedBySubject(actor.subject());
        ServiceProviderEntity saved = serviceProviderRepository.saveAndFlush(provider);

        auditService.recordSuccess(
                actor,
                "PROVIDER_REACTIVATED",
                "SERVICE_PROVIDER",
                saved.getId().toString(),
                "Reactivated provider " + saved.getDisplayName() + " as " + nextStatus + ".",
                beforeState,
                providerSnapshot(saved, items));

        return getProviderDetail(saved.getId());
    }

    public AccountSuspensionPersistenceService.AccountSyncSummaryDto updateProviderUserAccountStatus(
            JwtPrincipal actor, UUID providerId, AccountStatus targetStatus, String reason, Long accountVersion) {
        ServiceProviderEntity provider = loadProvider(providerId);
        return accountSuspensionService.updateAccountStatus(
                actor,
                provider.getUserAccount().getId(),
                targetStatus,
                reason,
                accountVersion,
                provider.getUserAccount().getPrimaryRole());
    }

    private ServiceProviderEntity loadProvider(UUID providerId) {
        return serviceProviderRepository
                .findById(providerId)
                .orElseThrow(() -> new NotFoundException("Service provider not found."));
    }

    private void assertVersionMatches(
            JwtPrincipal actor, ServiceProviderEntity provider, Long expectedVersion, String auditAction) {
        if (expectedVersion != null && !expectedVersion.equals(provider.getVersion())) {
            auditService.recordDetachedOutcome(
                    actor,
                    auditAction,
                    "SERVICE_PROVIDER",
                    provider.getId().toString(),
                    AdminAuditOutcome.FAILED,
                    "Optimistic version mismatch while modifying provider.",
                    null,
                    null,
                    "Expected version " + expectedVersion + " but found " + provider.getVersion());
            throw new OptimisticConflictException(
                    "Provider record was modified concurrently by another administrator. Refresh and retry.");
        }
    }

    private List<ChecklistItemDto> reconcileAndBuildChecklist(
            ServiceProviderEntity provider, MechanicProfileEntity mechanic) {
        List<ProviderChecklistPolicy.ChecklistRule> rules = checklistPolicy.resolveChecklistRules(provider, mechanic);
        Map<ProviderVerificationCheckCode, ProviderVerificationItemEntity> existing =
                verificationItemRepository.findByProviderIdOrderByCheckCodeAsc(provider.getId()).stream()
                        .collect(Collectors.toMap(ProviderVerificationItemEntity::getCheckCode, Function.identity()));
        return rules.stream()
                .map(rule -> {
                    ProviderVerificationItemEntity item = existing.get(rule.checkCode());
                    return new ChecklistItemDto(
                            rule.checkCode(),
                            rule.checkCode().label(),
                            rule.applicable(),
                            rule.mandatoryForApproval(),
                            item != null && rule.applicable() && item.isVerified(),
                            rule.guidance(),
                            item != null ? item.getNotes() : null,
                            item != null ? item.getVerifiedAt() : null,
                            item != null ? item.getVerifiedBySubject() : null);
                })
                .toList();
    }

    private Map<ProviderVerificationCheckCode, ProviderVerificationItemEntity> ensurePersistedItems(
            ServiceProviderEntity provider, List<ProviderChecklistPolicy.ChecklistRule> rules) {
        Map<ProviderVerificationCheckCode, ProviderVerificationItemEntity> existing =
                verificationItemRepository.findByProviderIdOrderByCheckCodeAsc(provider.getId()).stream()
                        .collect(Collectors.toMap(
                                ProviderVerificationItemEntity::getCheckCode, Function.identity(), (a, b) -> a));

        Map<ProviderVerificationCheckCode, ProviderVerificationItemEntity> result = new LinkedHashMap<>();
        for (ProviderChecklistPolicy.ChecklistRule rule : rules) {
            ProviderVerificationItemEntity item = existing.get(rule.checkCode());
            if (item == null) {
                item = new ProviderVerificationItemEntity();
                item.setProvider(provider);
                item.setCheckCode(rule.checkCode());
                item.setApplicable(rule.applicable());
                item.setVerified(false);
                item = verificationItemRepository.save(item);
            } else if (item.isApplicable() != rule.applicable()) {
                item.setApplicable(rule.applicable());
                if (!rule.applicable()) {
                    item.setVerified(false);
                }
                item = verificationItemRepository.save(item);
            }
            result.put(rule.checkCode(), item);
        }
        return result;
    }

    private static void recalculateVerificationFlags(
            ServiceProviderEntity provider,
            List<ProviderChecklistPolicy.ChecklistRule> rules,
            Map<ProviderVerificationCheckCode, ProviderVerificationItemEntity> items) {
        boolean identityVerified = rules.stream()
                .filter(r -> r.checkCode().isIdentityCheck() && r.mandatoryForApproval())
                .allMatch(r -> items.get(r.checkCode()).isVerified());
        boolean licenceVerified = rules.stream()
                .filter(r -> !r.checkCode().isIdentityCheck() && r.mandatoryForApproval())
                .allMatch(r -> items.get(r.checkCode()).isVerified());
        provider.setIdentityVerified(identityVerified);
        provider.setLicenceVerified(licenceVerified);
    }

    private static Map<String, Object> providerSnapshot(
            ServiceProviderEntity provider, Map<ProviderVerificationCheckCode, ProviderVerificationItemEntity> items) {
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("approvalStatus", provider.getApprovalStatus().name());
        snapshot.put("identityVerified", provider.isIdentityVerified());
        snapshot.put("licenceVerified", provider.isLicenceVerified());
        snapshot.put(
                "accountStatus", provider.getUserAccount().getAccountStatus().name());
        snapshot.put("rejectionReason", provider.getRejectionReason());
        snapshot.put("verificationNotes", provider.getVerificationNotes());
        snapshot.put("version", provider.getVersion());
        Map<String, Boolean> checklist = new LinkedHashMap<>();
        items.forEach((code, item) -> checklist.put(code.name(), item.isVerified()));
        snapshot.put("checklist", checklist);
        return snapshot;
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public record ChecklistItemUpdate(ProviderVerificationCheckCode checkCode, boolean verified, String notes) {}

    public record UpdateChecklistRequest(List<ChecklistItemUpdate> items, String verificationNotes, Long version) {}

    public record DecisionRequest(String reason, String notes, Long version) {}

    public record ChecklistItemDto(
            ProviderVerificationCheckCode checkCode,
            String label,
            boolean applicable,
            boolean mandatoryForApproval,
            boolean verified,
            String guidance,
            String notes,
            Instant verifiedAt,
            String verifiedBySubject) {}

    public record AdminProviderSummaryDto(
            UUID providerId,
            UUID userId,
            String email,
            String fullName,
            String phoneNumber,
            ProviderType providerType,
            OperatingMode operatingMode,
            ApprovalStatus approvalStatus,
            AccountStatus accountStatus,
            KeycloakSyncStatus keycloakSyncStatus,
            String displayName,
            String businessName,
            boolean identityVerified,
            boolean licenceVerified,
            boolean canOperate,
            String serviceCity,
            String serviceDistrict,
            int serviceRadiusKm,
            Instant createdAt,
            long version) {

        static AdminProviderSummaryDto from(ServiceProviderEntity p) {
            return new AdminProviderSummaryDto(
                    p.getId(),
                    p.getUserAccount().getId(),
                    p.getUserAccount().getEmail(),
                    p.getUserAccount().getFullName(),
                    p.getUserAccount().getPhoneNumber(),
                    p.getProviderType(),
                    p.getOperatingMode(),
                    p.getApprovalStatus(),
                    p.getUserAccount().getAccountStatus(),
                    p.getUserAccount().getKeycloakSyncStatus(),
                    p.getDisplayName(),
                    p.getBusinessName(),
                    p.isIdentityVerified(),
                    p.isLicenceVerified(),
                    p.canOperate(),
                    p.getServiceCity(),
                    p.getServiceDistrict(),
                    p.getServiceRadiusKm(),
                    p.getCreatedAt(),
                    p.getVersion());
        }
    }

    public record MechanicDetailsDto(
            boolean mobileServiceAvailable,
            String workshopAddress,
            String tradeCertificateNumber,
            String driversLicenceNumber,
            int yearsOfExperience,
            Set<String> specializations) {}

    public record TowingDetailsDto(
            String vehicleRegistrationNumber,
            TowTruckType towTruckType,
            String commercialDriverLicenceNumber,
            String carrierPermitNumber,
            BigDecimal maxLoadTonnes) {}

    public record FuelSupplierDetailsDto(
            String fuelStationAffiliation,
            String deliveryVehicleRegistration,
            String fuelTransportPermitNumber,
            String driversLicenceNumber,
            Integer maxContainerLitres,
            Set<FuelType> supportedFuelTypes) {}

    public record AdminProviderDetailDto(
            UUID providerId,
            UUID userId,
            String email,
            boolean emailVerified,
            String fullName,
            String phoneNumber,
            PreferredLanguage preferredLanguage,
            AccountStatus accountStatus,
            KeycloakSyncStatus keycloakSyncStatus,
            String accountStatusReason,
            String syncErrorDetail,
            long accountVersion,
            ProviderType providerType,
            OperatingMode operatingMode,
            ApprovalStatus approvalStatus,
            String displayName,
            String businessName,
            String businessRegistrationNumber,
            String nationalIdNumber,
            boolean identityVerified,
            boolean licenceVerified,
            boolean canOperate,
            String serviceCity,
            String serviceDistrict,
            int serviceRadiusKm,
            Set<VehicleCategory> supportedVehicleCategories,
            String verificationNotes,
            String rejectionReason,
            Instant reviewedAt,
            String reviewedBySubject,
            Instant createdAt,
            Instant updatedAt,
            long version,
            MechanicDetailsDto mechanicDetails,
            TowingDetailsDto towingDetails,
            FuelSupplierDetailsDto fuelDetails,
            List<ChecklistItemDto> checklist) {

        static AdminProviderDetailDto from(
                ServiceProviderEntity p,
                MechanicProfileEntity mechanic,
                TowingProviderProfileEntity towing,
                FuelSupplierProfileEntity fuel,
                List<ChecklistItemDto> checklist) {
            return new AdminProviderDetailDto(
                    p.getId(),
                    p.getUserAccount().getId(),
                    p.getUserAccount().getEmail(),
                    p.getUserAccount().isEmailVerified(),
                    p.getUserAccount().getFullName(),
                    p.getUserAccount().getPhoneNumber(),
                    p.getUserAccount().getPreferredLanguage(),
                    p.getUserAccount().getAccountStatus(),
                    p.getUserAccount().getKeycloakSyncStatus(),
                    p.getUserAccount().getStatusReason(),
                    p.getUserAccount().getSyncErrorDetail(),
                    p.getUserAccount().getVersion(),
                    p.getProviderType(),
                    p.getOperatingMode(),
                    p.getApprovalStatus(),
                    p.getDisplayName(),
                    p.getBusinessName(),
                    p.getBusinessRegistrationNumber(),
                    p.getNationalIdNumber(),
                    p.isIdentityVerified(),
                    p.isLicenceVerified(),
                    p.canOperate(),
                    p.getServiceCity(),
                    p.getServiceDistrict(),
                    p.getServiceRadiusKm(),
                    p.getSupportedVehicleCategories(),
                    p.getVerificationNotes(),
                    p.getRejectionReason(),
                    p.getReviewedAt(),
                    p.getReviewedBySubject(),
                    p.getCreatedAt(),
                    p.getUpdatedAt(),
                    p.getVersion(),
                    mechanic == null
                            ? null
                            : new MechanicDetailsDto(
                                    mechanic.isMobileServiceAvailable(),
                                    mechanic.getWorkshopAddress(),
                                    mechanic.getTradeCertificateNumber(),
                                    mechanic.getDriversLicenceNumber(),
                                    mechanic.getYearsOfExperience(),
                                    mechanic.getSpecializations()),
                    towing == null
                            ? null
                            : new TowingDetailsDto(
                                    towing.getVehicleRegistrationNumber(),
                                    towing.getTowTruckType(),
                                    towing.getCommercialDriverLicenceNumber(),
                                    towing.getCarrierPermitNumber(),
                                    towing.getMaxLoadTonnes()),
                    fuel == null
                            ? null
                            : new FuelSupplierDetailsDto(
                                    fuel.getFuelStationAffiliation(),
                                    fuel.getDeliveryVehicleRegistration(),
                                    fuel.getFuelTransportPermitNumber(),
                                    fuel.getDriversLicenceNumber(),
                                    fuel.getMaxContainerLitres(),
                                    fuel.getSupportedFuelTypes()),
                    checklist);
        }
    }
}
