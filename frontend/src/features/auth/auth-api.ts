import { useMutation, useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type {
  AuthSession,
  CustomerOnboardingPayload,
  FuelSupplierOnboardingPayload,
  MechanicOnboardingPayload,
  OnboardingRole,
  PortalOverview,
  ProviderStatusDetail,
  RegistrationIntentResponse,
  TowingOnboardingPayload,
  UserRole,
} from "./types";

export const AUTH_SESSION_QUERY_KEY = ["auth", "session"] as const;

export function createRegistrationIntent(
  intendedRole: OnboardingRole,
): Promise<RegistrationIntentResponse> {
  return apiFetch<RegistrationIntentResponse>("/api/v1/auth/registration-intents", {
    method: "POST",
    body: JSON.stringify({ intendedRole }),
  });
}

export function fetchAuthSession(accessToken: string): Promise<AuthSession> {
  return apiFetch<AuthSession>("/api/v1/auth/me", undefined, accessToken);
}

export function useAuthSession(accessToken?: string) {
  return useQuery({
    queryKey: [...AUTH_SESSION_QUERY_KEY, accessToken ?? "anonymous"],
    queryFn: () => fetchAuthSession(accessToken!),
    enabled: Boolean(accessToken),
    retry: false,
    staleTime: 15_000,
  });
}

export function useConfirmRegistrationIntent(accessToken?: string) {
  return useMutation({
    mutationFn: (intentToken: string) =>
      apiFetch<AuthSession>(
        "/api/v1/onboarding/intent/confirm",
        { method: "POST", body: JSON.stringify({ intentToken }) },
        accessToken,
      ),
  });
}

export function useRecoverRegistrationIntent(accessToken?: string) {
  return useMutation({
    mutationFn: (intendedRole: OnboardingRole) =>
      apiFetch<AuthSession>(
        "/api/v1/onboarding/intent/recover",
        { method: "POST", body: JSON.stringify({ intendedRole }) },
        accessToken,
      ),
  });
}

export function useResendVerificationEmail(accessToken?: string) {
  return useMutation({
    mutationFn: () =>
      apiFetch<{ status: string }>(
        "/api/v1/auth/verify-email/resend",
        { method: "POST" },
        accessToken,
      ),
  });
}

export function useCustomerOnboarding(accessToken?: string) {
  return useMutation({
    mutationFn: (payload: CustomerOnboardingPayload) =>
      apiFetch<AuthSession>(
        "/api/v1/onboarding/customer",
        { method: "POST", body: JSON.stringify(payload) },
        accessToken,
      ),
  });
}

export function useMechanicOnboarding(accessToken?: string) {
  return useMutation({
    mutationFn: (payload: MechanicOnboardingPayload) =>
      apiFetch<AuthSession>(
        "/api/v1/onboarding/mechanic",
        { method: "POST", body: JSON.stringify(payload) },
        accessToken,
      ),
  });
}

export function useTowingOnboarding(accessToken?: string) {
  return useMutation({
    mutationFn: (payload: TowingOnboardingPayload) =>
      apiFetch<AuthSession>(
        "/api/v1/onboarding/towing",
        { method: "POST", body: JSON.stringify(payload) },
        accessToken,
      ),
  });
}

export function useFuelSupplierOnboarding(accessToken?: string) {
  return useMutation({
    mutationFn: (payload: FuelSupplierOnboardingPayload) =>
      apiFetch<AuthSession>(
        "/api/v1/onboarding/fuel",
        { method: "POST", body: JSON.stringify(payload) },
        accessToken,
      ),
  });
}

export function useRetryOnboarding(accessToken?: string) {
  return useMutation({
    mutationFn: () =>
      apiFetch<AuthSession>("/api/v1/onboarding/retry", { method: "POST" }, accessToken),
  });
}

export function useProviderStatus(accessToken?: string, enabled = true) {
  return useQuery({
    queryKey: ["provider", "status", accessToken ?? "anonymous"],
    queryFn: () =>
      apiFetch<ProviderStatusDetail>("/api/v1/provider/status", undefined, accessToken),
    enabled: Boolean(accessToken) && enabled,
    retry: false,
  });
}

const PORTAL_OVERVIEW_ENDPOINTS: Record<UserRole, string> = {
  ADMIN: "/api/v1/portals/admin/overview",
  CUSTOMER: "/api/v1/portals/customer/overview",
  MECHANIC: "/api/v1/portals/mechanic/overview",
  TOWING_PROVIDER: "/api/v1/portals/towing/overview",
  FUEL_SUPPLIER: "/api/v1/portals/fuel/overview",
};

export function usePortalOverview(role: UserRole, accessToken?: string, enabled = true) {
  return useQuery({
    queryKey: ["portal", "overview", role, accessToken ?? "anonymous"],
    queryFn: () =>
      apiFetch<PortalOverview>(PORTAL_OVERVIEW_ENDPOINTS[role], undefined, accessToken),
    enabled: Boolean(accessToken) && enabled,
    retry: false,
  });
}
