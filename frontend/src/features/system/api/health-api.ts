import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";

export interface HealthResponse {
  status: string;
}

export function fetchBackendHealth(): Promise<HealthResponse> {
  return apiFetch<HealthResponse>("/actuator/health");
}

export function useBackendHealth() {
  return useQuery({
    queryKey: ["system", "health"],
    queryFn: fetchBackendHealth,
    retry: false,
  });
}
