package com.roadrescue.admin.catalog;

import com.roadrescue.admin.audit.AdminAuditService;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.VehicleCategory;
import com.roadrescue.common.exception.BadRequestException;
import com.roadrescue.common.exception.ConflictException;
import com.roadrescue.common.exception.NotFoundException;
import com.roadrescue.common.exception.OptimisticConflictException;
import com.roadrescue.provider.TowTruckType;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminPricingService {

    private final MechanicStandardPricingRepository mechanicPricingRepository;
    private final TowingPricingRuleRepository towingPricingRepository;
    private final FuelDeliveryPricingRuleRepository fuelPricingRepository;
    private final PlatformCommissionRuleRepository commissionRuleRepository;
    private final AdminAuditService auditService;

    public AdminPricingService(
            MechanicStandardPricingRepository mechanicPricingRepository,
            TowingPricingRuleRepository towingPricingRepository,
            FuelDeliveryPricingRuleRepository fuelPricingRepository,
            PlatformCommissionRuleRepository commissionRuleRepository,
            AdminAuditService auditService) {
        this.mechanicPricingRepository = mechanicPricingRepository;
        this.towingPricingRepository = towingPricingRepository;
        this.fuelPricingRepository = fuelPricingRepository;
        this.commissionRuleRepository = commissionRuleRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<MechanicPricingDto> listMechanicPricing(
            boolean currentOnly, VehicleCategory vehicleCategory, String query) {
        return mechanicPricingRepository.search(currentOnly, vehicleCategory, trimToNull(query)).stream()
                .map(MechanicPricingDto::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<MechanicPricingDto> listMechanicPricingHistory(UUID ruleGroupId) {
        List<MechanicStandardPricingEntity> history =
                mechanicPricingRepository.findByRuleGroupIdOrderByVersionNumberDesc(ruleGroupId);
        if (history.isEmpty()) {
            throw new NotFoundException("Mechanic pricing rule group not found.");
        }
        return history.stream().map(MechanicPricingDto::from).toList();
    }

    @Transactional
    public MechanicPricingDto createMechanicPricing(JwtPrincipal actor, SaveMechanicPricingRequest request) {
        String code = normalizeCode(request.serviceCode());
        if (mechanicPricingRepository.existsByServiceCodeIgnoreCaseAndVehicleCategoryAndCurrentTrue(
                code, request.vehicleCategory())) {
            throw new ConflictException(
                    "DUPLICATE_ACTIVE_PRICING_RULE",
                    "An active standard mechanic pricing rule already exists for this service code and vehicle category.");
        }
        Instant now = Instant.now();
        MechanicStandardPricingEntity entity = new MechanicStandardPricingEntity();
        entity.setRuleGroupId(UUID.randomUUID());
        entity.setVersionNumber(1);
        entity.setServiceCode(code);
        entity.setTitle(request.title().trim());
        entity.setDescription(trimToNull(request.description()));
        entity.setVehicleCategory(request.vehicleCategory());
        entity.setFixedPrice(request.fixedPrice());
        entity.setCurrency(normalizeCurrency(request.currency()));
        entity.setEffectiveFrom(now);
        entity.setCurrent(true);
        entity.setCreatedBySubject(actor.subject());
        MechanicStandardPricingEntity saved = mechanicPricingRepository.saveAndFlush(entity);

        auditService.recordSuccess(
                actor,
                "MECHANIC_PRICING_CREATED",
                "MECHANIC_PRICING",
                saved.getRuleGroupId().toString(),
                "Created standard mechanic pricing " + saved.getServiceCode() + " (" + saved.getVehicleCategory()
                        + ").",
                null,
                mechanicSnapshot(saved));
        return MechanicPricingDto.from(saved);
    }

    @Transactional
    public MechanicPricingDto updateMechanicPricing(
            JwtPrincipal actor, UUID ruleGroupId, UpdateMechanicPricingRequest request) {
        MechanicStandardPricingEntity current = mechanicPricingRepository
                .findByRuleGroupIdAndCurrentTrue(ruleGroupId)
                .orElseThrow(() -> new NotFoundException("Active mechanic pricing rule not found."));
        verifyExpectedVersion(request.expectedVersionNumber(), current.getVersionNumber());

        Map<String, Object> before = mechanicSnapshot(current);
        Instant now = Instant.now();
        current.setCurrent(false);
        current.setEffectiveTo(now);
        mechanicPricingRepository.saveAndFlush(current);

        MechanicStandardPricingEntity next = new MechanicStandardPricingEntity();
        next.setRuleGroupId(current.getRuleGroupId());
        next.setVersionNumber(current.getVersionNumber() + 1);
        next.setServiceCode(current.getServiceCode());
        next.setVehicleCategory(current.getVehicleCategory());
        next.setTitle(request.title().trim());
        next.setDescription(trimToNull(request.description()));
        next.setFixedPrice(request.fixedPrice());
        next.setCurrency(normalizeCurrency(request.currency()));
        next.setEffectiveFrom(now);
        next.setCurrent(true);
        next.setCreatedBySubject(actor.subject());
        MechanicStandardPricingEntity saved = mechanicPricingRepository.saveAndFlush(next);

        auditService.recordSuccess(
                actor,
                "MECHANIC_PRICING_VERSIONED",
                "MECHANIC_PRICING",
                saved.getRuleGroupId().toString(),
                "Published mechanic pricing v" + saved.getVersionNumber() + " for " + saved.getServiceCode() + ".",
                before,
                mechanicSnapshot(saved));
        return MechanicPricingDto.from(saved);
    }

    @Transactional
    public MechanicPricingDto deactivateMechanicPricing(
            JwtPrincipal actor, UUID ruleGroupId, Integer expectedVersionNumber) {
        MechanicStandardPricingEntity current = mechanicPricingRepository
                .findByRuleGroupIdAndCurrentTrue(ruleGroupId)
                .orElseThrow(() -> new NotFoundException("Active mechanic pricing rule not found."));
        verifyExpectedVersion(expectedVersionNumber, current.getVersionNumber());
        Map<String, Object> before = mechanicSnapshot(current);
        current.setCurrent(false);
        current.setEffectiveTo(Instant.now());
        MechanicStandardPricingEntity saved = mechanicPricingRepository.saveAndFlush(current);

        auditService.recordSuccess(
                actor,
                "MECHANIC_PRICING_DEACTIVATED",
                "MECHANIC_PRICING",
                saved.getRuleGroupId().toString(),
                "Deactivated mechanic pricing " + saved.getServiceCode() + " v" + saved.getVersionNumber() + ".",
                before,
                mechanicSnapshot(saved));
        return MechanicPricingDto.from(saved);
    }

    @Transactional(readOnly = true)
    public List<TowingPricingDto> listTowingPricing(
            boolean currentOnly, VehicleCategory vehicleCategory, TowTruckType towTruckType) {
        return towingPricingRepository.search(currentOnly, vehicleCategory, towTruckType).stream()
                .map(TowingPricingDto::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<TowingPricingDto> listTowingPricingHistory(UUID ruleGroupId) {
        List<TowingPricingRuleEntity> history =
                towingPricingRepository.findByRuleGroupIdOrderByVersionNumberDesc(ruleGroupId);
        if (history.isEmpty()) {
            throw new NotFoundException("Towing pricing rule group not found.");
        }
        return history.stream().map(TowingPricingDto::from).toList();
    }

    @Transactional
    public TowingPricingDto createTowingPricing(JwtPrincipal actor, SaveTowingPricingRequest request) {
        if (towingPricingRepository.existsCurrentScope(request.vehicleCategory(), request.towTruckType())) {
            throw new ConflictException(
                    "DUPLICATE_ACTIVE_PRICING_RULE",
                    "An active towing pricing rule already exists for this vehicle category and truck type.");
        }
        validateTowingAmounts(request.baseCharge(), request.minimumCharge());
        Instant now = Instant.now();
        TowingPricingRuleEntity entity = new TowingPricingRuleEntity();
        entity.setRuleGroupId(UUID.randomUUID());
        entity.setVersionNumber(1);
        entity.setVehicleCategory(request.vehicleCategory());
        entity.setTowTruckType(request.towTruckType());
        entity.setTitle(request.title().trim());
        entity.setBaseCharge(request.baseCharge());
        entity.setIncludedBaseKm(request.includedBaseKm());
        entity.setPerKmRate(request.perKmRate());
        entity.setMinimumCharge(request.minimumCharge());
        entity.setCurrency(normalizeCurrency(request.currency()));
        entity.setEffectiveFrom(now);
        entity.setCurrent(true);
        entity.setCreatedBySubject(actor.subject());
        TowingPricingRuleEntity saved = towingPricingRepository.saveAndFlush(entity);

        auditService.recordSuccess(
                actor,
                "TOWING_PRICING_CREATED",
                "TOWING_PRICING",
                saved.getRuleGroupId().toString(),
                "Created towing pricing rule " + saved.getTitle() + ".",
                null,
                towingSnapshot(saved));
        return TowingPricingDto.from(saved);
    }

    @Transactional
    public TowingPricingDto updateTowingPricing(
            JwtPrincipal actor, UUID ruleGroupId, UpdateTowingPricingRequest request) {
        TowingPricingRuleEntity current = towingPricingRepository
                .findByRuleGroupIdAndCurrentTrue(ruleGroupId)
                .orElseThrow(() -> new NotFoundException("Active towing pricing rule not found."));
        verifyExpectedVersion(request.expectedVersionNumber(), current.getVersionNumber());
        validateTowingAmounts(request.baseCharge(), request.minimumCharge());

        Map<String, Object> before = towingSnapshot(current);
        Instant now = Instant.now();
        current.setCurrent(false);
        current.setEffectiveTo(now);
        towingPricingRepository.saveAndFlush(current);

        TowingPricingRuleEntity next = new TowingPricingRuleEntity();
        next.setRuleGroupId(current.getRuleGroupId());
        next.setVersionNumber(current.getVersionNumber() + 1);
        next.setVehicleCategory(current.getVehicleCategory());
        next.setTowTruckType(current.getTowTruckType());
        next.setTitle(request.title().trim());
        next.setBaseCharge(request.baseCharge());
        next.setIncludedBaseKm(request.includedBaseKm());
        next.setPerKmRate(request.perKmRate());
        next.setMinimumCharge(request.minimumCharge());
        next.setCurrency(normalizeCurrency(request.currency()));
        next.setEffectiveFrom(now);
        next.setCurrent(true);
        next.setCreatedBySubject(actor.subject());
        TowingPricingRuleEntity saved = towingPricingRepository.saveAndFlush(next);

        auditService.recordSuccess(
                actor,
                "TOWING_PRICING_VERSIONED",
                "TOWING_PRICING",
                saved.getRuleGroupId().toString(),
                "Published towing pricing rule v" + saved.getVersionNumber() + ".",
                before,
                towingSnapshot(saved));
        return TowingPricingDto.from(saved);
    }

    @Transactional
    public TowingPricingDto deactivateTowingPricing(
            JwtPrincipal actor, UUID ruleGroupId, Integer expectedVersionNumber) {
        TowingPricingRuleEntity current = towingPricingRepository
                .findByRuleGroupIdAndCurrentTrue(ruleGroupId)
                .orElseThrow(() -> new NotFoundException("Active towing pricing rule not found."));
        verifyExpectedVersion(expectedVersionNumber, current.getVersionNumber());
        Map<String, Object> before = towingSnapshot(current);
        current.setCurrent(false);
        current.setEffectiveTo(Instant.now());
        TowingPricingRuleEntity saved = towingPricingRepository.saveAndFlush(current);

        auditService.recordSuccess(
                actor,
                "TOWING_PRICING_DEACTIVATED",
                "TOWING_PRICING",
                saved.getRuleGroupId().toString(),
                "Deactivated towing pricing rule v" + saved.getVersionNumber() + ".",
                before,
                towingSnapshot(saved));
        return TowingPricingDto.from(saved);
    }

    @Transactional(readOnly = true)
    public List<FuelPricingDto> listFuelPricing(boolean currentOnly, VehicleCategory vehicleCategory) {
        return fuelPricingRepository.search(currentOnly, vehicleCategory).stream()
                .map(FuelPricingDto::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<FuelPricingDto> listFuelPricingHistory(UUID ruleGroupId) {
        List<FuelDeliveryPricingRuleEntity> history =
                fuelPricingRepository.findByRuleGroupIdOrderByVersionNumberDesc(ruleGroupId);
        if (history.isEmpty()) {
            throw new NotFoundException("Fuel delivery pricing rule group not found.");
        }
        return history.stream().map(FuelPricingDto::from).toList();
    }

    @Transactional
    public FuelPricingDto createFuelPricing(JwtPrincipal actor, SaveFuelPricingRequest request) {
        if (fuelPricingRepository.existsCurrentScope(request.vehicleCategory())) {
            throw new ConflictException(
                    "DUPLICATE_ACTIVE_PRICING_RULE",
                    "An active fuel delivery fee rule already exists for this vehicle scope.");
        }
        Instant now = Instant.now();
        FuelDeliveryPricingRuleEntity entity = new FuelDeliveryPricingRuleEntity();
        entity.setRuleGroupId(UUID.randomUUID());
        entity.setVersionNumber(1);
        entity.setVehicleCategory(request.vehicleCategory());
        entity.setTitle(request.title().trim());
        entity.setStandardDeliveryFee(request.standardDeliveryFee());
        entity.setCurrency(normalizeCurrency(request.currency()));
        entity.setNotes(trimToNull(request.notes()));
        entity.setEffectiveFrom(now);
        entity.setCurrent(true);
        entity.setCreatedBySubject(actor.subject());
        FuelDeliveryPricingRuleEntity saved = fuelPricingRepository.saveAndFlush(entity);

        auditService.recordSuccess(
                actor,
                "FUEL_PRICING_CREATED",
                "FUEL_PRICING",
                saved.getRuleGroupId().toString(),
                "Created fuel delivery fee rule " + saved.getTitle() + ".",
                null,
                fuelSnapshot(saved));
        return FuelPricingDto.from(saved);
    }

    @Transactional
    public FuelPricingDto updateFuelPricing(JwtPrincipal actor, UUID ruleGroupId, UpdateFuelPricingRequest request) {
        FuelDeliveryPricingRuleEntity current = fuelPricingRepository
                .findByRuleGroupIdAndCurrentTrue(ruleGroupId)
                .orElseThrow(() -> new NotFoundException("Active fuel delivery pricing rule not found."));
        verifyExpectedVersion(request.expectedVersionNumber(), current.getVersionNumber());

        Map<String, Object> before = fuelSnapshot(current);
        Instant now = Instant.now();
        current.setCurrent(false);
        current.setEffectiveTo(now);
        fuelPricingRepository.saveAndFlush(current);

        FuelDeliveryPricingRuleEntity next = new FuelDeliveryPricingRuleEntity();
        next.setRuleGroupId(current.getRuleGroupId());
        next.setVersionNumber(current.getVersionNumber() + 1);
        next.setVehicleCategory(current.getVehicleCategory());
        next.setTitle(request.title().trim());
        next.setStandardDeliveryFee(request.standardDeliveryFee());
        next.setCurrency(normalizeCurrency(request.currency()));
        next.setNotes(trimToNull(request.notes()));
        next.setEffectiveFrom(now);
        next.setCurrent(true);
        next.setCreatedBySubject(actor.subject());
        FuelDeliveryPricingRuleEntity saved = fuelPricingRepository.saveAndFlush(next);

        auditService.recordSuccess(
                actor,
                "FUEL_PRICING_VERSIONED",
                "FUEL_PRICING",
                saved.getRuleGroupId().toString(),
                "Published fuel delivery fee rule v" + saved.getVersionNumber() + ".",
                before,
                fuelSnapshot(saved));
        return FuelPricingDto.from(saved);
    }

    @Transactional
    public FuelPricingDto deactivateFuelPricing(JwtPrincipal actor, UUID ruleGroupId, Integer expectedVersionNumber) {
        FuelDeliveryPricingRuleEntity current = fuelPricingRepository
                .findByRuleGroupIdAndCurrentTrue(ruleGroupId)
                .orElseThrow(() -> new NotFoundException("Active fuel delivery pricing rule not found."));
        verifyExpectedVersion(expectedVersionNumber, current.getVersionNumber());
        Map<String, Object> before = fuelSnapshot(current);
        current.setCurrent(false);
        current.setEffectiveTo(Instant.now());
        FuelDeliveryPricingRuleEntity saved = fuelPricingRepository.saveAndFlush(current);

        auditService.recordSuccess(
                actor,
                "FUEL_PRICING_DEACTIVATED",
                "FUEL_PRICING",
                saved.getRuleGroupId().toString(),
                "Deactivated fuel delivery fee rule v" + saved.getVersionNumber() + ".",
                before,
                fuelSnapshot(saved));
        return FuelPricingDto.from(saved);
    }

    @Transactional(readOnly = true)
    public List<CommissionRuleDto> listCommissionRules(boolean currentOnly, CatalogEnums.ServiceType serviceType) {
        return commissionRuleRepository.search(currentOnly, serviceType).stream()
                .map(CommissionRuleDto::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<CommissionRuleDto> listCommissionHistory(UUID ruleGroupId) {
        List<PlatformCommissionRuleEntity> history =
                commissionRuleRepository.findByRuleGroupIdOrderByVersionNumberDesc(ruleGroupId);
        if (history.isEmpty()) {
            throw new NotFoundException("Commission rule group not found.");
        }
        return history.stream().map(CommissionRuleDto::from).toList();
    }

    @Transactional
    public CommissionRuleDto createCommissionRule(JwtPrincipal actor, SaveCommissionRuleRequest request) {
        validateCommissionPercentage(request.commissionPercentage());
        if (commissionRuleRepository.existsByServiceTypeAndCurrentTrue(request.serviceType())) {
            throw new ConflictException(
                    "DUPLICATE_ACTIVE_COMMISSION_RULE",
                    "An active commission rule already exists for " + request.serviceType() + ".");
        }
        Instant now = Instant.now();
        PlatformCommissionRuleEntity entity = new PlatformCommissionRuleEntity();
        entity.setRuleGroupId(UUID.randomUUID());
        entity.setVersionNumber(1);
        entity.setServiceType(request.serviceType());
        entity.setCommissionPercentage(request.commissionPercentage());
        entity.setBasisDescription(request.basisDescription().trim());
        entity.setNotes(trimToNull(request.notes()));
        entity.setEffectiveFrom(now);
        entity.setCurrent(true);
        entity.setCreatedBySubject(actor.subject());
        PlatformCommissionRuleEntity saved = commissionRuleRepository.saveAndFlush(entity);

        auditService.recordSuccess(
                actor,
                "COMMISSION_RULE_CREATED",
                "PLATFORM_COMMISSION",
                saved.getRuleGroupId().toString(),
                "Created commission rule for " + saved.getServiceType() + ".",
                null,
                commissionSnapshot(saved));
        return CommissionRuleDto.from(saved);
    }

    @Transactional
    public CommissionRuleDto updateCommissionRule(
            JwtPrincipal actor, UUID ruleGroupId, UpdateCommissionRuleRequest request) {
        validateCommissionPercentage(request.commissionPercentage());
        PlatformCommissionRuleEntity current = commissionRuleRepository
                .findByRuleGroupIdAndCurrentTrue(ruleGroupId)
                .orElseThrow(() -> new NotFoundException("Active commission rule not found."));
        verifyExpectedVersion(request.expectedVersionNumber(), current.getVersionNumber());

        Map<String, Object> before = commissionSnapshot(current);
        Instant now = Instant.now();
        current.setCurrent(false);
        current.setEffectiveTo(now);
        commissionRuleRepository.saveAndFlush(current);

        PlatformCommissionRuleEntity next = new PlatformCommissionRuleEntity();
        next.setRuleGroupId(current.getRuleGroupId());
        next.setVersionNumber(current.getVersionNumber() + 1);
        next.setServiceType(current.getServiceType());
        next.setCommissionPercentage(request.commissionPercentage());
        next.setBasisDescription(request.basisDescription().trim());
        next.setNotes(trimToNull(request.notes()));
        next.setEffectiveFrom(now);
        next.setCurrent(true);
        next.setCreatedBySubject(actor.subject());
        PlatformCommissionRuleEntity saved = commissionRuleRepository.saveAndFlush(next);

        auditService.recordSuccess(
                actor,
                "COMMISSION_RULE_VERSIONED",
                "PLATFORM_COMMISSION",
                saved.getRuleGroupId().toString(),
                "Published commission rule v" + saved.getVersionNumber() + " for " + saved.getServiceType() + ".",
                before,
                commissionSnapshot(saved));
        return CommissionRuleDto.from(saved);
    }

    @Transactional
    public CommissionRuleDto deactivateCommissionRule(
            JwtPrincipal actor, UUID ruleGroupId, Integer expectedVersionNumber) {
        PlatformCommissionRuleEntity current = commissionRuleRepository
                .findByRuleGroupIdAndCurrentTrue(ruleGroupId)
                .orElseThrow(() -> new NotFoundException("Active commission rule not found."));
        verifyExpectedVersion(expectedVersionNumber, current.getVersionNumber());
        Map<String, Object> before = commissionSnapshot(current);
        current.setCurrent(false);
        current.setEffectiveTo(Instant.now());
        PlatformCommissionRuleEntity saved = commissionRuleRepository.saveAndFlush(current);

        auditService.recordSuccess(
                actor,
                "COMMISSION_RULE_DEACTIVATED",
                "PLATFORM_COMMISSION",
                saved.getRuleGroupId().toString(),
                "Deactivated commission rule v" + saved.getVersionNumber() + " for " + saved.getServiceType() + ".",
                before,
                commissionSnapshot(saved));
        return CommissionRuleDto.from(saved);
    }

    private void verifyExpectedVersion(Integer expectedVersionNumber, int actualVersionNumber) {
        if (expectedVersionNumber == null || expectedVersionNumber != actualVersionNumber) {
            throw new OptimisticConflictException(
                    "This pricing rule was modified by another administrator (current version v"
                            + actualVersionNumber
                            + "). Refresh and retry.");
        }
    }

    private void validateTowingAmounts(BigDecimal baseCharge, BigDecimal minimumCharge) {
        if (minimumCharge.compareTo(baseCharge) < 0) {
            throw new BadRequestException(
                    "INVALID_MINIMUM_CHARGE", "Minimum charge cannot be less than the towing base charge.");
        }
    }

    private void validateCommissionPercentage(BigDecimal percentage) {
        if (percentage.compareTo(BigDecimal.ZERO) < 0 || percentage.compareTo(new BigDecimal("100.00")) > 0) {
            throw new BadRequestException(
                    "INVALID_COMMISSION_PERCENTAGE", "Commission percentage must be between 0 and 100.");
        }
    }

    private String normalizeCode(String code) {
        String normalized = code.trim().toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9_-]", "_");
        if (normalized.isBlank()) {
            throw new BadRequestException("INVALID_SERVICE_CODE", "Service code must not be blank.");
        }
        return normalized;
    }

    private String normalizeCurrency(String currency) {
        if (currency == null || currency.trim().isEmpty()) {
            return "LKR";
        }
        String trimmed = currency.trim().toUpperCase(Locale.ROOT);
        if (trimmed.length() != 3) {
            throw new BadRequestException("INVALID_CURRENCY", "Currency must be a 3-letter ISO code.");
        }
        return trimmed;
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private Map<String, Object> mechanicSnapshot(MechanicStandardPricingEntity entity) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("versionNumber", entity.getVersionNumber());
        map.put("serviceCode", entity.getServiceCode());
        map.put("vehicleCategory", entity.getVehicleCategory().name());
        map.put("fixedPrice", entity.getFixedPrice());
        map.put("currency", entity.getCurrency());
        map.put("current", entity.isCurrent());
        return map;
    }

    private Map<String, Object> towingSnapshot(TowingPricingRuleEntity entity) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("versionNumber", entity.getVersionNumber());
        map.put("vehicleCategory", entity.getVehicleCategory().name());
        map.put(
                "towTruckType",
                entity.getTowTruckType() == null
                        ? "DEFAULT"
                        : entity.getTowTruckType().name());
        map.put("baseCharge", entity.getBaseCharge());
        map.put("includedBaseKm", entity.getIncludedBaseKm());
        map.put("perKmRate", entity.getPerKmRate());
        map.put("minimumCharge", entity.getMinimumCharge());
        map.put("current", entity.isCurrent());
        return map;
    }

    private Map<String, Object> fuelSnapshot(FuelDeliveryPricingRuleEntity entity) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("versionNumber", entity.getVersionNumber());
        map.put(
                "vehicleCategory",
                entity.getVehicleCategory() == null
                        ? "ALL"
                        : entity.getVehicleCategory().name());
        map.put("standardDeliveryFee", entity.getStandardDeliveryFee());
        map.put("currency", entity.getCurrency());
        map.put("current", entity.isCurrent());
        return map;
    }

    private Map<String, Object> commissionSnapshot(PlatformCommissionRuleEntity entity) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("versionNumber", entity.getVersionNumber());
        map.put("serviceType", entity.getServiceType().name());
        map.put("commissionPercentage", entity.getCommissionPercentage());
        map.put("basisDescription", entity.getBasisDescription());
        map.put("current", entity.isCurrent());
        return map;
    }

    public record MechanicPricingDto(
            UUID id,
            UUID ruleGroupId,
            int versionNumber,
            String serviceCode,
            String title,
            String description,
            VehicleCategory vehicleCategory,
            BigDecimal fixedPrice,
            String currency,
            Instant effectiveFrom,
            Instant effectiveTo,
            boolean current,
            String createdBySubject,
            Instant createdAt) {
        public static MechanicPricingDto from(MechanicStandardPricingEntity entity) {
            return new MechanicPricingDto(
                    entity.getId(),
                    entity.getRuleGroupId(),
                    entity.getVersionNumber(),
                    entity.getServiceCode(),
                    entity.getTitle(),
                    entity.getDescription(),
                    entity.getVehicleCategory(),
                    entity.getFixedPrice(),
                    entity.getCurrency(),
                    entity.getEffectiveFrom(),
                    entity.getEffectiveTo(),
                    entity.isCurrent(),
                    entity.getCreatedBySubject(),
                    entity.getCreatedAt());
        }
    }

    public record TowingPricingDto(
            UUID id,
            UUID ruleGroupId,
            int versionNumber,
            VehicleCategory vehicleCategory,
            TowTruckType towTruckType,
            String title,
            BigDecimal baseCharge,
            BigDecimal includedBaseKm,
            BigDecimal perKmRate,
            BigDecimal minimumCharge,
            String currency,
            Instant effectiveFrom,
            Instant effectiveTo,
            boolean current,
            String createdBySubject,
            Instant createdAt) {
        public static TowingPricingDto from(TowingPricingRuleEntity entity) {
            return new TowingPricingDto(
                    entity.getId(),
                    entity.getRuleGroupId(),
                    entity.getVersionNumber(),
                    entity.getVehicleCategory(),
                    entity.getTowTruckType(),
                    entity.getTitle(),
                    entity.getBaseCharge(),
                    entity.getIncludedBaseKm(),
                    entity.getPerKmRate(),
                    entity.getMinimumCharge(),
                    entity.getCurrency(),
                    entity.getEffectiveFrom(),
                    entity.getEffectiveTo(),
                    entity.isCurrent(),
                    entity.getCreatedBySubject(),
                    entity.getCreatedAt());
        }
    }

    public record FuelPricingDto(
            UUID id,
            UUID ruleGroupId,
            int versionNumber,
            VehicleCategory vehicleCategory,
            String title,
            BigDecimal standardDeliveryFee,
            String currency,
            String notes,
            Instant effectiveFrom,
            Instant effectiveTo,
            boolean current,
            String createdBySubject,
            Instant createdAt) {
        public static FuelPricingDto from(FuelDeliveryPricingRuleEntity entity) {
            return new FuelPricingDto(
                    entity.getId(),
                    entity.getRuleGroupId(),
                    entity.getVersionNumber(),
                    entity.getVehicleCategory(),
                    entity.getTitle(),
                    entity.getStandardDeliveryFee(),
                    entity.getCurrency(),
                    entity.getNotes(),
                    entity.getEffectiveFrom(),
                    entity.getEffectiveTo(),
                    entity.isCurrent(),
                    entity.getCreatedBySubject(),
                    entity.getCreatedAt());
        }
    }

    public record CommissionRuleDto(
            UUID id,
            UUID ruleGroupId,
            int versionNumber,
            CatalogEnums.ServiceType serviceType,
            BigDecimal commissionPercentage,
            String basisDescription,
            String notes,
            Instant effectiveFrom,
            Instant effectiveTo,
            boolean current,
            String createdBySubject,
            Instant createdAt) {
        public static CommissionRuleDto from(PlatformCommissionRuleEntity entity) {
            return new CommissionRuleDto(
                    entity.getId(),
                    entity.getRuleGroupId(),
                    entity.getVersionNumber(),
                    entity.getServiceType(),
                    entity.getCommissionPercentage(),
                    entity.getBasisDescription(),
                    entity.getNotes(),
                    entity.getEffectiveFrom(),
                    entity.getEffectiveTo(),
                    entity.isCurrent(),
                    entity.getCreatedBySubject(),
                    entity.getCreatedAt());
        }
    }

    public record SaveMechanicPricingRequest(
            String serviceCode,
            String title,
            String description,
            VehicleCategory vehicleCategory,
            BigDecimal fixedPrice,
            String currency) {}

    public record UpdateMechanicPricingRequest(
            String title, String description, BigDecimal fixedPrice, String currency, Integer expectedVersionNumber) {}

    public record SaveTowingPricingRequest(
            VehicleCategory vehicleCategory,
            TowTruckType towTruckType,
            String title,
            BigDecimal baseCharge,
            BigDecimal includedBaseKm,
            BigDecimal perKmRate,
            BigDecimal minimumCharge,
            String currency) {}

    public record UpdateTowingPricingRequest(
            String title,
            BigDecimal baseCharge,
            BigDecimal includedBaseKm,
            BigDecimal perKmRate,
            BigDecimal minimumCharge,
            String currency,
            Integer expectedVersionNumber) {}

    public record SaveFuelPricingRequest(
            VehicleCategory vehicleCategory,
            String title,
            BigDecimal standardDeliveryFee,
            String currency,
            String notes) {}

    public record UpdateFuelPricingRequest(
            String title,
            BigDecimal standardDeliveryFee,
            String currency,
            String notes,
            Integer expectedVersionNumber) {}

    public record SaveCommissionRuleRequest(
            CatalogEnums.ServiceType serviceType,
            BigDecimal commissionPercentage,
            String basisDescription,
            String notes) {}

    public record UpdateCommissionRuleRequest(
            BigDecimal commissionPercentage, String basisDescription, String notes, Integer expectedVersionNumber) {}
}
