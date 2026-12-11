package com.roadrescue.admin.catalog;

import com.roadrescue.admin.audit.AdminAccessGuard;
import com.roadrescue.admin.audit.AdminAuditOutcome;
import com.roadrescue.admin.audit.AdminAuditService;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.VehicleCategory;
import com.roadrescue.common.exception.BadRequestException;
import com.roadrescue.common.exception.ConflictException;
import com.roadrescue.common.exception.NotFoundException;
import com.roadrescue.common.exception.OptimisticConflictException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/spare-parts")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin Spare Parts", description = "Indicative spare-parts reference price catalogue")
public class AdminSparePartController {

    private static final String INDICATIVE_NOTICE =
            "Indicative reference price range only; actual selling price depends on confirmed workshop quotation.";

    private final AdminAccessGuard adminAccessGuard;
    private final SparePartCatalogRepository sparePartRepository;
    private final VehicleBrandRepository brandRepository;
    private final AdminAuditService auditService;

    public AdminSparePartController(
            AdminAccessGuard adminAccessGuard,
            SparePartCatalogRepository sparePartRepository,
            VehicleBrandRepository brandRepository,
            AdminAuditService auditService) {
        this.adminAccessGuard = adminAccessGuard;
        this.sparePartRepository = sparePartRepository;
        this.brandRepository = brandRepository;
        this.auditService = auditService;
    }

