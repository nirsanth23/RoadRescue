package com.roadrescue.admin.catalog;

import com.roadrescue.admin.audit.AdminAccessGuard;
import com.roadrescue.admin.audit.AdminAuditService;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.common.exception.BadRequestException;
import com.roadrescue.common.exception.NotFoundException;
import com.roadrescue.common.exception.OptimisticConflictException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/policies")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin Platform Policies", description = "Configurable operational platform thresholds and policies")
public class AdminPolicyController {

    private final AdminAccessGuard adminAccessGuard;
    private final PlatformPolicyRepository policyRepository;
    private final AdminAuditService auditService;

    public AdminPolicyController(
            AdminAccessGuard adminAccessGuard,
            PlatformPolicyRepository policyRepository,
            AdminAuditService auditService) {
        this.adminAccessGuard = adminAccessGuard;
        this.policyRepository = policyRepository;
        this.auditService = auditService;
    }

    @GetMapping
    @Transactional(readOnly = true)
    @Operation(summary = "List configurable platform policies")
    public List<PlatformPolicyDto> listPolicies(Authentication authentication) {
        adminAccessGuard.requireActiveAdmin(authentication);
        return policyRepository.findAllByOrderByPolicyKeyAsc().stream()
                .map(PlatformPolicyDto::from)
                .toList();
    }

    @PutMapping("/{policyKey}")
    @Transactional
    @Operation(summary = "Update a configurable platform policy with data-type and constraint validation")
    public PlatformPolicyDto updatePolicy(
            Authentication authentication,
            @PathVariable String policyKey,
            @Valid @RequestBody UpdatePlatformPolicyRequest request) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        String key = policyKey.trim().toUpperCase(Locale.ROOT);
        PlatformPolicyEntity entity = policyRepository
                .findById(key)
                .orElseThrow(() -> new NotFoundException("Platform policy " + key + " not found."));
        if (request.version() == null || !request.version().equals(entity.getVersion())) {
            throw new OptimisticConflictException(
                    "Platform policy was updated by another administrator. Refresh and retry.");
        }

        String normalizedValue = validateAndNormalizeValue(key, entity.getValueType(), request.policyValue());
        Map<String, Object> before = Map.of(
                "policyKey", entity.getPolicyKey(),
                "policyValue", entity.getPolicyValue(),
                "description", entity.getDescription());

        entity.setPolicyValue(normalizedValue);
        if (request.description() != null && !request.description().trim().isEmpty()) {
            entity.setDescription(request.description().trim());
        }
        entity.setUpdatedBySubject(actor.subject());
        PlatformPolicyEntity saved = policyRepository.saveAndFlush(entity);

        auditService.recordSuccess(
                actor,
                "PLATFORM_POLICY_UPDATED",
                "PLATFORM_POLICY",
                saved.getPolicyKey(),
                "Updated platform policy " + saved.getPolicyKey() + " to " + saved.getPolicyValue() + ".",
                before,
                Map.of(
                        "policyKey", saved.getPolicyKey(),
                        "policyValue", saved.getPolicyValue(),
                        "description", saved.getDescription()));
        return PlatformPolicyDto.from(saved);
    }

    private String validateAndNormalizeValue(String key, CatalogEnums.PolicyValueType valueType, String rawValue) {
        String trimmed = rawValue.trim();
        switch (valueType) {
            case INTEGER -> {
                try {
                    long parsed = Long.parseLong(trimmed);
                    if (parsed < 0) {
                        throw new BadRequestException("INVALID_POLICY_VALUE", "Policy integer value must be >= 0.");
                    }
                    return Long.toString(parsed);
                } catch (NumberFormatException ex) {
                    throw new BadRequestException(
                            "INVALID_POLICY_VALUE", "Policy " + key + " requires a valid integer value.");
                }
            }
            case DECIMAL -> {
                try {
                    BigDecimal parsed = new BigDecimal(trimmed);
                    if ("FUEL_MAX_EMERGENCY_DELIVERY_LITRES".equals(key)) {
                        if (parsed.compareTo(BigDecimal.ZERO) <= 0 || parsed.compareTo(new BigDecimal("100")) > 0) {
                            throw new BadRequestException(
                                    "INVALID_FUEL_LIMIT",
                                    "Emergency fuel delivery limit must be greater than 0 and at most 100 litres.");
                        }
                    } else if (parsed.compareTo(BigDecimal.ZERO) < 0) {
                        throw new BadRequestException("INVALID_POLICY_VALUE", "Policy decimal value must be >= 0.");
                    }
                    return parsed.stripTrailingZeros().toPlainString();
                } catch (NumberFormatException ex) {
                    throw new BadRequestException(
                            "INVALID_POLICY_VALUE", "Policy " + key + " requires a valid numeric value.");
                }
            }
            case BOOLEAN -> {
                if ("true".equalsIgnoreCase(trimmed) || "false".equalsIgnoreCase(trimmed)) {
                    return Boolean.toString(Boolean.parseBoolean(trimmed));
                }
                throw new BadRequestException("INVALID_POLICY_VALUE", "Policy " + key + " requires 'true' or 'false'.");
            }
            case STRING -> {
                if (trimmed.isEmpty()) {
                    throw new BadRequestException("INVALID_POLICY_VALUE", "Policy value must not be empty.");
                }
                return trimmed;
            }
        }
        throw new BadRequestException("INVALID_POLICY_VALUE", "Unsupported policy value type.");
    }

    public record UpdatePlatformPolicyRequest(
            @NotBlank @Size(max = 120) String policyValue,
            @Size(max = 1000) String description,
            @NotNull Long version) {}

    public record PlatformPolicyDto(
            String policyKey,
            String policyValue,
            CatalogEnums.PolicyValueType valueType,
            String unit,
            String description,
            String updatedBySubject,
            Instant updatedAt,
            long version) {
        public static PlatformPolicyDto from(PlatformPolicyEntity entity) {
            return new PlatformPolicyDto(
                    entity.getPolicyKey(),
                    entity.getPolicyValue(),
                    entity.getValueType(),
                    entity.getUnit(),
                    entity.getDescription(),
                    entity.getUpdatedBySubject(),
                    entity.getUpdatedAt(),
                    entity.getVersion());
        }
    }
}
