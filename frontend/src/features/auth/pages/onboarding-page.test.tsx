import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthSession, OnboardingRole } from "../types";
import { OnboardingPage } from "./onboarding-page";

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

function makeSession(overrides: Partial<AuthSession> = {}): AuthSession {
  return {
    subject: "sub-onboard-1",
    email: "user@roadrescue.local",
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

function renderOnboarding(initialUrl = "/onboarding") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialUrl]}>
        <OnboardingPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("OnboardingPage role binding and isolation", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
    mockNavigate.mockReset();
    mockUseRoadRescueAuth.mockReset();
    vi.restoreAllMocks();
  });

  it.each<{ role: OnboardingRole; submitLabel: RegExp; absentLabel: RegExp }>([
    {
      role: "CUSTOMER",
      submitLabel: /Complete Customer Setup/i,
      absentLabel: /Submit Mechanic Application/i,
    },
    {
      role: "MECHANIC",
      submitLabel: /Submit Mechanic Application/i,
      absentLabel: /Complete Customer Setup/i,
    },
    {
      role: "TOWING_PROVIDER",
      submitLabel: /Submit Towing Provider Application/i,
      absentLabel: /Submit Fuel Supplier Application/i,
    },
    {
      role: "FUEL_SUPPLIER",
      submitLabel: /Submit Fuel Supplier Application/i,
      absentLabel: /Submit Towing Provider Application/i,
    },
  ])(
    "renders only the $role form with zero role-switching tabs",
    ({ role, submitLabel, absentLabel }) => {
      mockUseRoadRescueAuth.mockReturnValue({
        oidc: { isLoading: false, isAuthenticated: true },
        accessToken: "jwt-token",
        session: makeSession({ primaryRole: role, onboardingStatus: "INTENT_BOUND" }),
        isSessionLoading: false,
        refetchSession: vi.fn(),
        refreshTokens: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
      });

      renderOnboarding("/onboarding?role=ADMIN");

      expect(screen.queryAllByRole("tab")).toHaveLength(0);
      expect(screen.getByRole("button", { name: submitLabel })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: absentLabel })).not.toBeInTheDocument();
      expect(screen.getByTestId("locked-onboarding-role")).toHaveTextContent(
        role.replace("_", " "),
      );
    },
  );

  it("shows safe recovery instead of silently defaulting to CUSTOMER when registration intent is missing", async () => {
    const refetchSession = vi.fn().mockResolvedValue(undefined);
    const recoveredSession = makeSession({
      primaryRole: "MECHANIC",
      onboardingStatus: "INTENT_BOUND",
    });

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(recoveredSession), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    mockUseRoadRescueAuth.mockReturnValue({
      oidc: { isLoading: false, isAuthenticated: true },
      accessToken: "jwt-token",
      session: makeSession({ primaryRole: null, onboardingStatus: null }),
      isSessionLoading: false,
      refetchSession,
      refreshTokens: vi.fn(),
      signIn: vi.fn(),
      signOut: vi.fn(),
    });

    renderOnboarding();

    expect(
      screen.getByRole("heading", { name: /Confirm Your Registration Portal/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Complete Customer Setup/i }),
    ).not.toBeInTheDocument();

    const confirmButton = screen.getByRole("button", { name: /Confirm Portal & Continue/i });
    expect(confirmButton).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: /Mechanic Portal/i }));
    expect(confirmButton).toBeEnabled();
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/api/v1/onboarding/intent/recover"),
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ intendedRole: "MECHANIC" }),
        }),
      );
      expect(refetchSession).toHaveBeenCalled();
    });
  });
});