    @GetMapping
    @Transactional(readOnly = true)
    @Operation(summary = "List indicative spare-part reference price ranges")
    public SparePartPageDto listSpareParts(
            Authentication authentication,
            @RequestParam(required = false) CatalogEnums.SparePartCategory category,
            @RequestParam(required = false) VehicleCategory vehicleCategory,
            @RequestParam(required = false) UUID brandId,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) String query,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        adminAccessGuard.requireActiveAdmin(authentication);
        Page<SparePartCatalogEntity> result = sparePartRepository.search(
                category,
                vehicleCategory,
                brandId,
                active,
                trimToNull(query),
                PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 100)));
        return new SparePartPageDto(
                INDICATIVE_NOTICE,
                result.getContent().stream().map(SparePartDto::from).toList(),
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages());
    }

    @PostMapping
    @Transactional
    @Operation(summary = "Add an indicative spare-part reference price entry")
    public SparePartDto createSparePart(
            Authentication authentication, @Valid @RequestBody SaveSparePartRequest request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        String partCode = normalizeCode(request.partCode());
        if (sparePartRepository.existsByPartCodeIgnoreCase(partCode)) {
            throw new ConflictException("SPARE_PART_EXISTS", "A spare part with this part code already exists.");
        }
        validatePriceRange(request.minIndicativePrice(), request.maxIndicativePrice());
        VehicleBrandEntity brand = resolveBrand(request.brandId());

        SparePartCatalogEntity entity = new SparePartCatalogEntity();
        entity.setPartCode(partCode);
        entity.setPartName(request.partName().trim());
        entity.setCategory(request.category());
        entity.setVehicleCategory(request.vehicleCategory());
        entity.setBrand(brand);
        entity.setCompatibleModelNote(trimToNull(request.compatibleModelNote()));
        entity.setUnit(request.unit());
        entity.setMinIndicativePrice(request.minIndicativePrice());
        entity.setMaxIndicativePrice(request.maxIndicativePrice());
        entity.setCurrency(normalizeCurrency(request.currency()));
        entity.setPartGrade(request.partGrade());
        entity.setNotes(trimToNull(request.notes()));
        entity.setActive(true);
        SparePartCatalogEntity saved = sparePartRepository.saveAndFlush(entity);

        auditService.recordSuccess(
                actor,
                "SPARE_PART_CREATED",
                "SPARE_PART",
                saved.getId().toString(),
                "Added indicative spare part " + saved.getPartCode() + ".",
                null,
                snapshot(saved));
        return SparePartDto.from(saved);
    }

    @PutMapping("/{partId}")
    @Transactional
    @Operation(summary = "Update an indicative spare-part reference entry")
    public SparePartDto updateSparePart(
            Authentication authentication,
            @PathVariable UUID partId,
            @Valid @RequestBody UpdateSparePartRequest request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        SparePartCatalogEntity entity = sparePartRepository
                .findById(partId)
                .orElseThrow(() -> new NotFoundException("Spare part entry not found."));
        if (request.version() == null || !request.version().equals(entity.getVersion())) {
            throw new OptimisticConflictException(
                    "This spare part entry was modified by another administrator. Refresh and retry.");
        }
        validatePriceRange(request.minIndicativePrice(), request.maxIndicativePrice());
        VehicleBrandEntity brand = resolveBrand(request.brandId());
        Map<String, Object> before = snapshot(entity);

        entity.setPartName(request.partName().trim());
        entity.setCategory(request.category());
        entity.setVehicleCategory(request.vehicleCategory());
        entity.setBrand(brand);
        entity.setCompatibleModelNote(trimToNull(request.compatibleModelNote()));
        entity.setUnit(request.unit());
        entity.setMinIndicativePrice(request.minIndicativePrice());
        entity.setMaxIndicativePrice(request.maxIndicativePrice());
        entity.setCurrency(normalizeCurrency(request.currency()));
        entity.setPartGrade(request.partGrade());
        entity.setNotes(trimToNull(request.notes()));
        SparePartCatalogEntity saved = sparePartRepository.saveAndFlush(entity);

        auditService.recordSuccess(
                actor,
                "SPARE_PART_UPDATED",
                "SPARE_PART",
                saved.getId().toString(),
                "Updated indicative spare part " + saved.getPartCode() + ".",
                before,
                snapshot(saved));
        return SparePartDto.from(saved);
    }

    @PatchMapping("/{partId}/active")
    @Transactional
    @Operation(summary = "Activate or deactivate a spare-part entry without deleting historical references")
    public SparePartDto toggleActive(
            Authentication authentication,
            @PathVariable UUID partId,
            @Valid @RequestBody TogglePartActiveRequest request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        SparePartCatalogEntity entity = sparePartRepository
                .findById(partId)
                .orElseThrow(() -> new NotFoundException("Spare part entry not found."));
        if (request.version() == null || !request.version().equals(entity.getVersion())) {
            throw new OptimisticConflictException(
                    "This spare part entry was modified by another administrator. Refresh and retry.");
        }
        if (entity.isActive() == request.active()) {
            auditService.recordDetachedOutcome(
                    actor,
                    "SPARE_PART_TOGGLE_REJECTED",
                    "SPARE_PART",
                    partId.toString(),
                    AdminAuditOutcome.FAILED,
                    "Spare part active state already matches requested state.",
                    snapshot(entity),
                    null,
                    "NO_STATE_CHANGE");
            throw new ConflictException(
                    "NO_STATE_CHANGE", "Spare part active status is already " + request.active() + ".");
        }
        Map<String, Object> before = snapshot(entity);
        entity.setActive(request.active());
        SparePartCatalogEntity saved = sparePartRepository.saveAndFlush(entity);
        auditService.recordSuccess(
                actor,
                request.active() ? "SPARE_PART_ACTIVATED" : "SPARE_PART_DEACTIVATED",
                "SPARE_PART",
                saved.getId().toString(),
                (request.active() ? "Activated" : "Deactivated") + " spare part " + saved.getPartCode() + ".",
                before,
                snapshot(saved));
        return SparePartDto.from(saved);
    }

    private VehicleBrandEntity resolveBrand(UUID brandId) {
        if (brandId == null) {
            return null;
        }
        return brandRepository
                .findById(brandId)
                .orElseThrow(() -> new NotFoundException("Referenced vehicle brand not found."));
    }

    private void validatePriceRange(BigDecimal min, BigDecimal max) {
        if (max.compareTo(min) < 0) {
            throw new BadRequestException(
                    "INVALID_INDICATIVE_RANGE",
                    "Maximum indicative price must be greater than or equal to minimum indicative price.");
        }
    }

    private String normalizeCode(String code) {
        String normalized = code.trim().toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9_-]", "_");
        if (normalized.isBlank()) {
            throw new BadRequestException("INVALID_PART_CODE", "Part code must not be blank.");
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

    private Map<String, Object> snapshot(SparePartCatalogEntity entity) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("partCode", entity.getPartCode());
        map.put("partName", entity.getPartName());
        map.put("minIndicativePrice", entity.getMinIndicativePrice());
        map.put("maxIndicativePrice", entity.getMaxIndicativePrice());
        map.put("active", entity.isActive());
        return map;
    }

    public record SaveSparePartRequest(
            @NotBlank @Size(max = 64) String partCode,
            @NotBlank @Size(max = 160) String partName,
            @NotNull CatalogEnums.SparePartCategory category,
            @NotNull VehicleCategory vehicleCategory,
            UUID brandId,
            @Size(max = 200) String compatibleModelNote,
            @NotNull CatalogEnums.SparePartUnit unit,
            @NotNull @DecimalMin("0.00") BigDecimal minIndicativePrice,
            @NotNull @DecimalMin("0.00") BigDecimal maxIndicativePrice,
            @Size(min = 3, max = 3) String currency,
            @NotNull CatalogEnums.PartGrade partGrade,
            @Size(max = 1000) String notes) {}

    public record UpdateSparePartRequest(
            @NotBlank @Size(max = 160) String partName,
            @NotNull CatalogEnums.SparePartCategory category,
            @NotNull VehicleCategory vehicleCategory,
            UUID brandId,
            @Size(max = 200) String compatibleModelNote,
            @NotNull CatalogEnums.SparePartUnit unit,
            @NotNull @DecimalMin("0.00") BigDecimal minIndicativePrice,
            @NotNull @DecimalMin("0.00") BigDecimal maxIndicativePrice,
            @Size(min = 3, max = 3) String currency,
            @NotNull CatalogEnums.PartGrade partGrade,
            @Size(max = 1000) String notes,
            @NotNull Long version) {}

    public record TogglePartActiveRequest(boolean active, @NotNull Long version) {}

    public record SparePartDto(
            UUID id,
            String partCode,
            String partName,
            CatalogEnums.SparePartCategory category,
            VehicleCategory vehicleCategory,
            UUID brandId,
            String brandName,
            String compatibleModelNote,
            CatalogEnums.SparePartUnit unit,
            BigDecimal minIndicativePrice,
            BigDecimal maxIndicativePrice,
            String currency,
            CatalogEnums.PartGrade partGrade,
            String notes,
            boolean active,
            boolean indicativeReferenceOnly,
            Instant createdAt,
            Instant updatedAt,
            long version) {
        public static SparePartDto from(SparePartCatalogEntity entity) {
            return new SparePartDto(
                    entity.getId(),
                    entity.getPartCode(),
                    entity.getPartName(),
                    entity.getCategory(),
                    entity.getVehicleCategory(),
                    entity.getBrand() == null ? null : entity.getBrand().getId(),
                    entity.getBrand() == null ? null : entity.getBrand().getName(),
                    entity.getCompatibleModelNote(),
                    entity.getUnit(),
                    entity.getMinIndicativePrice(),
                    entity.getMaxIndicativePrice(),
                    entity.getCurrency(),
                    entity.getPartGrade(),
                    entity.getNotes(),
                    entity.isActive(),
                    true,
                    entity.getCreatedAt(),
                    entity.getUpdatedAt(),
                    entity.getVersion());
        }
    }

    public record SparePartPageDto(
            String indicativeNotice,
            List<SparePartDto> items,
            int page,
            int size,
            long totalElements,
            int totalPages) {}
}
