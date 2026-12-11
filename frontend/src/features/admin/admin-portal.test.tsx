import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProtectedRoute } from "@/features/auth/components/protected-route";
import type { AuthSession } from "@/features/auth/types";
import { AdminDashboardPage } from "./pages/admin-dashboard-page";
import { AdminOperationsPage } from "./pages/admin-future-modules-pages";
import { AdminPricingPage } from "./pages/admin-pricing-page";
import { AdminProvidersPage } from "./pages/admin-providers-page";
import { AdminSparePartsPage } from "./pages/admin-spare-parts-page";

const mockAuthState = {
  oidc: {
    isLoading: false,
    isAuthenticated: true,
    error: undefined,
    signinRedirect: vi.fn(),
    signoutRedirect: vi.fn(),
  },
  session: {
    subject: "admin-1",
    email: "admin@roadrescue.local",
    emailVerified: true,
    fullName: "Platform Admin",
    phoneNumber: null,
    preferredLanguage: "EN",
    primaryRole: "ADMIN",
    onboardingRequired: false,
    onboardingStatus: "COMPLETED",
    roleSyncPending: false,
    accountStatus: "ACTIVE",
    accountStatusReason: null,
    providerSummary: null,
    canAccessServiceOperations: true,
  } as AuthSession,
  isSessionLoading: false,
  sessionError: null as Error | null,
  signIn: vi.fn(),
  signOut: vi.fn(),
  startRegistration: vi.fn(),
  refreshTokens: vi.fn(),
  refetchSession: vi.fn(),
  sessionExpired: false,
  accessToken: "mock-admin-jwt",
};

vi.mock("@/features/auth/use-roadrescue-auth", () => ({
  useRoadRescueAuth: () => mockAuthState,
}));

const apiFetchMock = vi.fn();

vi.mock("@/lib/api-client", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api-client")>("@/lib/api-client");
  return {
    ...actual,
    apiFetch: (...args: unknown[]) => apiFetchMock(...args),
  };
});

