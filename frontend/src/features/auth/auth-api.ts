import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type {
  AuthSession,
  CustomerOnboardingPayload,
  FuelSupplierOnboardingPayload,
  MechanicOnboardingPayload,
  PortalOverview,
  ProviderStatusDetail,
  TowingOnboardingPayload,
  UserRole,
} from "./types";

export const AUTH_SESSION_QUERY_KEY = ["auth", "session"] as const;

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
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CustomerOnboardingPayload) =>
      apiFetch<AuthSession>(
        "/api/v1/onboarding/customer",
        { method: "POST", body: JSON.stringify(payload) },
        accessToken,
      ),
    onSuccess: (session) => {
      queryClient.setQueryData([...AUTH_SESSION_QUERY_KEY, accessToken ?? "anonymous"], session);
    },
  });
}

export function useMechanicOnboarding(accessToken?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: MechanicOnboardingPayload) =>
      apiFetch<AuthSession>(
        "/api/v1/onboarding/mechanic",
        { method: "POST", body: JSON.stringify(payload) },
        accessToken,
      ),
    onSuccess: (session) => {
      queryClient.setQueryData([...AUTH_SESSION_QUERY_KEY, accessToken ?? "anonymous"], session);
    },
  });
}

export function useTowingOnboarding(accessToken?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: TowingOnboardingPayload) =>
      apiFetch<AuthSession>(
        "/api/v1/onboarding/towing",
        { method: "POST", body: JSON.stringify(payload) },
        accessToken,
      ),
    onSuccess: (session) => {
      queryClient.setQueryData([...AUTH_SESSION_QUERY_KEY, accessToken ?? "anonymous"], session);
    },
  });
}

export function useFuelSupplierOnboarding(accessToken?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: FuelSupplierOnboardingPayload) =>
      apiFetch<AuthSession>(
        "/api/v1/onboarding/fuel",
        { method: "POST", body: JSON.stringify(payload) },
        accessToken,
      ),
    onSuccess: (session) => {
      queryClient.setQueryData([...AUTH_SESSION_QUERY_KEY, accessToken ?? "anonymous"], session);
    },
  });
}

export function useRetryOnboarding(accessToken?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<AuthSession>("/api/v1/onboarding/retry", { method: "POST" }, accessToken),
    onSuccess: (session) => {
      queryClient.setQueryData([...AUTH_SESSION_QUERY_KEY, accessToken ?? "anonymous"], session);
    },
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
