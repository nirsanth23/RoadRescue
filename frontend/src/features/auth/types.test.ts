import { describe, expect, it } from "vitest";
import { consumeRegistrationIntent, saveRegistrationIntent } from "./oidc-config";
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

describe("registration intent session storage", () => {
  it("stores and reads intent in sessionStorage without touching localStorage", () => {
    window.localStorage.clear();
    window.sessionStorage.clear();

    saveRegistrationIntent("FUEL_SUPPLIER");
    expect(window.localStorage.length).toBe(0);
    expect(consumeRegistrationIntent()).toBe("FUEL_SUPPLIER");
  });
});
