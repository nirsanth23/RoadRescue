package com.roadrescue.admin.dashboard;

import com.roadrescue.admin.audit.AdminAccessGuard;
import com.roadrescue.admin.audit.AdminAuditController;
import com.roadrescue.admin.audit.AdminAuditLogRepository;
import com.roadrescue.admin.catalog.FuelDeliveryPricingRuleRepository;
import com.roadrescue.admin.catalog.MechanicStandardPricingRepository;
import com.roadrescue.admin.catalog.PlatformCommissionRuleRepository;
import com.roadrescue.admin.catalog.PlatformPolicyRepository;
import com.roadrescue.admin.catalog.SparePartCatalogRepository;
import com.roadrescue.admin.catalog.TowingPricingRuleRepository;
import com.roadrescue.admin.catalog.VehicleBrandRepository;
import com.roadrescue.admin.catalog.VehicleModelRepository;
import com.roadrescue.admin.knowledge.KnowledgeEnums;
import com.roadrescue.admin.knowledge.RepairKnowledgeArticleRepository;
import com.roadrescue.auth.AccountStatus;
import com.roadrescue.auth.KeycloakSyncStatus;
import com.roadrescue.auth.OnboardingStatus;
import com.roadrescue.auth.UserAccountRepository;
import com.roadrescue.auth.UserRole;
import com.roadrescue.provider.ApprovalStatus;
import com.roadrescue.provider.ProviderType;
import com.roadrescue.provider.ServiceProviderEntity;
import com.roadrescue.provider.ServiceProviderRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/dashboard")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin Dashboard", description = "PostgreSQL-backed platform overview and governance metrics")
public class AdminDashboardController {

    private final AdminAccessGuard adminAccessGuard;
    private final UserAccountRepository userAccountRepository;
    private final ServiceProviderRepository providerRepository;
    private final VehicleBrandRepository brandRepository;
    private final VehicleModelRepository modelRepository;
    private final MechanicStandardPricingRepository mechanicPricingRepository;
    private final TowingPricingRuleRepository towingPricingRepository;
    private final FuelDeliveryPricingRuleRepository fuelPricingRepository;
    private final PlatformCommissionRuleRepository commissionRuleRepository;
    private final SparePartCatalogRepository sparePartRepository;
    private final PlatformPolicyRepository policyRepository;
    private final RepairKnowledgeArticleRepository knowledgeRepository;
    private final AdminAuditLogRepository auditLogRepository;

    public AdminDashboardController(
            AdminAccessGuard adminAccessGuard,
            UserAccountRepository userAccountRepository,
            ServiceProviderRepository providerRepository,
            VehicleBrandRepository brandRepository,
            VehicleModelRepository modelRepository,
            MechanicStandardPricingRepository mechanicPricingRepository,
            TowingPricingRuleRepository towingPricingRepository,
            FuelDeliveryPricingRuleRepository fuelPricingRepository,
            PlatformCommissionRuleRepository commissionRuleRepository,
            SparePartCatalogRepository sparePartRepository,
            PlatformPolicyRepository policyRepository,
            RepairKnowledgeArticleRepository knowledgeRepository,
            AdminAuditLogRepository auditLogRepository) {
        this.adminAccessGuard = adminAccessGuard;
        this.userAccountRepository = userAccountRepository;
        this.providerRepository = providerRepository;
        this.brandRepository = brandRepository;
        this.modelRepository = modelRepository;
        this.mechanicPricingRepository = mechanicPricingRepository;
        this.towingPricingRepository = towingPricingRepository;
        this.fuelPricingRepository = fuelPricingRepository;
        this.commissionRuleRepository = commissionRuleRepository;
        this.sparePartRepository = sparePartRepository;
        this.policyRepository = policyRepository;
        this.knowledgeRepository = knowledgeRepository;
        this.auditLogRepository = auditLogRepository;
    }

