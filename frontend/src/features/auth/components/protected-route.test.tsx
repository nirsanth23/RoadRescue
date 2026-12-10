import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProtectedRoute, RoleRoute } from "./protected-route";
import type { AuthSession } from "../types";

const mockAuthState = {
  oidc: {
    isLoading: false,
    isAuthenticated: true,
    error: undefined,
    signinRedirect: vi.fn(),
    signoutRedirect: vi.fn(),
  },
  session: undefined as AuthSession | undefined,
  isSessionLoading: false,
  sessionError: null as Error | null,
  signIn: vi.fn(),
  signOut: vi.fn(),
  startRegistration: vi.fn(),
  refreshTokens: vi.fn(),
  refetchSession: vi.fn(),
  sessionExpired: false,
  accessToken: "mock-token",
};

vi.mock("../use-roadrescue-auth", () => ({
  useRoadRescueAuth: () => mockAuthState,
}));

function renderRoute(initialEntry: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/verify-email" element={<div>Verify Email Screen</div>} />
          <Route path="/onboarding" element={<div>Onboarding Screen</div>} />
          <Route path="/unauthorized" element={<div>Unauthorized Screen</div>} />
          <Route path="/provider/approval-status" element={<div>Approval Status Screen</div>} />
          <Route element={<ProtectedRoute />}>
            <Route element={<RoleRoute allowedRole="CUSTOMER" />}>
              <Route path="/customer" element={<div>Customer Portal Screen</div>} />
            </Route>
            <Route element={<RoleRoute allowedRole="MECHANIC" requireApprovedProvider />}>
              <Route path="/mechanic" element={<div>Mechanic Portal Screen</div>} />
            </Route>
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("ProtectedRoute and RoleRoute", () => {
  beforeEach(() => {
    mockAuthState.oidc.isAuthenticated = true;
    mockAuthState.isSessionLoading = false;
    mockAuthState.sessionError = null;
    mockAuthState.sessionExpired = false;
    mockAuthState.signIn.mockReset();
    mockAuthState.session = {
      subject: "sub-1",
      email: "user@roadrescue.local",
      emailVerified: true,
      fullName: "Test User",
      phoneNumber: "+94771234567",
      preferredLanguage: "EN",
      primaryRole: "CUSTOMER",
      onboardingRequired: false,
      onboardingStatus: "COMPLETED",
      roleSyncPending: false,
      providerSummary: null,
      canAccessServiceOperations: false,
    };
  });

  it("redirects unverified users to /verify-email", () => {
    mockAuthState.session!.emailVerified = false;
    renderRoute("/customer");
    expect(screen.getByText("Verify Email Screen")).toBeInTheDocument();
  });

  it("redirects users without onboarding to /onboarding", () => {
    mockAuthState.session!.onboardingRequired = true;
    mockAuthState.session!.primaryRole = null;
    renderRoute("/customer");
    expect(screen.getByText("Onboarding Screen")).toBeInTheDocument();
  });

  it("redirects wrong role access to /unauthorized", () => {
    renderRoute("/mechanic");
    expect(screen.getByText("Unauthorized Screen")).toBeInTheDocument();
  });

  it("redirects unapproved mechanic to /provider/approval-status", () => {
    mockAuthState.session!.primaryRole = "MECHANIC";
    mockAuthState.session!.canAccessServiceOperations = false;
    renderRoute("/mechanic");
    expect(screen.getByText("Approval Status Screen")).toBeInTheDocument();
  });

  it("allows approved mechanic into /mechanic portal", () => {
    mockAuthState.session!.primaryRole = "MECHANIC";
    mockAuthState.session!.canAccessServiceOperations = true;
    renderRoute("/mechanic");
    expect(screen.getByText("Mechanic Portal Screen")).toBeInTheDocument();
  });

  it("shows explicit recovery UI when access token expires", () => {
    mockAuthState.oidc.isAuthenticated = false;
    mockAuthState.sessionExpired = true;
    renderRoute("/customer");
    expect(screen.getByRole("heading", { name: /Session Expired/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Sign In Again/i })).toBeInTheDocument();
    expect(mockAuthState.signIn).not.toHaveBeenCalled();
  });

  it("redirects unauthenticated visitors via effect once", () => {
    mockAuthState.oidc.isAuthenticated = false;
    renderRoute("/customer");
    expect(mockAuthState.signIn).toHaveBeenCalledWith("/customer");
  });
});
