import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { AuthProvider } from "react-oidc-context";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildOidcConfig } from "@/features/auth/oidc-config";
import { LandingPage } from "./landing-page";

function renderLandingPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <AuthProvider {...buildOidcConfig()}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <LandingPage />
        </MemoryRouter>
      </QueryClientProvider>
    </AuthProvider>,
  );
}

describe("LandingPage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("displays UP status when backend health endpoint responds UP", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ status: "UP" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    renderLandingPage();

    await waitFor(() => {
      expect(screen.getByTestId("backend-health-badge")).toHaveTextContent("API Status: UP");
    });
  });

  it("displays unavailable status when backend health request fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network failure")));

    renderLandingPage();

    await waitFor(() => {
      expect(screen.getByTestId("backend-health-badge")).toHaveTextContent("API Unavailable");
    });
  });
});
