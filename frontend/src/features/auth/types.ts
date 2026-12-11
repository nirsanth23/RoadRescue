export type UserRole = "ADMIN" | "CUSTOMER" | "MECHANIC" | "TOWING_PROVIDER" | "FUEL_SUPPLIER";
export type OnboardingRole = Exclude<UserRole, "ADMIN">;
export type ProviderType = "MECHANIC" | "TOWING_PROVIDER" | "FUEL_SUPPLIER";
export type OperatingMode = "INDIVIDUAL" | "BUSINESS";
export type ApprovalStatus = "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "SUSPENDED";
export type PreferredLanguage = "EN" | "TA" | "SI";
export type VehicleCategory = "MOTORCYCLE" | "THREE_WHEELER" | "CAR" | "MINIVAN";
export type OnboardingStatus = "INTENT_BOUND" | "ROLE_SYNC_PENDING" | "COMPLETED";
export type TowTruckType = "FLATBED" | "WHEEL_LIFT" | "INTEGRATED" | "HEAVY_RECOVERY";
export type FuelType = "PETROL_92" | "PETROL_95" | "AUTO_DIESEL" | "SUPER_DIESEL";

export interface ProviderSummary {
  id: string;
  providerType: ProviderType;
  operatingMode: OperatingMode | null;
  approvalStatus: ApprovalStatus;
  displayName: string;
  businessName: string | null;
  identityVerified: boolean;
  licenceVerified: boolean;
  serviceCity: string;
  serviceDistrict: string;
  serviceRadiusKm: number;
  supportedVehicleCategories: VehicleCategory[];
  rejectionReason: string | null;
  verificationNotes: string | null;
}

export interface AuthSession {
  subject: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  phoneNumber: string | null;
  preferredLanguage: PreferredLanguage;
  primaryRole: UserRole | null;
  onboardingRequired: boolean;
  onboardingStatus: OnboardingStatus | null;
  roleSyncPending: boolean;
  accountStatus?: "ACTIVE" | "SUSPENDED";
  accountStatusReason?: string | null;
  providerSummary: ProviderSummary | null;
  canAccessServiceOperations: boolean;
}

export interface ProviderStatusDetail extends ProviderSummary {
  canAccessServiceOperations: boolean;
  reviewedAt: string | null;
}

export interface PortalOverview {
  role: UserRole;
  displayName: string;
  portalTitle: string;
  summary: string;
  upcomingModules: string[];
  checkedAt: string;
}

export interface CustomerOnboardingPayload {
  fullName: string;
  phoneNumber: string;
  preferredLanguage: PreferredLanguage;
  city: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
}

export interface ProviderCommonPayload {
  fullName: string;
  phoneNumber: string;
  preferredLanguage: PreferredLanguage;
  operatingMode?: OperatingMode;
  displayName: string;
  businessName?: string;
  businessRegistrationNumber?: string;
  nationalIdNumber: string;
  serviceCity: string;
  serviceDistrict: string;
  serviceRadiusKm: number;
  supportedVehicleCategories: VehicleCategory[];
}

export interface MechanicOnboardingPayload {
  common: ProviderCommonPayload;
  mobileServiceAvailable: boolean;
  workshopAddress?: string;
  specializations: string[];
  tradeCertificateNumber?: string;
  driversLicenceNumber?: string;
  yearsOfExperience: number;
}

export interface TowingOnboardingPayload {
  common: ProviderCommonPayload;
  vehicleRegistrationNumber: string;
  towTruckType: TowTruckType;
  commercialDriverLicenceNumber: string;
  carrierPermitNumber: string;
  maxLoadTonnes: number;
}

export interface FuelSupplierOnboardingPayload {
  common: ProviderCommonPayload;
  fuelStationAffiliation?: string;
  deliveryVehicleRegistration: string;
  fuelTransportPermitNumber: string;
  driversLicenceNumber: string;
  supportedFuelTypes: FuelType[];
}

export interface RegistrationIntentResponse {
  intentToken: string;
  intendedRole: OnboardingRole;
  expiresAt: string;
}

export const PORTAL_PATHS: Record<UserRole, string> = {
  ADMIN: "/admin",
  CUSTOMER: "/customer",
  MECHANIC: "/mechanic",
  TOWING_PROVIDER: "/towing",
  FUEL_SUPPLIER: "/fuel",
};

export function resolvePostAuthDestination(session: AuthSession): string {
  if (!session.emailVerified) {
    return "/verify-email";
  }
  if (session.onboardingRequired || session.roleSyncPending || !session.primaryRole) {
    return "/onboarding";
  }
  if (
    session.primaryRole !== "CUSTOMER" &&
    session.primaryRole !== "ADMIN" &&
    !session.canAccessServiceOperations
  ) {
    return "/provider/approval-status";
  }
  return PORTAL_PATHS[session.primaryRole];
}
