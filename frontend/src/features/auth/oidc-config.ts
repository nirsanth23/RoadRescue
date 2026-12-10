import { WebStorageStateStore } from "oidc-client-ts";
import type { AuthProviderProps } from "react-oidc-context";
import { env } from "@/lib/env";

const LEGACY_REGISTRATION_INTENT_KEY = "roadrescue.registration_intent";
const REGISTRATION_INTENT_TOKEN_KEY = "roadrescue.registration_intent_token";
const RETURN_TO_KEY = "roadrescue.return_to";
const CALLBACK_RECOVERY_KEY = "roadrescue.callback_recovery";
const REGISTRATION_INTENT_TTL_MS = 30 * 60 * 1000;
const CALLBACK_RECOVERY_WINDOW_MS = 2 * 60 * 1000;
const MAX_CALLBACK_RECOVERY_ATTEMPTS = 1;

interface StoredRegistrationIntentToken {
  token: string;
  expiresAt: number;
}

interface CallbackRecoveryState {
  attempts: number;
  timestamp: number;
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

export function saveRegistrationIntentToken(token: string, now = Date.now()): void {
  const payload: StoredRegistrationIntentToken = {
    token,
    expiresAt: now + REGISTRATION_INTENT_TTL_MS,
  };
  const serialized = JSON.stringify(payload);
  window.sessionStorage.setItem(REGISTRATION_INTENT_TOKEN_KEY, serialized);
  window.sessionStorage.removeItem(LEGACY_REGISTRATION_INTENT_KEY);
  try {
    // Store only the opaque server-signed intent token (never OIDC tokens) for cross-tab email verification.
    window.localStorage.setItem(REGISTRATION_INTENT_TOKEN_KEY, serialized);
    window.localStorage.removeItem(LEGACY_REGISTRATION_INTENT_KEY);
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
}

function parseRegistrationIntentToken(raw: string | null, now: number): string | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<StoredRegistrationIntentToken>;
    if (
      typeof parsed.token === "string" &&
      parsed.token.trim().length > 0 &&
      typeof parsed.expiresAt === "number" &&
      parsed.expiresAt > now
    ) {
      return parsed.token;
    }
  } catch {
    return null;
  }
  return null;
}

export function peekRegistrationIntentToken(now = Date.now()): string | null {
  const sessionRaw = window.sessionStorage.getItem(REGISTRATION_INTENT_TOKEN_KEY);
  const fromSession = parseRegistrationIntentToken(sessionRaw, now);
  if (fromSession) {
    return fromSession;
  }

  let localRaw: string | null;
  try {
    localRaw = window.localStorage.getItem(REGISTRATION_INTENT_TOKEN_KEY);
  } catch {
    localRaw = null;
  }

  const fromLocal = parseRegistrationIntentToken(localRaw, now);
  if (fromLocal) {
    window.sessionStorage.setItem(
      REGISTRATION_INTENT_TOKEN_KEY,
      JSON.stringify({ token: fromLocal, expiresAt: now + REGISTRATION_INTENT_TTL_MS }),
    );
    return fromLocal;
  }

  clearRegistrationIntentToken();
  return null;
}

export function clearRegistrationIntentToken(): void {
  window.sessionStorage.removeItem(REGISTRATION_INTENT_TOKEN_KEY);
  window.sessionStorage.removeItem(LEGACY_REGISTRATION_INTENT_KEY);
  try {
    window.localStorage.removeItem(REGISTRATION_INTENT_TOKEN_KEY);
    window.localStorage.removeItem(LEGACY_REGISTRATION_INTENT_KEY);
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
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
  clearRegistrationIntentToken();
  window.sessionStorage.removeItem(RETURN_TO_KEY);
  window.sessionStorage.removeItem(CALLBACK_RECOVERY_KEY);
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