    @GetMapping("/stats")
    @Transactional(readOnly = true)
    @Operation(summary = "Return real PostgreSQL-backed admin overview statistics and pending queues")
    public AdminDashboardStatsDto getStats(Authentication authentication) {
        adminAccessGuard.requireActiveAdmin(authentication);

        CustomerSummaryDto customers = new CustomerSummaryDto(
                userAccountRepository.countByPrimaryRole(UserRole.CUSTOMER),
                userAccountRepository.countByPrimaryRoleAndAccountStatus(UserRole.CUSTOMER, AccountStatus.ACTIVE),
                userAccountRepository.countByPrimaryRoleAndAccountStatus(UserRole.CUSTOMER, AccountStatus.SUSPENDED),
                userAccountRepository.countByPrimaryRoleAndOnboardingStatus(
                        UserRole.CUSTOMER, OnboardingStatus.COMPLETED));

        ProviderSummaryDto providers = new ProviderSummaryDto(
                providerRepository.count(),
                providerRepository.countByApprovalStatus(ApprovalStatus.PENDING_APPROVAL),
                providerRepository.countByApprovalStatus(ApprovalStatus.APPROVED),
                providerRepository.countByApprovalStatus(ApprovalStatus.REJECTED),
                providerRepository.countByApprovalStatus(ApprovalStatus.SUSPENDED),
                providerRepository.countByProviderType(ProviderType.MECHANIC),
                providerRepository.countByProviderType(ProviderType.TOWING_PROVIDER),
                providerRepository.countByProviderType(ProviderType.FUEL_SUPPLIER));

        long activePricingRules = mechanicPricingRepository.countByCurrentTrue()
                + towingPricingRepository.countByCurrentTrue()
                + fuelPricingRepository.countByCurrentTrue();

        CatalogSummaryDto catalog = new CatalogSummaryDto(
                brandRepository.countByActiveTrue(),
                modelRepository.countByActiveTrue(),
                activePricingRules,
                commissionRuleRepository.countByCurrentTrue(),
                sparePartRepository.countByActiveTrue(),
                policyRepository.count(),
                knowledgeRepository.countByPublishStatus(KnowledgeEnums.PublishStatus.PUBLISHED));

        List<PendingProviderQueueItemDto> pendingQueue =
                providerRepository.findTop5ByApprovalStatusOrderByCreatedAtAsc(ApprovalStatus.PENDING_APPROVAL).stream()
                        .map(PendingProviderQueueItemDto::from)
                        .toList();

        List<AdminAuditController.AdminAuditLogDto> recentAuditLogs =
                auditLogRepository.findTop10ByOrderByCreatedAtDescIdDesc().stream()
                        .map(AdminAuditController.AdminAuditLogDto::fromEntity)
                        .toList();

        List<FutureModuleStatusDto> futureModules = List.of(
                new FutureModuleStatusDto(
                        "SERVICE_OPERATIONS",
                        "Service Requests & Dispatch",
                        "NOT_YET_ACTIVE",
                        "Phase 4 & Phases 6-9",
                        "Roadside repair, towing, and emergency fuel request workflows begin in later phases."),
                new FutureModuleStatusDto(
                        "PAYMENTS_SETTLEMENTS",
                        "Online Payments & Commission Ledger",
                        "NOT_YET_ACTIVE",
                        "Phase 10",
                        "PayHere payment capture and commission settlement accounting are deferred to Phase 10."),
                new FutureModuleStatusDto(
                        "RATINGS_COMPLAINTS",
                        "Provider Ratings & Customer Complaints",
                        "NOT_YET_ACTIVE",
                        "Future Service Phases",
                        "Ratings, quality reviews, and quantity-mismatch disputes activate with live bookings."),
                new FutureModuleStatusDto(
                        "AI_RAG_PIPELINE",
                        "Repair Knowledge Vector Indexing",
                        "NOT_YET_ACTIVE",
                        "Phases 5 & 11",
                        "Published knowledge articles will be embedded into pgvector once Spring AI is enabled."));

        return new AdminDashboardStatsDto(
                customers,
                providers,
                catalog,
                userAccountRepository.countByKeycloakSyncStatusNot(KeycloakSyncStatus.SYNCED),
                pendingQueue,
                recentAuditLogs,
                futureModules);
    }

    public record CustomerSummaryDto(long total, long active, long suspended, long onboardingCompleted) {}

    public record ProviderSummaryDto(
            long total,
            long pendingApproval,
            long approved,
            long rejected,
            long suspended,
            long mechanicTotal,
            long towingTotal,
            long fuelTotal) {}

    public record CatalogSummaryDto(
            long activeBrands,
            long activeModels,
            long activePricingRules,
            long activeCommissionRules,
            long activeSpareParts,
            long configuredPolicies,
            long publishedKnowledgeArticles) {}

    public record PendingProviderQueueItemDto(
            UUID id,
            String displayName,
            ProviderType providerType,
            String serviceCity,
            String serviceDistrict,
            Instant createdAt) {
        public static PendingProviderQueueItemDto from(ServiceProviderEntity entity) {
            return new PendingProviderQueueItemDto(
                    entity.getId(),
                    entity.getDisplayName(),
                    entity.getProviderType(),
                    entity.getServiceCity(),
                    entity.getServiceDistrict(),
                    entity.getCreatedAt());
        }
    }

    public record FutureModuleStatusDto(
            String moduleKey, String title, String status, String targetPhase, String note) {}

    public record AdminDashboardStatsDto(
            CustomerSummaryDto customers,
            ProviderSummaryDto providers,
            CatalogSummaryDto catalog,
            long keycloakSyncAttentionCount,
            List<PendingProviderQueueItemDto> pendingProviders,
            List<AdminAuditController.AdminAuditLogDto> recentAuditLogs,
            List<FutureModuleStatusDto> futureModules) {}
}
