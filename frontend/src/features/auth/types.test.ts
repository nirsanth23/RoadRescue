import { describe, expect, it } from "vitest";
import {
  buildOidcConfig,
  canAttemptCallbackRecovery,
  clearAuthBrowserState,
  clearCallbackRecoveryState,
  clearRegistrationIntentToken,
  isRecoverableCallbackStateError,
  peekRegistrationIntentToken,
  recordCallbackRecoveryAttempt,
  saveRegistrationIntentToken,
} from "./oidc-config";
import { resolvePostAuthDestination, type AuthSession } from "./types";

function baseSession(overrides: Partial<AuthSession> = {}): AuthSession {
  return {
    subject: "sub-1",
    email: "user@roadrescue.local",
    emailVerified: true,
    fullName: "Nimal Perera",
    phoneNumber: "+94771234567",
    preferredLanguage: "EN",
    primaryRole: "CUSTOMER",
    onboardingRequired: false,
    onboardingStatus: "COMPLETED",
    roleSyncPending: false,
    providerSummary: null,
    canAccessServiceOperations: false,
    ...overrides,
  };
}

describe("resolvePostAuthDestination", () => {
  it("routes unverified users to email verification", () => {
    expect(resolvePostAuthDestination(baseSession({ emailVerified: false }))).toBe("/verify-email");
  });

  it("routes incomplete or role-sync-pending accounts to onboarding", () => {
    expect(
      resolvePostAuthDestination(baseSession({ onboardingRequired: true, primaryRole: null })),
    ).toBe("/onboarding");
    expect(resolvePostAuthDestination(baseSession({ roleSyncPending: true }))).toBe("/onboarding");
  });

  it("routes unapproved service providers to approval status and approved ones to their portal", () => {
    expect(
      resolvePostAuthDestination(
        baseSession({ primaryRole: "MECHANIC", canAccessServiceOperations: false }),
      ),
    ).toBe("/provider/approval-status");

    expect(
      resolvePostAuthDestination(
        baseSession({ primaryRole: "FUEL_SUPPLIER", canAccessServiceOperations: true }),
      ),
    ).toBe("/fuel");

    expect(resolvePostAuthDestination(baseSession({ primaryRole: "ADMIN" }))).toBe("/admin");
  });
});

describe("registration intent token and oidc browser storage", () => {
  it("preserves signed registration intent tokens across tabs without storing OIDC tokens in localStorage", () => {
    window.localStorage.clear();
    window.sessionStorage.clear();

    saveRegistrationIntentToken("signedPayload.hmacSig", 1_000);
    expect(Object.keys(window.localStorage).some((key) => key.startsWith("oidc."))).toBe(false);

    // Simulate opening verification link in a fresh browser tab with empty sessionStorage.
    window.sessionStorage.clear();
    expect(peekRegistrationIntentToken(1_500)).toBe("signedPayload.hmacSig");

    clearRegistrationIntentToken();
    clearAuthBrowserState();
    expect(window.localStorage.getItem("roadrescue.registration_intent_token")).toBeNull();
    expect(window.sessionStorage.getItem("roadrescue.registration_intent_token")).toBeNull();
  });

  it("ignores expired cross-tab registration intent tokens", () => {
    window.localStorage.clear();
    window.sessionStorage.clear();

    saveRegistrationIntentToken("signedPayload.hmacSig", 1_000);
    window.sessionStorage.clear();
    expect(peekRegistrationIntentToken(1_000 + 31 * 60 * 1000)).toBeNull();
  });

  it("keeps OIDC userStore and stateStore bound to sessionStorage", async () => {
    const config = buildOidcConfig();
    if (!("userStore" in config) || !("stateStore" in config)) {
      throw new Error("Expected WebStorageStateStore configuration");
    }
    expect(config.userStore).toBeDefined();
    expect(config.stateStore).toBeDefined();
    await config.userStore?.set("test-token", "secret");
    expect(window.localStorage.getItem("oidc.test-token")).toBeNull();
    expect(window.sessionStorage.getItem("oidc.test-token")).toBe("secret");
    window.sessionStorage.clear();
  });

  it("guards callback recovery attempts against redirect loops", () => {
    window.sessionStorage.clear();
    expect(isRecoverableCallbackStateError({ message: "No matching state found in storage" })).toBe(
      true,
    );
    expect(isRecoverableCallbackStateError({ message: "access_denied" })).toBe(false);

    expect(canAttemptCallbackRecovery(10_000)).toBe(true);
    recordCallbackRecoveryAttempt(10_000);
    expect(canAttemptCallbackRecovery(10_500)).toBe(false);

    clearCallbackRecoveryState();
    expect(canAttemptCallbackRecovery(10_500)).toBe(true);
  });
});
