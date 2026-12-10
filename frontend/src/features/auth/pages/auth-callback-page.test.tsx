import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { recordCallbackRecoveryAttempt, saveRegistrationIntentToken } from "../oidc-config";
import type { AuthSession } from "../types";
import { AuthCallbackPage } from "./auth-callback-page";

const mockNavigate = vi.fn();
const mockUseRoadRescueAuth = vi.fn();

vi.mock("react-router", async () => {
  const actual = await vi.importActual<typeof import("react-router")>("react-router");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock("../use-roadrescue-auth", () => ({
  useRoadRescueAuth: () => mockUseRoadRescueAuth(),
}));

function renderCallbackPage(ui: React.ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

function makeSession(overrides: Partial<AuthSession> = {}): AuthSession {
  return {
    subject: "sub-123",
    email: "driver@roadrescue.local",
    emailVerified: true,
    fullName: "Asha Kumari",
    phoneNumber: null,
    preferredLanguage: "EN",
    primaryRole: null,
    onboardingRequired: true,
    onboardingStatus: null,
    roleSyncPending: false,
    providerSummary: null,
    canAccessServiceOperations: false,
    ...overrides,
  };
}

describe("AuthCallbackPage", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
    window.history.replaceState({}, "", "/auth/callback?state=tabA&code=auth-code");
    mockNavigate.mockReset();
    mockUseRoadRescueAuth.mockReset();
    vi.restoreAllMocks();
  });

  it("automatically initiates a fresh OIDC flow on missing PKCE state without showing an error", async () => {
    const clearStaleState = vi.fn().mockResolvedValue(undefined);
    const signIn = vi.fn().mockResolvedValue(undefined);

    mockUseRoadRescueAuth.mockReturnValue({
      oidc: {
        isLoading: false,
        isAuthenticated: false,
        error: new Error("No matching state found in storage"),
        clearStaleState,
      },
      accessToken: undefined,
      session: undefined,
      isSessionLoading: false,
      sessionError: null,
      signIn,
    });

    renderCallbackPage(
      <React.StrictMode>
        <MemoryRouter>
          <AuthCallbackPage />
        </MemoryRouter>
      </React.StrictMode>,
    );

    expect(screen.queryByText(/Sign-in callback failed/i)).not.toBeInTheDocument();
    expect(
      screen.getByText(/Restoring your RoadRescue authentication session/i),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(clearStaleState).toHaveBeenCalledTimes(1);
      expect(signIn).toHaveBeenCalledTimes(1);
    });
    expect(window.location.search).toBe("");
  });

  it("confirms signed registration intent token before navigating to onboarding", async () => {
    saveRegistrationIntentToken("signed.mechanicToken");
    const boundSession = makeSession({
      primaryRole: "MECHANIC",
      onboardingStatus: "INTENT_BOUND",
    });

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(boundSession), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    mockUseRoadRescueAuth.mockReturnValue({
      oidc: {
        isLoading: false,
        isAuthenticated: true,
        error: undefined,
        clearStaleState: vi.fn(),
      },
      accessToken: "jwt-access-token",
      session: makeSession({ primaryRole: null }),
      isSessionLoading: false,
      sessionError: null,
      signIn: vi.fn(),
    });

    renderCallbackPage(
      <MemoryRouter>
        <AuthCallbackPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/api/v1/onboarding/intent/confirm"),
        expect.objectContaining({ method: "POST" }),
      );
      expect(mockNavigate).toHaveBeenCalledWith("/onboarding", { replace: true });
    });
    expect(window.localStorage.getItem("roadrescue.registration_intent_token")).toBeNull();
  });

  it("shows manual retry UI instead of looping when automatic recovery already ran", () => {
    recordCallbackRecoveryAttempt();
    const signIn = vi.fn().mockResolvedValue(undefined);

    mockUseRoadRescueAuth.mockReturnValue({
      oidc: {
        isLoading: false,
        isAuthenticated: false,
        error: new Error("No matching state found in storage"),
        clearStaleState: vi.fn().mockResolvedValue(undefined),
      },
      accessToken: undefined,
      session: undefined,
      isSessionLoading: false,
      sessionError: null,
      signIn,
    });

    renderCallbackPage(
      <MemoryRouter>
        <AuthCallbackPage />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Sign-in callback failed/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Try Signing In Again/i })).toBeInTheDocument();
    expect(signIn).not.toHaveBeenCalled();
  });

  it("shows error details for non-recoverable OIDC errors without triggering auto-recovery", () => {
    const signIn = vi.fn().mockResolvedValue(undefined);

    mockUseRoadRescueAuth.mockReturnValue({
      oidc: {
        isLoading: false,
        isAuthenticated: false,
        error: new Error("access_denied"),
        clearStaleState: vi.fn().mockResolvedValue(undefined),
      },
      accessToken: undefined,
      session: undefined,
      isSessionLoading: false,
      sessionError: null,
      signIn,
    });

    renderCallbackPage(
      <MemoryRouter>
        <AuthCallbackPage />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Sign-in callback failed/i)).toBeInTheDocument();
    expect(screen.getByText(/access_denied/i)).toBeInTheDocument();
    expect(signIn).not.toHaveBeenCalled();
  });

  it("routes verified incomplete accounts to onboarding and completed accounts to their portal", async () => {
    mockUseRoadRescueAuth.mockReturnValue({
      oidc: {
        isLoading: false,
        isAuthenticated: true,
        error: undefined,
        clearStaleState: vi.fn(),
      },
      accessToken: "jwt-access-token",
      session: makeSession(),
      isSessionLoading: false,
      sessionError: null,
      signIn: vi.fn(),
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <AuthCallbackPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith("/onboarding", { replace: true });
    });

    mockNavigate.mockReset();
    mockUseRoadRescueAuth.mockReturnValue({
      oidc: {
        isLoading: false,
        isAuthenticated: true,
        error: undefined,
        clearStaleState: vi.fn(),
      },
      accessToken: "jwt-access-token",
      session: makeSession({
        onboardingRequired: false,
        onboardingStatus: "COMPLETED",
        primaryRole: "CUSTOMER",
      }),
      isSessionLoading: false,
      sessionError: null,
      signIn: vi.fn(),
    });

    rerender(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <AuthCallbackPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith("/customer", { replace: true });
    });
  });
});