function renderWithQuery(ui: React.ReactElement, initialEntry = "/admin") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Admin Portal pages and safeguards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState.session.accountStatus = "ACTIVE";
    apiFetchMock.mockImplementation(async (path: string) => {
      if (path.startsWith("/api/v1/admin/dashboard/stats")) {
        return {
          customers: { total: 4, active: 3, suspended: 1, onboardingCompleted: 4 },
          providers: {
            total: 3,
            pendingApproval: 1,
            approved: 2,
            rejected: 0,
            suspended: 0,
            mechanicTotal: 1,
            towingTotal: 1,
            fuelTotal: 1,
          },
          catalog: {
            activeBrands: 2,
            activeModels: 5,
            activePricingRules: 3,
            activeCommissionRules: 1,
            activeSpareParts: 2,
            configuredPolicies: 1,
            publishedKnowledgeArticles: 1,
          },
          keycloakSyncAttentionCount: 0,
          pendingProviders: [
            {
              id: "prov-fuel-1",
              displayName: "Nishantha Fuel Courier",
              providerType: "FUEL_SUPPLIER",
              serviceCity: "Kandy",
              serviceDistrict: "Kandy",
              createdAt: "2026-12-10T10:00:00Z",
            },
          ],
          recentAuditLogs: [],
          futureModules: [
            {
              moduleKey: "SERVICE_OPERATIONS",
              title: "Service Requests & Dispatch",
              status: "NOT_YET_ACTIVE",
              targetPhase: "Phase 4 & Phases 6-9",
              note: "Service request workflows activate in later phases.",
            },
          ],
        };
      }
      if (path === "/api/v1/admin/providers/prov-fuel-1") {
        return {
          providerId: "prov-fuel-1",
          userId: "user-fuel-1",
          email: "fuel1@roadrescue.local",
          emailVerified: true,
          fullName: "Nishantha Jayasinghe",
          phoneNumber: "+94774445566",
          preferredLanguage: "EN",
          accountStatus: "ACTIVE",
          keycloakSyncStatus: "SYNCED",
          accountStatusReason: null,
          syncErrorDetail: null,
          accountVersion: 0,
          providerType: "FUEL_SUPPLIER",
          operatingMode: null,
          approvalStatus: "PENDING_APPROVAL",
          displayName: "Nishantha Fuel Courier",
          businessName: null,
          businessRegistrationNumber: null,
          nationalIdNumber: "199212345678",
          identityVerified: false,
          licenceVerified: false,
          canOperate: false,
          serviceCity: "Kandy",
          serviceDistrict: "Kandy",
          serviceRadiusKm: 12,
          supportedVehicleCategories: ["CAR", "THREE_WHEELER"],
          verificationNotes: null,
          rejectionReason: null,
          reviewedAt: null,
          reviewedBySubject: null,
          createdAt: "2026-12-10T10:00:00Z",
          updatedAt: "2026-12-10T10:00:00Z",
          version: 0,
          mechanicDetails: null,
          towingDetails: null,
          fuelDetails: {
            fuelStationAffiliation: null,
            deliveryVehicleRegistration: "CP-BK-1122",
            fuelTransportPermitNumber: "FTP-2026-01",
            driversLicenceNumber: "DL-FUEL-55",
            maxContainerLitres: null,
            supportedFuelTypes: ["PETROL_92"],
          },
          checklist: [
            {
              checkCode: "NATIONAL_IDENTITY",
              label: "National Identity Verification",
              applicable: true,
              mandatoryForApproval: true,
              verified: false,
              guidance: "Verify ID reference",
              notes: null,
              verifiedAt: null,
              verifiedBySubject: null,
            },
            {
              checkCode: "FUEL_SAFE_CONTAINER_COMPLIANCE",
              label: "Platform Approved Fuel-Safe Container Compliance",
              applicable: true,
              mandatoryForApproval: true,
              verified: false,
              guidance: "Verify fuel-safe container compliance",
              notes: null,
              verifiedAt: null,
              verifiedBySubject: null,
            },
          ],
        };
      }
      if (path.startsWith("/api/v1/admin/providers")) {
        return {
          content: [
            {
              providerId: "prov-fuel-1",
              userId: "user-fuel-1",
              email: "fuel1@roadrescue.local",
              fullName: "Nishantha Jayasinghe",
              phoneNumber: "+94774445566",
              providerType: "FUEL_SUPPLIER",
              operatingMode: null,
              approvalStatus: "PENDING_APPROVAL",
              accountStatus: "ACTIVE",
              keycloakSyncStatus: "SYNCED",
              displayName: "Nishantha Fuel Courier",
              businessName: null,
              identityVerified: false,
              licenceVerified: false,
              canOperate: false,
              serviceCity: "Kandy",
              serviceDistrict: "Kandy",
              serviceRadiusKm: 12,
              createdAt: "2026-12-10T10:00:00Z",
              version: 0,
            },
          ],
          number: 0,
          size: 20,
          totalElements: 1,
          totalPages: 1,
        };
      }
      if (path.startsWith("/api/v1/admin/pricing/mechanics")) {
        return [];
      }
      if (path.startsWith("/api/v1/admin/policies")) {
        return [
          {
            policyKey: "FUEL_MAX_EMERGENCY_DELIVERY_LITRES",
            policyValue: "2",
            valueType: "DECIMAL",
            unit: "LITRES",
            description: "Proposed initial configurable emergency fuel delivery limit.",
            updatedBySubject: null,
            updatedAt: "2026-12-10T10:00:00Z",
            version: 0,
          },
        ];
      }
      if (path.startsWith("/api/v1/admin/spare-parts")) {
        return {
          indicativeNotice:
            "Indicative reference price range only; actual selling price depends on confirmed workshop quotation.",
          items: [],
          page: 0,
          size: 20,
          totalElements: 0,
          totalPages: 0,
        };
      }
      return [];
    });
  });

  it("renders dashboard counts from PostgreSQL stats and marks future operational modules honestly", async () => {
    renderWithQuery(<AdminDashboardPage />);

    expect(await screen.findByText("Platform Governance Overview")).toBeInTheDocument();
    expect(await screen.findByText("Nishantha Fuel Courier")).toBeInTheDocument();
    expect(screen.getByText("Phase 4 & Phases 6-9")).toBeInTheDocument();
  });

  it("inspects Fuel Supplier with nullable operatingMode and disables approval until mandatory checklist passes", async () => {
    renderWithQuery(<AdminProvidersPage />, "/admin/providers?selected=prov-fuel-1");

    expect(
      await screen.findByText("Nishantha Fuel Courier — Verification & Governance"),
    ).toBeInTheDocument();
    expect(screen.getByText("Independent courier")).toBeInTheDocument();
    expect(
      screen.getByText("Platform Approved Fuel-Safe Container Compliance"),
    ).toBeInTheDocument();

    const approveButton = screen.getByRole("button", { name: /Approve Provider/i });
    expect(approveButton).toBeDisabled();
  });

  it("switches to Operational Policies tab and displays configurable initial fuel limit", async () => {
    renderWithQuery(<AdminPricingPage />, "/admin/pricing");

    const policiesTab = await screen.findByRole("tab", { name: /Operational Policies/i });
    fireEvent.click(policiesTab);

    await waitFor(() => {
      expect(screen.getByText("FUEL_MAX_EMERGENCY_DELIVERY_LITRES")).toBeInTheDocument();
      expect(screen.getByLabelText("Value for FUEL_MAX_EMERGENCY_DELIVERY_LITRES")).toHaveValue(
        "2",
      );
    });
  });

  it("displays indicative notice on Spare Parts and honest inactive notice on Operations", async () => {
    renderWithQuery(<AdminSparePartsPage />, "/admin/spare-parts");
    expect(await screen.findByText("Indicative Reference Prices Only")).toBeInTheDocument();

    renderWithQuery(<AdminOperationsPage />, "/admin/operations");
    expect(
      await screen.findByText("Operational Workflows Not Yet Active (Phase 3 Boundary)"),
    ).toBeInTheDocument();
  });

  it("blocks access cleanly when authenticated user accountStatus is SUSPENDED", () => {
    mockAuthState.session.accountStatus = "SUSPENDED";
    mockAuthState.session.accountStatusReason = "Abuse hold";
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={["/admin"]}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/admin" element={<div>Should not render</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText("Account Suspended")).toBeInTheDocument();
    expect(screen.getByText("Reason: Abuse hold")).toBeInTheDocument();
    expect(screen.queryByText("Should not render")).not.toBeInTheDocument();
  });
});
