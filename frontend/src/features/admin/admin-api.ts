import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRoadRescueAuth } from "@/features/auth/use-roadrescue-auth";
import type {
  ApprovalStatus,
  OperatingMode,
  PreferredLanguage,
  ProviderType,
  TowTruckType,
  VehicleCategory,
} from "@/features/auth/types";
import { apiFetch } from "@/lib/api-client";
import type {
  AccountStatus,
  AccountSyncSummary,
  AdminAuditLog,
  AdminAuditOutcome,
  AdminCustomerDetail,
  AdminCustomerSummary,
  AdminDashboardStats,
  AdminProviderDetail,
  AdminProviderSummary,
  CommissionRule,
  FuelPricingRule,
  KeycloakSyncStatus,
  KnowledgeArticlePage,
  MechanicPricingRule,
  PageResponse,
  PartGrade,
  PlatformPolicy,
  PublishStatus,
  RepairKnowledgeArticle,
  ServiceType,
  SeverityLevel,
  SparePart,
  SparePartCategory,
  SparePartPage,
  SparePartUnit,
  SymptomCategory,
  TowingPricingRule,
  RecommendedServiceType,
  VehicleBrand,
  VehicleModel,
} from "./types";

function buildQuery(params: Record<string, string | number | boolean | undefined | null>) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      sp.set(key, String(value));
    }
  });
  const encoded = sp.toString();
  return encoded ? `?${encoded}` : "";
}

export function useAdminDashboardStats() {
  const { accessToken } = useRoadRescueAuth();
  return useQuery({
    queryKey: ["admin", "dashboard", "stats"],
    queryFn: () =>
      apiFetch<AdminDashboardStats>("/api/v1/admin/dashboard/stats", undefined, accessToken),
    enabled: Boolean(accessToken),
  });
}

export function useAdminCustomers(filters: {
  query?: string;
  accountStatus?: AccountStatus | "";
  onboardingStatus?: string;
  language?: PreferredLanguage | "";
  page?: number;
  size?: number;
}) {
  const { accessToken } = useRoadRescueAuth();
  const qs = buildQuery({
    query: filters.query,
    accountStatus: filters.accountStatus || undefined,
    onboardingStatus: filters.onboardingStatus || undefined,
    language: filters.language || undefined,
    page: filters.page ?? 0,
    size: filters.size ?? 20,
  });
  return useQuery({
    queryKey: ["admin", "customers", filters],
    queryFn: () =>
      apiFetch<PageResponse<AdminCustomerSummary>>(
        `/api/v1/admin/customers${qs}`,
        undefined,
        accessToken,
      ),
    enabled: Boolean(accessToken),
  });
}

export function useAdminCustomerDetail(userId: string | null) {
  const { accessToken } = useRoadRescueAuth();
  return useQuery({
    queryKey: ["admin", "customer", userId],
    queryFn: () =>
      apiFetch<AdminCustomerDetail>(`/api/v1/admin/customers/${userId}`, undefined, accessToken),
    enabled: Boolean(accessToken && userId),
  });
}

