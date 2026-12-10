import type {
  OperatingMode,
  PreferredLanguage,
  ProviderCommonPayload,
  VehicleCategory,
} from "../types";

export interface ProviderCommonFormState {
  fullName: string;
  phoneNumber: string;
  preferredLanguage: PreferredLanguage;
  operatingMode?: OperatingMode;
  displayName: string;
  businessName: string;
  businessRegistrationNumber: string;
  nationalIdNumber: string;
  serviceCity: string;
  serviceDistrict: string;
  serviceRadiusKm: string;
  supportedVehicleCategories: VehicleCategory[];
}

export function createInitialProviderCommonState(
  fullName: string,
  operatingMode?: OperatingMode,
): ProviderCommonFormState {
  return {
    fullName,
    phoneNumber: "",
    preferredLanguage: "EN",
    operatingMode,
    displayName: "",
    businessName: "",
    businessRegistrationNumber: "",
    nationalIdNumber: "",
    serviceCity: "",
    serviceDistrict: "",
    serviceRadiusKm: "",
    supportedVehicleCategories: [],
  };
}

export function validateAndBuildProviderCommonPayload(
  state: ProviderCommonFormState,
  options: { requireOperatingMode: boolean; businessRequiredMessage?: string },
): { error: string } | { payload: ProviderCommonPayload } {
  if (
    !state.fullName.trim() ||
    !state.displayName.trim() ||
    !state.phoneNumber.trim() ||
    !state.nationalIdNumber.trim() ||
    !state.serviceCity.trim() ||
    !state.serviceDistrict.trim()
  ) {
    return { error: "Complete all required contact, identity, and service location fields." };
  }

  if (options.requireOperatingMode) {
    if (!state.operatingMode) {
      return { error: "Select how you operate (Individual / Independent or Registered Business)." };
    }
    if (
      state.operatingMode === "BUSINESS" &&
      (!state.businessName.trim() || !state.businessRegistrationNumber.trim())
    ) {
      return {
        error:
          options.businessRequiredMessage ??
          "Registered businesses must provide a business name and registration number.",
      };
    }
  }

  const radiusRaw = state.serviceRadiusKm.trim();
  const radius = Number(radiusRaw);
  if (!radiusRaw || !Number.isInteger(radius) || radius < 1 || radius > 200) {
    return { error: "Enter a coverage radius between 1 and 200 km." };
  }

  if (state.supportedVehicleCategories.length === 0) {
    return { error: "Select at least one supported vehicle category." };
  }

  return {
    payload: {
      fullName: state.fullName.trim(),
      phoneNumber: state.phoneNumber.trim(),
      preferredLanguage: state.preferredLanguage,
      operatingMode: options.requireOperatingMode ? state.operatingMode : undefined,
      displayName: state.displayName.trim(),
      businessName:
        options.requireOperatingMode && state.operatingMode === "BUSINESS"
          ? state.businessName.trim() || undefined
          : undefined,
      businessRegistrationNumber:
        options.requireOperatingMode && state.operatingMode === "BUSINESS"
          ? state.businessRegistrationNumber.trim() || undefined
          : undefined,
      nationalIdNumber: state.nationalIdNumber.trim(),
      serviceCity: state.serviceCity.trim(),
      serviceDistrict: state.serviceDistrict.trim(),
      serviceRadiusKm: radius,
      supportedVehicleCategories: state.supportedVehicleCategories,
    },
  };
}
