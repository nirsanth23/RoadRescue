import { WebStorageStateStore } from "oidc-client-ts";
import type { AuthProviderProps } from "react-oidc-context";
import { env } from "@/lib/env";
import type { OnboardingRole } from "./types";

const REGISTRATION_INTENT_KEY = "roadrescue.registration_intent";
const RETURN_TO_KEY = "roadrescue.return_to";
const CALLBACK_RECOVERY_KEY = "roadrescue.callback_recovery";
const REGISTRATION_INTENT_TTL_MS = 30 * 60 * 1000;
const CALLBACK_RECOVERY_WINDOW_MS = 2 * 60 * 1000;
const MAX_CALLBACK_RECOVERY_ATTEMPTS = 1;

interface StoredRegistrationIntent {
  role: OnboardingRole;
  expiresAt: number;
}

interface CallbackRecoveryState {
  attempts: number;
  timestamp: number;
}

function isOnboardingRole(value: unknown): value is OnboardingRole {
  return (
    value === "CUSTOMER" ||
    value === "MECHANIC" ||
    value === "TOWING_PROVIDER" ||
    value === "FUEL_SUPPLIER"
  );
}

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

export function saveRegistrationIntent(role: OnboardingRole, now = Date.now()): void {
  const payload: StoredRegistrationIntent = {
    role,
    expiresAt: now + REGISTRATION_INTENT_TTL_MS,
  };
  const serialized = JSON.stringify(payload);
  window.sessionStorage.setItem(REGISTRATION_INTENT_KEY, serialized);
  try {
    // Store only the non-sensitive UI role choice in localStorage so email links opened in a new tab preserve provider type.
    window.localStorage.setItem(REGISTRATION_INTENT_KEY, serialized);
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
}

function parseRegistrationIntent(raw: string | null, now: number): OnboardingRole | null {
  if (!raw) {
    return null;
  }
  if (isOnboardingRole(raw)) {
    return raw;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<StoredRegistrationIntent>;
    if (
      isOnboardingRole(parsed.role) &&
      typeof parsed.expiresAt === "number" &&
      parsed.expiresAt > now
    ) {
      return parsed.role;
    }
  } catch {
    return null;
  }
  return null;
}

export function consumeRegistrationIntent(now = Date.now()): OnboardingRole | null {
  const sessionRaw = window.sessionStorage.getItem(REGISTRATION_INTENT_KEY);
  const fromSession = parseRegistrationIntent(sessionRaw, now);
  if (fromSession) {
    return fromSession;
  }

  let localRaw: string | null;
  try {
    localRaw = window.localStorage.getItem(REGISTRATION_INTENT_KEY);
  } catch {
    localRaw = null;
  }

  const fromLocal = parseRegistrationIntent(localRaw, now);
  if (fromLocal) {
    window.sessionStorage.setItem(
      REGISTRATION_INTENT_KEY,
      JSON.stringify({ role: fromLocal, expiresAt: now + REGISTRATION_INTENT_TTL_MS }),
    );
    return fromLocal;
  }

  window.sessionStorage.removeItem(REGISTRATION_INTENT_KEY);
  try {
    window.localStorage.removeItem(REGISTRATION_INTENT_KEY);
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
  return null;
}

export function isRecoverableCallbackStateError(
  error: { message?: string } | null | undefined,
): boolean {
  const message = error?.message ?? "";
  return /no matching state found in storage/i.test(message);
}

export function canAttemptCallbackRecovery(now = Date.now()): boolean {
  const raw = window.sessionStorage.getItem(CALLBACK_RECOVERY_KEY);
  if (!raw) {
    return true;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<CallbackRecoveryState>;
    if (
      typeof parsed.timestamp !== "number" ||
      now - parsed.timestamp > CALLBACK_RECOVERY_WINDOW_MS
    ) {
      window.sessionStorage.removeItem(CALLBACK_RECOVERY_KEY);
      return true;
    }
    return (parsed.attempts ?? 0) < MAX_CALLBACK_RECOVERY_ATTEMPTS;
  } catch {
    window.sessionStorage.removeItem(CALLBACK_RECOVERY_KEY);
    return true;
  }
}

export function recordCallbackRecoveryAttempt(now = Date.now()): void {
  let attempts = 0;
  const raw = window.sessionStorage.getItem(CALLBACK_RECOVERY_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<CallbackRecoveryState>;
      if (
        typeof parsed.timestamp === "number" &&
        now - parsed.timestamp <= CALLBACK_RECOVERY_WINDOW_MS
      ) {
        attempts = parsed.attempts ?? 0;
      }
    } catch {
      attempts = 0;
    }
  }
  const next: CallbackRecoveryState = {
    attempts: attempts + 1,
    timestamp: now,
  };
  window.sessionStorage.setItem(CALLBACK_RECOVERY_KEY, JSON.stringify(next));
}

export function clearCallbackRecoveryState(): void {
  window.sessionStorage.removeItem(CALLBACK_RECOVERY_KEY);
}

export function clearAuthBrowserState(): void {
  window.sessionStorage.removeItem(REGISTRATION_INTENT_KEY);
  window.sessionStorage.removeItem(RETURN_TO_KEY);
  window.sessionStorage.removeItem(CALLBACK_RECOVERY_KEY);
  try {
    window.localStorage.removeItem(REGISTRATION_INTENT_KEY);
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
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
