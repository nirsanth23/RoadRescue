import type {
  ApprovalStatus,
  FuelType,
  OperatingMode,
  PreferredLanguage,
  ProviderType,
  TowTruckType,
  UserRole,
  VehicleCategory,
} from "@/features/auth/types";

export type AccountStatus = "ACTIVE" | "SUSPENDED";
export type KeycloakSyncStatus = "SYNCED" | "SUSPEND_SYNC_PENDING" | "REACTIVATE_SYNC_PENDING";
export type OnboardingStatus = "INTENT_BOUND" | "ROLE_SYNC_PENDING" | "COMPLETED";

export type ServiceType = "MECHANIC_REPAIR" | "TOWING" | "FUEL_DELIVERY";
export type SparePartCategory =
  "BATTERY" | "TYRE" | "BRAKE" | "IGNITION" | "FLUID_FILTER" | "BELT_HOSE" | "ELECTRICAL" | "OTHER";
export type SparePartUnit = "PIECE" | "SET" | "LITRE";
export type PartGrade = "OEM" | "AFTERMARKET" | "BOTH";
export type PolicyValueType = "INTEGER" | "DECIMAL" | "BOOLEAN" | "STRING";

export type SymptomCategory =
  | "ENGINE_NO_START"
  | "BATTERY_ELECTRICAL"
  | "FLAT_TYRE"
  | "OVERHEATING"
  | "FUEL_ISSUE"
  | "BRAKES_STEERING"
  | "TRANSMISSION"
  | "GENERAL";

export type SeverityLevel =
  "LOW_DIY_SAFE" | "MODERATE_INSPECT" | "HIGH_TOW_RECOMMENDED" | "CRITICAL_STOP_DRIVING";

export type RecommendedServiceType = "ROADSIDE_REPAIR" | "TOWING" | "FUEL_DELIVERY";
export type PublishStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export type EmbeddingStatus = "PENDING_EMBEDDING" | "SYNCED" | "STALE";
export type AdminAuditOutcome = "SUCCESS" | "FAILED" | "PARTIAL_FAILURE";

export interface PageResponse<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface AdminAuditLog {
  id: number;
  actorSubject: string;
  actorEmail: string;
  actionType: string;
  targetType: string;
  targetId: string;
  outcome: AdminAuditOutcome;
  summary: string;
  beforeState: string | null;
  afterState: string | null;
  failureDetail: string | null;
  createdAt: string;
}

export interface AdminDashboardStats {
  customers: {
    total: number;
    active: number;
    suspended: number;
    onboardingCompleted: number;
  };
  providers: {
    total: number;
    pendingApproval: number;
    approved: number;
    rejected: number;
    suspended: number;
    mechanicTotal: number;
    towingTotal: number;
    fuelTotal: number;
  };
  catalog: {
    activeBrands: number;
    activeModels: number;
    activePricingRules: number;
    activeCommissionRules: number;
    activeSpareParts: number;
    configuredPolicies: number;
    publishedKnowledgeArticles: number;
  };
  keycloakSyncAttentionCount: number;
  pendingProviders: Array<{
    id: string;
    displayName: string;
    providerType: ProviderType;
    serviceCity: string;
    serviceDistrict: string;
    createdAt: string;
  }>;
  recentAuditLogs: AdminAuditLog[];
  futureModules: Array<{
    moduleKey: string;
    title: string;
    status: string;
    targetPhase: string;
    note: string;
  }>;
}

export interface AdminCustomerSummary {
  userId: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  phoneNumber: string | null;
  preferredLanguage: PreferredLanguage;
  city: string | null;
  onboardingStatus: OnboardingStatus;
  accountStatus: AccountStatus;
  keycloakSyncStatus: KeycloakSyncStatus;
  createdAt: string;
  version: number;
}

export interface AdminCustomerDetail extends AdminCustomerSummary {
  keycloakSubject: string;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  accountStatusReason: string | null;
  syncErrorDetail: string | null;
  statusUpdatedAt: string | null;
  statusUpdatedBySubject: string | null;
  updatedAt: string;
}

export interface AccountSyncSummary {
  userId: string;
  email: string | null;
  fullName: string | null;
  primaryRole: UserRole;
  accountStatus: AccountStatus;
  keycloakSyncStatus: KeycloakSyncStatus;
  statusReason: string | null;
  syncErrorDetail: string | null;
  statusUpdatedAt: string | null;
  version: number;
}

export interface AdminProviderSummary {
  providerId: string;
  userId: string;
  email: string;
  fullName: string;
  phoneNumber: string | null;
  providerType: ProviderType;
  operatingMode: OperatingMode | null;
  approvalStatus: ApprovalStatus;
  accountStatus: AccountStatus;
  keycloakSyncStatus: KeycloakSyncStatus;
  displayName: string;
  businessName: string | null;
  identityVerified: boolean;
  licenceVerified: boolean;
  canOperate: boolean;
  serviceCity: string;
  serviceDistrict: string;
  serviceRadiusKm: number;
  createdAt: string;
  version: number;
}

