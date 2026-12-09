import { z } from "zod";

const publicEnvSchema = z.object({
  VITE_API_BASE_URL: z.string().default(""),
  VITE_KEYCLOAK_URL: z.string().url().default("http://localhost:8081"),
  VITE_KEYCLOAK_REALM: z.string().min(1).default("roadrescue"),
  VITE_KEYCLOAK_CLIENT_ID: z.string().min(1).default("roadrescue-web"),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

export function parsePublicEnv(raw: Record<string, unknown>): PublicEnv {
  return publicEnvSchema.parse({
    VITE_API_BASE_URL: raw.VITE_API_BASE_URL ?? "",
    VITE_KEYCLOAK_URL: raw.VITE_KEYCLOAK_URL || "http://localhost:8081",
    VITE_KEYCLOAK_REALM: raw.VITE_KEYCLOAK_REALM || "roadrescue",
    VITE_KEYCLOAK_CLIENT_ID: raw.VITE_KEYCLOAK_CLIENT_ID || "roadrescue-web",
  });
}

export const env: PublicEnv = parsePublicEnv(import.meta.env);
