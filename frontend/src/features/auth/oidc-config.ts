import { WebStorageStateStore } from "oidc-client-ts";
import type { AuthProviderProps } from "react-oidc-context";
import { env } from "@/lib/env";
import type { OnboardingRole } from "./types";

const REGISTRATION_INTENT_KEY = "roadrescue.registration_intent";
const RETURN_TO_KEY = "roadrescue.return_to";

function createSessionStore(): WebStorageStateStore {
  return new WebStorageStateStore({ store: window.sessionStorage });
}

export function buildOidcConfig(): AuthProviderProps {
  const origin = window.location.origin;
  const authority = `${env.VITE_KEYCLOAK_URL.replace(/\/$/, "")}/realms/${env.VITE_KEYCLOAK_REALM}`;

  return {
    authority,
    client_id: env.VITE_KEYCLOAK_CLIENT_ID,
    redirect_uri: `${origin}/auth/callback`,
    post_logout_redirect_uri: `${origin}/`,
    silent_redirect_uri: `${origin}/auth/callback`,
    response_type: "code",
    scope: "openid profile email",
    automaticSilentRenew: true,
    loadUserInfo: false,
    // Keep tokens in sessionStorage (never localStorage) so credentials do not persist across browser restarts.
    userStore: createSessionStore(),
    stateStore: createSessionStore(),
    onSigninCallback: () => {
      window.history.replaceState({}, document.title, window.location.pathname);
    },
  };
}

export function saveRegistrationIntent(role: OnboardingRole): void {
  window.sessionStorage.setItem(REGISTRATION_INTENT_KEY, role);
}

export function consumeRegistrationIntent(): OnboardingRole | null {
  const value = window.sessionStorage.getItem(REGISTRATION_INTENT_KEY);
  if (
    value === "CUSTOMER" ||
    value === "MECHANIC" ||
    value === "TOWING_PROVIDER" ||
    value === "FUEL_SUPPLIER"
  ) {
    return value;
  }
  return null;
}

export function clearAuthBrowserState(): void {
  window.sessionStorage.removeItem(REGISTRATION_INTENT_KEY);
  window.sessionStorage.removeItem(RETURN_TO_KEY);
}

export function saveReturnToPath(path: string): void {
  if (path.startsWith("/") && !path.startsWith("//")) {
    window.sessionStorage.setItem(RETURN_TO_KEY, path);
  }
}

export function consumeReturnToPath(): string | null {
  const value = window.sessionStorage.getItem(RETURN_TO_KEY);
  window.sessionStorage.removeItem(RETURN_TO_KEY);
  if (value && value.startsWith("/") && !value.startsWith("//")) {
    return value;
  }
  return null;
}
