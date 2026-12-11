package com.roadrescue.admin.catalog;

import com.roadrescue.admin.audit.AdminAccessGuard;
import com.roadrescue.auth.JwtPrincipal;
import com.roadrescue.auth.VehicleCategory;
import com.roadrescue.provider.TowTruckType;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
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
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin Pricing & Commissions", description = "Service-specific versioned pricing and platform commissions")
public class AdminPricingController {

    private final AdminAccessGuard adminAccessGuard;
    private final AdminPricingService pricingService;

    public AdminPricingController(AdminAccessGuard adminAccessGuard, AdminPricingService pricingService) {
        this.adminAccessGuard = adminAccessGuard;
        this.pricingService = pricingService;
    }

    // --- Mechanic Standard Fixed Pricing ---

    @GetMapping("/pricing/mechanics")
    @Operation(summary = "List standard fixed mechanic service prices (with optional history)")
    public List<AdminPricingService.MechanicPricingDto> listMechanicPricing(
            Authentication authentication,
            @RequestParam(defaultValue = "true") boolean currentOnly,
            @RequestParam(required = false) VehicleCategory vehicleCategory,
            @RequestParam(required = false) String query) {
        adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.listMechanicPricing(currentOnly, vehicleCategory, query);
    }

    @GetMapping("/pricing/mechanics/{ruleGroupId}/history")
    @Operation(summary = "List immutable version history for a mechanic pricing rule")
    public List<AdminPricingService.MechanicPricingDto> listMechanicHistory(
            Authentication authentication, @PathVariable UUID ruleGroupId) {
        adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.listMechanicPricingHistory(ruleGroupId);
    }