export interface ProviderChecklistItem {
  checkCode: string;
  label: string;
  applicable: boolean;
  mandatoryForApproval: boolean;
  verified: boolean;
  guidance: string;
  notes: string | null;
  verifiedAt: string | null;
  verifiedBySubject: string | null;
}

export interface AdminProviderDetail {
  providerId: string;
  userId: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  phoneNumber: string | null;
  preferredLanguage: PreferredLanguage;
  accountStatus: AccountStatus;
  keycloakSyncStatus: KeycloakSyncStatus;
  accountStatusReason: string | null;
  syncErrorDetail: string | null;
  accountVersion: number;
  providerType: ProviderType;
  operatingMode: OperatingMode | null;
  approvalStatus: ApprovalStatus;
  displayName: string;
  businessName: string | null;
  businessRegistrationNumber: string | null;
  nationalIdNumber: string;
  identityVerified: boolean;
  licenceVerified: boolean;
  canOperate: boolean;
  serviceCity: string;
  serviceDistrict: string;
  serviceRadiusKm: number;
  supportedVehicleCategories: VehicleCategory[];
  verificationNotes: string | null;
  rejectionReason: string | null;
  reviewedAt: string | null;
  reviewedBySubject: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  mechanicDetails: {
    mobileServiceAvailable: boolean;
    workshopAddress: string | null;
    tradeCertificateNumber: string | null;
    driversLicenceNumber: string | null;
    yearsOfExperience: number;
    specializations: string[];
  } | null;
  towingDetails: {
    vehicleRegistrationNumber: string;
    towTruckType: TowTruckType;
    commercialDriverLicenceNumber: string;
    carrierPermitNumber: string;
    maxLoadTonnes: number;
  } | null;
  fuelDetails: {
    fuelStationAffiliation: string | null;
    deliveryVehicleRegistration: string;
    fuelTransportPermitNumber: string;
    driversLicenceNumber: string;
    maxContainerLitres: number | null;
    supportedFuelTypes: FuelType[];
  } | null;
  checklist: ProviderChecklistItem[];
}

export interface VehicleBrand {
  id: string;
  name: string;
  slug: string;
  countryOfOrigin: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface VehicleModel {
  id: string;
  brandId: string;
  brandName: string;
  name: string;
  vehicleCategory: VehicleCategory;
  yearFrom: number | null;
  yearTo: number | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface MechanicPricingRule {
  id: string;
  ruleGroupId: string;
  versionNumber: number;
  serviceCode: string;
  title: string;
  description: string | null;
  vehicleCategory: VehicleCategory;
  fixedPrice: number;
  currency: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  current: boolean;
  createdBySubject: string;
  createdAt: string;
}

export interface TowingPricingRule {
  id: string;
  ruleGroupId: string;
  versionNumber: number;
  vehicleCategory: VehicleCategory;
  towTruckType: TowTruckType | null;
  title: string;
  baseCharge: number;
  includedBaseKm: number;
  perKmRate: number;
  minimumCharge: number;
  currency: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  current: boolean;
  createdBySubject: string;
  createdAt: string;
}

export interface FuelPricingRule {
  id: string;
  ruleGroupId: string;
  versionNumber: number;
  vehicleCategory: VehicleCategory | null;
  title: string;
  standardDeliveryFee: number;
  currency: string;
  notes: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  current: boolean;
  createdBySubject: string;
  createdAt: string;
}

export interface CommissionRule {
  id: string;
  ruleGroupId: string;
  versionNumber: number;
  serviceType: ServiceType;
  commissionPercentage: number;
  basisDescription: string;
  notes: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  current: boolean;
  createdBySubject: string;
  createdAt: string;
}

export interface SparePart {
  id: string;
  partCode: string;
  partName: string;
  category: SparePartCategory;
  vehicleCategory: VehicleCategory;
  brandId: string | null;
  brandName: string | null;
  compatibleModelNote: string | null;
  unit: SparePartUnit;
  minIndicativePrice: number;
  maxIndicativePrice: number;
  currency: string;
  partGrade: PartGrade;
  notes: string | null;
  active: boolean;
  indicativeReferenceOnly: boolean;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface SparePartPage {
  indicativeNotice: string;
  items: SparePart[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface PlatformPolicy {
  policyKey: string;
  policyValue: string;
  valueType: PolicyValueType;
  unit: string | null;
  description: string;
  updatedBySubject: string | null;
  updatedAt: string;
  version: number;
}

export interface RepairKnowledgeArticle {
  id: string;
  slug: string;
  title: string;
  vehicleCategory: VehicleCategory | null;
  symptomCategory: SymptomCategory;
  language: PreferredLanguage;
  severityLevel: SeverityLevel;
  summary: string;
  symptomsMarkdown: string;
  safeChecksMarkdown: string;
  doNotDoMarkdown: string;
  recommendedServiceType: RecommendedServiceType;
  sourceReference: string | null;
  publishStatus: PublishStatus;
  embeddingStatus: EmbeddingStatus;
  createdBySubject: string;
  updatedBySubject: string;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface KnowledgeArticlePage {
  items: RepairKnowledgeArticle[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