export function useUpdateCustomerStatus() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      userId: string;
      accountStatus: AccountStatus;
      reason?: string;
      version: number;
    }) =>
      apiFetch<AccountSyncSummary>(
        `/api/v1/admin/customers/${input.userId}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({
            accountStatus: input.accountStatus,
            reason: input.reason,
            version: input.version,
          }),
        },
        accessToken,
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin"] });
    },
  });
}

export function useAdminProviders(filters: {
  type?: ProviderType | "";
  status?: ApprovalStatus | "";
  operatingMode?: OperatingMode | "";
  syncStatus?: KeycloakSyncStatus | "";
  query?: string;
  page?: number;
  size?: number;
}) {
  const { accessToken } = useRoadRescueAuth();
  const qs = buildQuery({
    type: filters.type || undefined,
    status: filters.status || undefined,
    operatingMode: filters.operatingMode || undefined,
    syncStatus: filters.syncStatus || undefined,
    query: filters.query,
    page: filters.page ?? 0,
    size: filters.size ?? 20,
  });
  return useQuery({
    queryKey: ["admin", "providers", filters],
    queryFn: () =>
      apiFetch<PageResponse<AdminProviderSummary>>(
        `/api/v1/admin/providers${qs}`,
        undefined,
        accessToken,
      ),
    enabled: Boolean(accessToken),
  });
}

export function useAdminProviderDetail(providerId: string | null) {
  const { accessToken } = useRoadRescueAuth();
  return useQuery({
    queryKey: ["admin", "provider", providerId],
    queryFn: () =>
      apiFetch<AdminProviderDetail>(
        `/api/v1/admin/providers/${providerId}`,
        undefined,
        accessToken,
      ),
    enabled: Boolean(accessToken && providerId),
  });
}

export function useProviderChecklistMutation() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      providerId: string;
      items: Array<{ checkCode: string; verified: boolean; notes: string | null }>;
      verificationNotes: string;
      version: number;
    }) =>
      apiFetch<AdminProviderDetail>(
        `/api/v1/admin/providers/${input.providerId}/verification`,
        {
          method: "PUT",
          body: JSON.stringify({
            items: input.items,
            verificationNotes: input.verificationNotes,
            version: input.version,
          }),
        },
        accessToken,
      ),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ["admin", "provider", vars.providerId] });
      void qc.invalidateQueries({ queryKey: ["admin", "providers"] });
      void qc.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      void qc.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
    },
  });
}

export function useProviderDecisionMutation() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      providerId: string;
      action: "approve" | "reject" | "suspend" | "reactivate";
      reason?: string;
      notes?: string;
      version: number;
    }) =>
      apiFetch<AdminProviderDetail>(
        `/api/v1/admin/providers/${input.providerId}/${input.action}`,
        {
          method: "POST",
          body: JSON.stringify({
            reason: input.reason,
            notes: input.notes,
            version: input.version,
          }),
        },
        accessToken,
      ),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ["admin", "provider", vars.providerId] });
      void qc.invalidateQueries({ queryKey: ["admin", "providers"] });
      void qc.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      void qc.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
    },
  });
}

export function useProviderAccountStatusMutation() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      providerId: string;
      accountStatus: AccountStatus;
      reason?: string;
      version: number;
    }) =>
      apiFetch<AccountSyncSummary>(
        `/api/v1/admin/providers/${input.providerId}/account-status`,
        {
          method: "PATCH",
          body: JSON.stringify({
            accountStatus: input.accountStatus,
            reason: input.reason,
            version: input.version,
          }),
        },
        accessToken,
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin"] });
    },
  });
}

export function useRetryKeycloakSyncMutation() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) =>
      apiFetch<AccountSyncSummary>(
        `/api/v1/admin/accounts/${userId}/sync-keycloak`,
        { method: "POST" },
        accessToken,
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin"] });
    },
  });
}

export function useAdminVehicleBrands(filters?: { active?: string; query?: string }) {
  const { accessToken } = useRoadRescueAuth();
  const qs = buildQuery({ active: filters?.active || undefined, query: filters?.query });
  return useQuery({
    queryKey: ["admin", "vehicles", "brands", filters],
    queryFn: () =>
      apiFetch<VehicleBrand[]>(`/api/v1/admin/vehicles/brands${qs}`, undefined, accessToken),
    enabled: Boolean(accessToken),
  });
}

export function useCreateVehicleBrand() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; countryOfOrigin?: string }) =>
      apiFetch<VehicleBrand>(
        "/api/v1/admin/vehicles/brands",
        { method: "POST", body: JSON.stringify(input) },
        accessToken,
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "vehicles"] });
      void qc.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      void qc.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
    },
  });
}

export function useToggleVehicleBrandActive() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { brandId: string; active: boolean; version: number }) =>
      apiFetch<VehicleBrand>(
        `/api/v1/admin/vehicles/brands/${input.brandId}/active`,
        {
          method: "PATCH",
          body: JSON.stringify({ active: input.active, version: input.version }),
        },
        accessToken,
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "vehicles"] });
      void qc.invalidateQueries({ queryKey: ["admin", "dashboard"] });
    },
  });
}

export function useAdminVehicleModels(filters: {
  brandId?: string;
  category?: VehicleCategory | "";
  active?: string;
  query?: string;
  page?: number;
}) {
  const { accessToken } = useRoadRescueAuth();
  const qs = buildQuery({
    brandId: filters.brandId || undefined,
    category: filters.category || undefined,
    active: filters.active || undefined,
    query: filters.query,
    page: filters.page ?? 0,
    size: 20,
  });
  return useQuery({
    queryKey: ["admin", "vehicles", "models", filters],
    queryFn: () =>
      apiFetch<PageResponse<VehicleModel>>(
        `/api/v1/admin/vehicles/models${qs}`,
        undefined,
        accessToken,
      ),
    enabled: Boolean(accessToken),
  });
}

export function useCreateVehicleModel() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      brandId: string;
      name: string;
      vehicleCategory: VehicleCategory;
      yearFrom?: number | null;
      yearTo?: number | null;
    }) =>
      apiFetch<VehicleModel>(
        "/api/v1/admin/vehicles/models",
        { method: "POST", body: JSON.stringify(input) },
        accessToken,
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "vehicles"] });
      void qc.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      void qc.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
    },
  });
}

export function useToggleVehicleModelActive() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { modelId: string; active: boolean; version: number }) =>
      apiFetch<VehicleModel>(
        `/api/v1/admin/vehicles/models/${input.modelId}/active`,
        {
          method: "PATCH",
          body: JSON.stringify({ active: input.active, version: input.version }),
        },
        accessToken,
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "vehicles"] });
    },
  });
}

export function useMechanicPricing(filters?: {
  currentOnly?: boolean;
  vehicleCategory?: VehicleCategory | "";
  query?: string;
}) {
  const { accessToken } = useRoadRescueAuth();
  const qs = buildQuery({
    currentOnly: filters?.currentOnly ?? true,
    vehicleCategory: filters?.vehicleCategory || undefined,
    query: filters?.query,
  });
  return useQuery({
    queryKey: ["admin", "pricing", "mechanics", filters],
    queryFn: () =>
      apiFetch<MechanicPricingRule[]>(
        `/api/v1/admin/pricing/mechanics${qs}`,
        undefined,
        accessToken,
      ),
    enabled: Boolean(accessToken),
  });
}

export function useMechanicPricingHistory(ruleGroupId: string | null) {
  const { accessToken } = useRoadRescueAuth();
  return useQuery({
    queryKey: ["admin", "pricing", "mechanics", "history", ruleGroupId],
    queryFn: () =>
      apiFetch<MechanicPricingRule[]>(
        `/api/v1/admin/pricing/mechanics/${ruleGroupId}/history`,
        undefined,
        accessToken,
      ),
    enabled: Boolean(accessToken && ruleGroupId),
  });
}

export function useCreateMechanicPricing() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      serviceCode: string;
      title: string;
      description?: string;
      vehicleCategory: VehicleCategory;
      fixedPrice: number;
      currency?: string;
    }) =>
      apiFetch<MechanicPricingRule>(
        "/api/v1/admin/pricing/mechanics",
        { method: "POST", body: JSON.stringify(input) },
        accessToken,
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function useUpdateMechanicPricing() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      ruleGroupId: string;
      title: string;
      description?: string;
      fixedPrice: number;
      currency?: string;
      expectedVersionNumber: number;
    }) =>
      apiFetch<MechanicPricingRule>(
        `/api/v1/admin/pricing/mechanics/${input.ruleGroupId}`,
        {
          method: "PUT",
          body: JSON.stringify({
            title: input.title,
            description: input.description,
            fixedPrice: input.fixedPrice,
            currency: input.currency,
            expectedVersionNumber: input.expectedVersionNumber,
          }),
        },
        accessToken,
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function useTowingPricing(filters?: {
  currentOnly?: boolean;
  vehicleCategory?: VehicleCategory | "";
}) {
  const { accessToken } = useRoadRescueAuth();
  const qs = buildQuery({
    currentOnly: filters?.currentOnly ?? true,
    vehicleCategory: filters?.vehicleCategory || undefined,
  });
  return useQuery({
    queryKey: ["admin", "pricing", "towing", filters],
    queryFn: () =>
      apiFetch<TowingPricingRule[]>(`/api/v1/admin/pricing/towing${qs}`, undefined, accessToken),
    enabled: Boolean(accessToken),
  });
}

export function useCreateTowingPricing() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      vehicleCategory: VehicleCategory;
      towTruckType?: TowTruckType | null;
      title: string;
      baseCharge: number;
      includedBaseKm: number;
      perKmRate: number;
      minimumCharge: number;
      currency?: string;
    }) =>
      apiFetch<TowingPricingRule>(
        "/api/v1/admin/pricing/towing",
        { method: "POST", body: JSON.stringify(input) },
        accessToken,
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function useUpdateTowingPricing() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      ruleGroupId: string;
      title: string;
      baseCharge: number;
      includedBaseKm: number;
      perKmRate: number;
      minimumCharge: number;
      currency?: string;
      expectedVersionNumber: number;
    }) =>
      apiFetch<TowingPricingRule>(
        `/api/v1/admin/pricing/towing/${input.ruleGroupId}`,
        {
          method: "PUT",
          body: JSON.stringify({
            title: input.title,
            baseCharge: input.baseCharge,
            includedBaseKm: input.includedBaseKm,
            perKmRate: input.perKmRate,
            minimumCharge: input.minimumCharge,
            currency: input.currency,
            expectedVersionNumber: input.expectedVersionNumber,
          }),
        },
        accessToken,
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function useFuelPricing(filters?: {
  currentOnly?: boolean;
  vehicleCategory?: VehicleCategory | "";
}) {
  const { accessToken } = useRoadRescueAuth();
  const qs = buildQuery({
    currentOnly: filters?.currentOnly ?? true,
    vehicleCategory: filters?.vehicleCategory || undefined,
  });
  return useQuery({
    queryKey: ["admin", "pricing", "fuel", filters],
    queryFn: () =>
      apiFetch<FuelPricingRule[]>(`/api/v1/admin/pricing/fuel${qs}`, undefined, accessToken),
    enabled: Boolean(accessToken),
  });
}

export function useCreateFuelPricing() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      vehicleCategory?: VehicleCategory | null;
      title: string;
      standardDeliveryFee: number;
      currency?: string;
      notes?: string;
    }) =>
      apiFetch<FuelPricingRule>(
        "/api/v1/admin/pricing/fuel",
        { method: "POST", body: JSON.stringify(input) },
        accessToken,
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function useUpdateFuelPricing() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      ruleGroupId: string;
      title: string;
      standardDeliveryFee: number;
      currency?: string;
      notes?: string;
      expectedVersionNumber: number;
    }) =>
      apiFetch<FuelPricingRule>(
        `/api/v1/admin/pricing/fuel/${input.ruleGroupId}`,
        {
          method: "PUT",
          body: JSON.stringify({
            title: input.title,
            standardDeliveryFee: input.standardDeliveryFee,
            currency: input.currency,
            notes: input.notes,
            expectedVersionNumber: input.expectedVersionNumber,
          }),
        },
        accessToken,
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function useCommissionRules(filters?: {
  currentOnly?: boolean;
  serviceType?: ServiceType | "";
}) {
  const { accessToken } = useRoadRescueAuth();
  const qs = buildQuery({
    currentOnly: filters?.currentOnly ?? true,
    serviceType: filters?.serviceType || undefined,
  });
  return useQuery({
    queryKey: ["admin", "commissions", filters],
    queryFn: () =>
      apiFetch<CommissionRule[]>(`/api/v1/admin/commissions${qs}`, undefined, accessToken),
    enabled: Boolean(accessToken),
  });
}

export function useCreateCommissionRule() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      serviceType: ServiceType;
      commissionPercentage: number;
      basisDescription: string;
      notes?: string;
    }) =>
      apiFetch<CommissionRule>(
        "/api/v1/admin/commissions",
        { method: "POST", body: JSON.stringify(input) },
        accessToken,
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function useUpdateCommissionRule() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      ruleGroupId: string;
      commissionPercentage: number;
      basisDescription: string;
      notes?: string;
      expectedVersionNumber: number;
    }) =>
      apiFetch<CommissionRule>(
        `/api/v1/admin/commissions/${input.ruleGroupId}`,
        {
          method: "PUT",
          body: JSON.stringify({
            commissionPercentage: input.commissionPercentage,
            basisDescription: input.basisDescription,
            notes: input.notes,
            expectedVersionNumber: input.expectedVersionNumber,
          }),
        },
        accessToken,
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function usePlatformPolicies() {
  const { accessToken } = useRoadRescueAuth();
  return useQuery({
    queryKey: ["admin", "policies"],
    queryFn: () => apiFetch<PlatformPolicy[]>("/api/v1/admin/policies", undefined, accessToken),
    enabled: Boolean(accessToken),
  });
}

export function useUpdatePlatformPolicy() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      policyKey: string;
      policyValue: string;
      description?: string;
      version: number;
    }) =>
      apiFetch<PlatformPolicy>(
        `/api/v1/admin/policies/${input.policyKey}`,
        {
          method: "PUT",
          body: JSON.stringify({
            policyValue: input.policyValue,
            description: input.description,
            version: input.version,
          }),
        },
        accessToken,
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function useAdminSpareParts(filters: {
  category?: SparePartCategory | "";
  vehicleCategory?: VehicleCategory | "";
  active?: string;
  query?: string;
  page?: number;
}) {
  const { accessToken } = useRoadRescueAuth();
  const qs = buildQuery({
    category: filters.category || undefined,
    vehicleCategory: filters.vehicleCategory || undefined,
    active: filters.active || undefined,
    query: filters.query,
    page: filters.page ?? 0,
    size: 20,
  });
  return useQuery({
    queryKey: ["admin", "spare-parts", filters],
    queryFn: () =>
      apiFetch<SparePartPage>(`/api/v1/admin/spare-parts${qs}`, undefined, accessToken),
    enabled: Boolean(accessToken),
  });
}

export function useCreateSparePart() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      partCode: string;
      partName: string;
      category: SparePartCategory;
      vehicleCategory: VehicleCategory;
      brandId?: string | null;
      compatibleModelNote?: string;
      unit: SparePartUnit;
      minIndicativePrice: number;
      maxIndicativePrice: number;
      currency?: string;
      partGrade: PartGrade;
      notes?: string;
    }) =>
      apiFetch<SparePart>(
        "/api/v1/admin/spare-parts",
        { method: "POST", body: JSON.stringify(input) },
        accessToken,
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function useToggleSparePartActive() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { partId: string; active: boolean; version: number }) =>
      apiFetch<SparePart>(
        `/api/v1/admin/spare-parts/${input.partId}/active`,
        {
          method: "PATCH",
          body: JSON.stringify({ active: input.active, version: input.version }),
        },
        accessToken,
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function useAdminKnowledgeArticles(filters: {
  vehicleCategory?: VehicleCategory | "";
  symptomCategory?: SymptomCategory | "";
  language?: PreferredLanguage | "";
  publishStatus?: PublishStatus | "";
  query?: string;
  page?: number;
}) {
  const { accessToken } = useRoadRescueAuth();
  const qs = buildQuery({
    vehicleCategory: filters.vehicleCategory || undefined,
    symptomCategory: filters.symptomCategory || undefined,
    language: filters.language || undefined,
    publishStatus: filters.publishStatus || undefined,
    query: filters.query,
    page: filters.page ?? 0,
    size: 20,
  });
  return useQuery({
    queryKey: ["admin", "knowledge-articles", filters],
    queryFn: () =>
      apiFetch<KnowledgeArticlePage>(
        `/api/v1/admin/knowledge-articles${qs}`,
        undefined,
        accessToken,
      ),
    enabled: Boolean(accessToken),
  });
}

export function useCreateKnowledgeArticle() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      title: string;
      vehicleCategory?: VehicleCategory | null;
      symptomCategory: SymptomCategory;
      language: PreferredLanguage;
      severityLevel: SeverityLevel;
      summary: string;
      symptomsMarkdown: string;
      safeChecksMarkdown: string;
      doNotDoMarkdown: string;
      recommendedServiceType: RecommendedServiceType;
      sourceReference?: string;
      publishStatus?: PublishStatus;
    }) =>
      apiFetch<RepairKnowledgeArticle>(
        "/api/v1/admin/knowledge-articles",
        { method: "POST", body: JSON.stringify(input) },
        accessToken,
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function useUpdateKnowledgePublishStatus() {
  const { accessToken } = useRoadRescueAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { articleId: string; publishStatus: PublishStatus; version: number }) =>
      apiFetch<RepairKnowledgeArticle>(
        `/api/v1/admin/knowledge-articles/${input.articleId}/publish-status`,
        {
          method: "PATCH",
          body: JSON.stringify({
            publishStatus: input.publishStatus,
            version: input.version,
          }),
        },
        accessToken,
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function useAdminAuditLogs(filters: {
  actionType?: string;
  targetType?: string;
  outcome?: AdminAuditOutcome | "";
  actor?: string;
  page?: number;
  size?: number;
}) {
  const { accessToken } = useRoadRescueAuth();
  const qs = buildQuery({
    actionType: filters.actionType,
    targetType: filters.targetType,
    outcome: filters.outcome || undefined,
    actor: filters.actor,
    page: filters.page ?? 0,
    size: filters.size ?? 25,
  });
  return useQuery({
    queryKey: ["admin", "audit-logs", filters],
    queryFn: () =>
      apiFetch<PageResponse<AdminAuditLog>>(
        `/api/v1/admin/audit-logs${qs}`,
        undefined,
        accessToken,
      ),
    enabled: Boolean(accessToken),
  });
}