    @PostMapping("/pricing/mechanics")
    @Operation(summary = "Create a standard fixed mechanic pricing rule")
    public AdminPricingService.MechanicPricingDto createMechanicPricing(
            Authentication authentication, @Valid @RequestBody CreateMechanicPricingBody body) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.createMechanicPricing(
                actor,
                new AdminPricingService.SaveMechanicPricingRequest(
                        body.serviceCode(),
                        body.title(),
                        body.description(),
                        body.vehicleCategory(),
                        body.fixedPrice(),
                        body.currency()));
    }

    @PutMapping("/pricing/mechanics/{ruleGroupId}")
    @Operation(summary = "Publish a new version of a standard fixed mechanic pricing rule")
    public AdminPricingService.MechanicPricingDto updateMechanicPricing(
            Authentication authentication,
            @PathVariable UUID ruleGroupId,
            @Valid @RequestBody UpdateMechanicPricingBody body) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.updateMechanicPricing(
                actor,
                ruleGroupId,
                new AdminPricingService.UpdateMechanicPricingRequest(
                        body.title(),
                        body.description(),
                        body.fixedPrice(),
                        body.currency(),
                        body.expectedVersionNumber()));
    }

    @PatchMapping("/pricing/mechanics/{ruleGroupId}/deactivate")
    @Operation(summary = "Deactivate the current mechanic pricing rule while preserving version history")
    public AdminPricingService.MechanicPricingDto deactivateMechanicPricing(
            Authentication authentication,
            @PathVariable UUID ruleGroupId,
            @Valid @RequestBody DeactivateRuleBody body) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.deactivateMechanicPricing(actor, ruleGroupId, body.expectedVersionNumber());
    }

    // --- Towing Distance Pricing ---

    @GetMapping("/pricing/towing")
    @Operation(summary = "List towing distance pricing rules")
    public List<AdminPricingService.TowingPricingDto> listTowingPricing(
            Authentication authentication,
            @RequestParam(defaultValue = "true") boolean currentOnly,
            @RequestParam(required = false) VehicleCategory vehicleCategory,
            @RequestParam(required = false) TowTruckType towTruckType) {
        adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.listTowingPricing(currentOnly, vehicleCategory, towTruckType);
    }

    @GetMapping("/pricing/towing/{ruleGroupId}/history")
    @Operation(summary = "List immutable version history for a towing pricing rule")
    public List<AdminPricingService.TowingPricingDto> listTowingHistory(
            Authentication authentication, @PathVariable UUID ruleGroupId) {
        adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.listTowingPricingHistory(ruleGroupId);
    }

    @PostMapping("/pricing/towing")
    @Operation(summary = "Create a towing pricing rule")
    public AdminPricingService.TowingPricingDto createTowingPricing(
            Authentication authentication, @Valid @RequestBody CreateTowingPricingBody body) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.createTowingPricing(
                actor,
                new AdminPricingService.SaveTowingPricingRequest(
                        body.vehicleCategory(),
                        body.towTruckType(),
                        body.title(),
                        body.baseCharge(),
                        body.includedBaseKm(),
                        body.perKmRate(),
                        body.minimumCharge(),
                        body.currency()));
    }

    @PutMapping("/pricing/towing/{ruleGroupId}")
    @Operation(summary = "Publish a new version of a towing pricing rule")
    public AdminPricingService.TowingPricingDto updateTowingPricing(
            Authentication authentication,
            @PathVariable UUID ruleGroupId,
            @Valid @RequestBody UpdateTowingPricingBody body) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.updateTowingPricing(
                actor,
                ruleGroupId,
                new AdminPricingService.UpdateTowingPricingRequest(
                        body.title(),
                        body.baseCharge(),
                        body.includedBaseKm(),
                        body.perKmRate(),
                        body.minimumCharge(),
                        body.currency(),
                        body.expectedVersionNumber()));
    }

    @PatchMapping("/pricing/towing/{ruleGroupId}/deactivate")
    @Operation(summary = "Deactivate the current towing pricing rule while preserving version history")
    public AdminPricingService.TowingPricingDto deactivateTowingPricing(
            Authentication authentication,
            @PathVariable UUID ruleGroupId,
            @Valid @RequestBody DeactivateRuleBody body) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.deactivateTowingPricing(actor, ruleGroupId, body.expectedVersionNumber());
    }

    // --- Fuel Delivery Fee Pricing ---

    @GetMapping("/pricing/fuel")
    @Operation(summary = "List fuel delivery standard fee rules (separate from actual fuel pump cost)")
    public List<AdminPricingService.FuelPricingDto> listFuelPricing(
            Authentication authentication,
            @RequestParam(defaultValue = "true") boolean currentOnly,
            @RequestParam(required = false) VehicleCategory vehicleCategory) {
        adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.listFuelPricing(currentOnly, vehicleCategory);
    }

    @GetMapping("/pricing/fuel/{ruleGroupId}/history")
    @Operation(summary = "List immutable version history for a fuel delivery pricing rule")
    public List<AdminPricingService.FuelPricingDto> listFuelHistory(
            Authentication authentication, @PathVariable UUID ruleGroupId) {
        adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.listFuelPricingHistory(ruleGroupId);
    }

    @PostMapping("/pricing/fuel")
    @Operation(summary = "Create a fuel delivery fee rule")
    public AdminPricingService.FuelPricingDto createFuelPricing(
            Authentication authentication, @Valid @RequestBody CreateFuelPricingBody body) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.createFuelPricing(
                actor,
                new AdminPricingService.SaveFuelPricingRequest(
                        body.vehicleCategory(),
                        body.title(),
                        body.standardDeliveryFee(),
                        body.currency(),
                        body.notes()));
    }

    @PutMapping("/pricing/fuel/{ruleGroupId}")
    @Operation(summary = "Publish a new version of a fuel delivery fee rule")
    public AdminPricingService.FuelPricingDto updateFuelPricing(
            Authentication authentication,
            @PathVariable UUID ruleGroupId,
            @Valid @RequestBody UpdateFuelPricingBody body) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.updateFuelPricing(
                actor,
                ruleGroupId,
                new AdminPricingService.UpdateFuelPricingRequest(
                        body.title(),
                        body.standardDeliveryFee(),
                        body.currency(),
                        body.notes(),
                        body.expectedVersionNumber()));
    }

    @PatchMapping("/pricing/fuel/{ruleGroupId}/deactivate")
    @Operation(summary = "Deactivate the current fuel delivery pricing rule while preserving version history")
    public AdminPricingService.FuelPricingDto deactivateFuelPricing(
            Authentication authentication,
            @PathVariable UUID ruleGroupId,
            @Valid @RequestBody DeactivateRuleBody body) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.deactivateFuelPricing(actor, ruleGroupId, body.expectedVersionNumber());
    }

    // --- Platform Commission Rules ---

    @GetMapping("/commissions")
    @Operation(summary = "List configurable platform commission rules by service type")
    public List<AdminPricingService.CommissionRuleDto> listCommissionRules(
            Authentication authentication,
            @RequestParam(defaultValue = "true") boolean currentOnly,
            @RequestParam(required = false) CatalogEnums.ServiceType serviceType) {
        adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.listCommissionRules(currentOnly, serviceType);
    }

    @GetMapping("/commissions/{ruleGroupId}/history")
    @Operation(summary = "List immutable version history for a platform commission rule")
    public List<AdminPricingService.CommissionRuleDto> listCommissionHistory(
            Authentication authentication, @PathVariable UUID ruleGroupId) {
        adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.listCommissionHistory(ruleGroupId);
    }

    @PostMapping("/commissions")
    @Operation(summary = "Create a configurable platform commission rule")
    public AdminPricingService.CommissionRuleDto createCommissionRule(
            Authentication authentication, @Valid @RequestBody CreateCommissionRuleBody body) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.createCommissionRule(
                actor,
                new AdminPricingService.SaveCommissionRuleRequest(
                        body.serviceType(), body.commissionPercentage(), body.basisDescription(), body.notes()));
    }

    @PutMapping("/commissions/{ruleGroupId}")
    @Operation(summary = "Publish a new version of a platform commission rule")
    public AdminPricingService.CommissionRuleDto updateCommissionRule(
            Authentication authentication,
            @PathVariable UUID ruleGroupId,
            @Valid @RequestBody UpdateCommissionRuleBody body) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.updateCommissionRule(
                actor,
                ruleGroupId,
                new AdminPricingService.UpdateCommissionRuleRequest(
                        body.commissionPercentage(),
                        body.basisDescription(),
                        body.notes(),
                        body.expectedVersionNumber()));
    }

    @PatchMapping("/commissions/{ruleGroupId}/deactivate")
    @Operation(summary = "Deactivate the current commission rule while preserving version history")
    public AdminPricingService.CommissionRuleDto deactivateCommissionRule(
            Authentication authentication,
            @PathVariable UUID ruleGroupId,
            @Valid @RequestBody DeactivateRuleBody body) {
        JwtPrincipal actor = adminAccessGuard.requireActiveAdmin(authentication);
        return pricingService.deactivateCommissionRule(actor, ruleGroupId, body.expectedVersionNumber());
    }

    public record DeactivateRuleBody(@NotNull Integer expectedVersionNumber) {}

    public record CreateMechanicPricingBody(
            @NotBlank @Size(max = 64) String serviceCode,
            @NotBlank @Size(max = 150) String title,
            @Size(max = 1000) String description,
            @NotNull VehicleCategory vehicleCategory,
            @NotNull @DecimalMin("0.00") BigDecimal fixedPrice,
            @Size(min = 3, max = 3) String currency) {}

    public record UpdateMechanicPricingBody(
            @NotBlank @Size(max = 150) String title,
            @Size(max = 1000) String description,
            @NotNull @DecimalMin("0.00") BigDecimal fixedPrice,
            @Size(min = 3, max = 3) String currency,
            @NotNull Integer expectedVersionNumber) {}

    public record CreateTowingPricingBody(
            @NotNull VehicleCategory vehicleCategory,
            TowTruckType towTruckType,
            @NotBlank @Size(max = 150) String title,
            @NotNull @DecimalMin("0.00") BigDecimal baseCharge,
            @NotNull @DecimalMin("0.00") BigDecimal includedBaseKm,
            @NotNull @DecimalMin("0.00") BigDecimal perKmRate,
            @NotNull @DecimalMin("0.00") BigDecimal minimumCharge,
            @Size(min = 3, max = 3) String currency) {}

    public record UpdateTowingPricingBody(
            @NotBlank @Size(max = 150) String title,
            @NotNull @DecimalMin("0.00") BigDecimal baseCharge,
            @NotNull @DecimalMin("0.00") BigDecimal includedBaseKm,
            @NotNull @DecimalMin("0.00") BigDecimal perKmRate,
            @NotNull @DecimalMin("0.00") BigDecimal minimumCharge,
            @Size(min = 3, max = 3) String currency,
            @NotNull Integer expectedVersionNumber) {}

    public record CreateFuelPricingBody(
            VehicleCategory vehicleCategory,
            @NotBlank @Size(max = 150) String title,
            @NotNull @DecimalMin("0.00") BigDecimal standardDeliveryFee,
            @Size(min = 3, max = 3) String currency,
            @Size(max = 1000) String notes) {}

    public record UpdateFuelPricingBody(
            @NotBlank @Size(max = 150) String title,
            @NotNull @DecimalMin("0.00") BigDecimal standardDeliveryFee,
            @Size(min = 3, max = 3) String currency,
            @Size(max = 1000) String notes,
            @NotNull Integer expectedVersionNumber) {}

    public record CreateCommissionRuleBody(
            @NotNull CatalogEnums.ServiceType serviceType,
            @NotNull @DecimalMin("0.00") @DecimalMax("100.00") BigDecimal commissionPercentage,
            @NotBlank @Size(max = 255) String basisDescription,
            @Size(max = 1000) String notes) {}

    public record UpdateCommissionRuleBody(
            @NotNull @DecimalMin("0.00") @DecimalMax("100.00") BigDecimal commissionPercentage,
            @NotBlank @Size(max = 255) String basisDescription,
            @Size(max = 1000) String notes,
            @NotNull Integer expectedVersionNumber) {}
}
