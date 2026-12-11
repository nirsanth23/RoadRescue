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
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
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
@RequestMapping("/api/v1/admin/vehicles")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin Vehicles", description = "Vehicle brands and vehicle models reference catalogue")
public class AdminVehicleController {

    private final AdminAccessGuard adminAccessGuard;
    private final VehicleBrandRepository brandRepository;
    private final VehicleModelRepository modelRepository;
    private final AdminAuditService auditService;

    public AdminVehicleController(
            AdminAccessGuard adminAccessGuard,
            VehicleBrandRepository brandRepository,
            VehicleModelRepository modelRepository,
            AdminAuditService auditService) {
        this.adminAccessGuard = adminAccessGuard;
        this.brandRepository = brandRepository;
        this.modelRepository = modelRepository;
        this.auditService = auditService;
    }

    @GetMapping("/brands")
    @Transactional(readOnly = true)
    @Operation(summary = "List vehicle brands with optional active and search filters")
    public List<VehicleBrandDto> listBrands(
            Authentication authentication,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) String query) {
        adminAccessGuard.requireActiveAdmin(authentication);
        String search = trimToNull(query);
        return brandRepository.search(active, search).stream()
                .map(VehicleBrandDto::from)
                .toList();
    }

    @PostMapping("/brands")
    @Transactional
    @Operation(summary = "Create a vehicle brand")
    public VehicleBrandDto createBrand(
            Authentication authentication, @Valid @RequestBody SaveVehicleBrandRequest request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        String name = request.name().trim();
        String slug = toSlug(name);
        if (brandRepository.existsByNameIgnoreCase(name) || brandRepository.existsBySlugIgnoreCase(slug)) {
            throw new ConflictException("BRAND_ALREADY_EXISTS", "A vehicle brand with this name already exists.");
        }
        VehicleBrandEntity entity = new VehicleBrandEntity();
        entity.setName(name);
        entity.setSlug(slug);
        entity.setCountryOfOrigin(trimToNull(request.countryOfOrigin()));
        entity.setActive(true);
        VehicleBrandEntity saved = brandRepository.saveAndFlush(entity);

        auditService.recordSuccess(
                actor,
                "VEHICLE_BRAND_CREATED",
                "VEHICLE_BRAND",
                saved.getId().toString(),
                "Created vehicle brand " + saved.getName() + ".",
                null,
                Map.of("name", saved.getName(), "slug", saved.getSlug(), "active", saved.isActive()));
        return VehicleBrandDto.from(saved);
    }

    @PutMapping("/brands/{brandId}")
    @Transactional
    @Operation(summary = "Update a vehicle brand with optimistic locking")
    public VehicleBrandDto updateBrand(
            Authentication authentication,
            @PathVariable UUID brandId,
            @Valid @RequestBody SaveVehicleBrandRequest request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        VehicleBrandEntity entity =
                brandRepository.findById(brandId).orElseThrow(() -> new NotFoundException("Vehicle brand not found."));
        if (request.version() != null && !request.version().equals(entity.getVersion())) {
            auditService.recordDetachedOutcome(
                    actor,
                    "VEHICLE_BRAND_CONFLICT",
                    "VEHICLE_BRAND",
                    brandId.toString(),
                    AdminAuditOutcome.FAILED,
                    "Optimistic lock mismatch updating vehicle brand.",
                    null,
                    null,
                    "Version mismatch");
            throw new OptimisticConflictException("Vehicle brand was modified concurrently. Refresh and retry.");
        }
        String name = request.name().trim();
        String slug = toSlug(name);
        if (brandRepository.existsByNameIgnoreCaseAndIdNot(name, brandId)
                || brandRepository.existsBySlugIgnoreCaseAndIdNot(slug, brandId)) {
            throw new ConflictException("BRAND_ALREADY_EXISTS", "Another vehicle brand already uses this name.");
        }

        Map<String, Object> before =
                Map.of("name", entity.getName(), "countryOfOrigin", String.valueOf(entity.getCountryOfOrigin()));
        entity.setName(name);
        entity.setSlug(slug);
        entity.setCountryOfOrigin(trimToNull(request.countryOfOrigin()));
        VehicleBrandEntity saved = brandRepository.saveAndFlush(entity);

        auditService.recordSuccess(
                actor,
                "VEHICLE_BRAND_UPDATED",
                "VEHICLE_BRAND",
                saved.getId().toString(),
                "Updated vehicle brand " + saved.getName() + ".",
                before,
                Map.of("name", saved.getName(), "countryOfOrigin", String.valueOf(saved.getCountryOfOrigin())));
        return VehicleBrandDto.from(saved);
    }

    @PatchMapping("/brands/{brandId}/active")
    @Transactional
    @Operation(summary = "Activate or deactivate a vehicle brand without deleting referenced records")
    public VehicleBrandDto toggleBrandActive(
            Authentication authentication,
            @PathVariable UUID brandId,
            @Valid @RequestBody ToggleActiveRequest request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        VehicleBrandEntity entity =
                brandRepository.findById(brandId).orElseThrow(() -> new NotFoundException("Vehicle brand not found."));
        if (request.version() != null && !request.version().equals(entity.getVersion())) {
            throw new OptimisticConflictException("Vehicle brand was modified concurrently. Refresh and retry.");
        }
        boolean previous = entity.isActive();
        entity.setActive(request.active());
        VehicleBrandEntity saved = brandRepository.saveAndFlush(entity);

        auditService.recordSuccess(
                actor,
                request.active() ? "VEHICLE_BRAND_ACTIVATED" : "VEHICLE_BRAND_DEACTIVATED",
                "VEHICLE_BRAND",
                saved.getId().toString(),
                (request.active() ? "Activated" : "Deactivated") + " vehicle brand " + saved.getName() + ".",
                Map.of("active", previous),
                Map.of("active", saved.isActive()));
        return VehicleBrandDto.from(saved);
    }

    @GetMapping("/models")
    @Transactional(readOnly = true)
    @Operation(summary = "Search paginated vehicle models")
    public Page<VehicleModelDto> listModels(
            Authentication authentication,
            @RequestParam(required = false) UUID brandId,
            @RequestParam(required = false) VehicleCategory category,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) String query,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size) {
        adminAccessGuard.requireActiveAdmin(authentication);
        return modelRepository
                .search(
                        brandId,
                        category,
                        active,
                        trimToNull(query),
                        PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)))
                .map(VehicleModelDto::from);
    }

    @PostMapping("/models")
    @Transactional
    @Operation(summary = "Create a vehicle model under a brand and vehicle category")
    public VehicleModelDto createModel(
            Authentication authentication, @Valid @RequestBody SaveVehicleModelRequest request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        validateYearRange(request.yearFrom(), request.yearTo());

        VehicleBrandEntity brand = brandRepository
                .findById(request.brandId())
                .orElseThrow(() -> new NotFoundException("Vehicle brand not found."));
        String name = request.name().trim();
        if (modelRepository.existsByBrandIdAndNameIgnoreCaseAndVehicleCategory(
                brand.getId(), name, request.vehicleCategory())) {
            throw new ConflictException(
                    "MODEL_ALREADY_EXISTS",
                    "This model already exists for " + brand.getName() + " (" + request.vehicleCategory() + ").");
        }

        VehicleModelEntity entity = new VehicleModelEntity();
        entity.setBrand(brand);
        entity.setName(name);
        entity.setVehicleCategory(request.vehicleCategory());
        entity.setYearFrom(request.yearFrom());
        entity.setYearTo(request.yearTo());
        entity.setFuelTypeHint(trimToNull(request.fuelTypeHint()));
        entity.setActive(true);
        VehicleModelEntity saved = modelRepository.saveAndFlush(entity);

        auditService.recordSuccess(
                actor,
                "VEHICLE_MODEL_CREATED",
                "VEHICLE_MODEL",
                saved.getId().toString(),
                "Created vehicle model " + brand.getName() + " " + saved.getName() + ".",
                null,
                Map.of(
                        "brand",
                        brand.getName(),
                        "name",
                        saved.getName(),
                        "category",
                        saved.getVehicleCategory().name()));
        return VehicleModelDto.from(saved);
    }

    @PutMapping("/models/{modelId}")
    @Transactional
    @Operation(summary = "Update a vehicle model with optimistic locking")
    public VehicleModelDto updateModel(
            Authentication authentication,
            @PathVariable UUID modelId,
            @Valid @RequestBody SaveVehicleModelRequest request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        validateYearRange(request.yearFrom(), request.yearTo());

        VehicleModelEntity entity =
                modelRepository.findById(modelId).orElseThrow(() -> new NotFoundException("Vehicle model not found."));
        if (request.version() != null && !request.version().equals(entity.getVersion())) {
            throw new OptimisticConflictException("Vehicle model was modified concurrently. Refresh and retry.");
        }
        VehicleBrandEntity brand = brandRepository
                .findById(request.brandId())
                .orElseThrow(() -> new NotFoundException("Vehicle brand not found."));
        String name = request.name().trim();
        if (modelRepository.existsByBrandIdAndNameIgnoreCaseAndVehicleCategoryAndIdNot(
                brand.getId(), name, request.vehicleCategory(), modelId)) {
            throw new ConflictException("MODEL_ALREADY_EXISTS", "Another model already exists with those details.");
        }

        Map<String, Object> before = Map.of(
                "name",
                entity.getName(),
                "category",
                entity.getVehicleCategory().name(),
                "active",
                entity.isActive());
        entity.setBrand(brand);
        entity.setName(name);
        entity.setVehicleCategory(request.vehicleCategory());
        entity.setYearFrom(request.yearFrom());
        entity.setYearTo(request.yearTo());
        entity.setFuelTypeHint(trimToNull(request.fuelTypeHint()));
        VehicleModelEntity saved = modelRepository.saveAndFlush(entity);

        auditService.recordSuccess(
                actor,
                "VEHICLE_MODEL_UPDATED",
                "VEHICLE_MODEL",
                saved.getId().toString(),
                "Updated vehicle model " + brand.getName() + " " + saved.getName() + ".",
                before,
                Map.of(
                        "name",
                        saved.getName(),
                        "category",
                        saved.getVehicleCategory().name(),
                        "active",
                        saved.isActive()));
        return VehicleModelDto.from(saved);
    }

    @PatchMapping("/models/{modelId}/active")
    @Transactional
    @Operation(summary = "Activate or deactivate a vehicle model without deleting historical references")
    public VehicleModelDto toggleModelActive(
            Authentication authentication,
            @PathVariable UUID modelId,
            @Valid @RequestBody ToggleActiveRequest request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        VehicleModelEntity entity =
                modelRepository.findById(modelId).orElseThrow(() -> new NotFoundException("Vehicle model not found."));
        if (request.version() != null && !request.version().equals(entity.getVersion())) {
            throw new OptimisticConflictException("Vehicle model was modified concurrently. Refresh and retry.");
        }
        boolean previous = entity.isActive();
        entity.setActive(request.active());
        VehicleModelEntity saved = modelRepository.saveAndFlush(entity);

        auditService.recordSuccess(
                actor,
                request.active() ? "VEHICLE_MODEL_ACTIVATED" : "VEHICLE_MODEL_DEACTIVATED",
                "VEHICLE_MODEL",
                saved.getId().toString(),
                (request.active() ? "Activated" : "Deactivated") + " vehicle model " + saved.getName() + ".",
                Map.of("active", previous),
                Map.of("active", saved.isActive()));
        return VehicleModelDto.from(saved);
    }

    private static void validateYearRange(Integer yearFrom, Integer yearTo) {
        if (yearFrom != null && (yearFrom < 1950 || yearFrom > 2100)) {
            throw new BadRequestException("Model start year must be between 1950 and 2100.");
        }
        if (yearTo != null && (yearTo < 1950 || yearTo > 2100)) {
            throw new BadRequestException("Model end year must be between 1950 and 2100.");
        }
        if (yearFrom != null && yearTo != null && yearTo < yearFrom) {
            throw new BadRequestException("Model end year cannot be earlier than start year.");
        }
    }

    private static String toSlug(String value) {
        String slug =
                value.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-+|-+$", "");
        return slug.isEmpty() ? UUID.randomUUID().toString().substring(0, 8) : slug;
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public record SaveVehicleBrandRequest(
            @NotBlank(message = "Brand name is required.") @Size(max = 100) String name,
            @Size(max = 100) String countryOfOrigin,
            Long version) {}

    public record SaveVehicleModelRequest(
            @NotNull(message = "Brand is required.") UUID brandId,
            @NotBlank(message = "Model name is required.") @Size(max = 120) String name,
            @NotNull(message = "Vehicle category is required.") VehicleCategory vehicleCategory,
            Integer yearFrom,
            Integer yearTo,
            @Size(max = 32) String fuelTypeHint,
            Long version) {}

    public record ToggleActiveRequest(@NotNull Boolean active, Long version) {}

    public record VehicleBrandDto(
            UUID id,
            String name,
            String slug,
            String countryOfOrigin,
            boolean active,
            Instant createdAt,
            Instant updatedAt,
            long version) {
        static VehicleBrandDto from(VehicleBrandEntity b) {
            return new VehicleBrandDto(
                    b.getId(),
                    b.getName(),
                    b.getSlug(),
                    b.getCountryOfOrigin(),
                    b.isActive(),
                    b.getCreatedAt(),
                    b.getUpdatedAt(),
                    b.getVersion());
        }
    }

    public record VehicleModelDto(
            UUID id,
            UUID brandId,
            String brandName,
            String name,
            VehicleCategory vehicleCategory,
            Integer yearFrom,
            Integer yearTo,
            String fuelTypeHint,
            boolean active,
            Instant createdAt,
            Instant updatedAt,
            long version) {
        static VehicleModelDto from(VehicleModelEntity m) {
            return new VehicleModelDto(
                    m.getId(),
                    m.getBrand().getId(),
                    m.getBrand().getName(),
                    m.getName(),
                    m.getVehicleCategory(),
                    m.getYearFrom(),
                    m.getYearTo(),
                    m.getFuelTypeHint(),
                    m.isActive(),
                    m.getCreatedAt(),
                    m.getUpdatedAt(),
                    m.getVersion());
        }
    }
}
