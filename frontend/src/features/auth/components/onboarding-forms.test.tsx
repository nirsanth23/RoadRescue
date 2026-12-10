import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { AuthProvider } from "react-oidc-context";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { buildOidcConfig } from "../oidc-config";
import { RegisterSelectionPage } from "../pages/register-selection-page";
import { FuelSupplierOnboardingForm } from "./fuel-supplier-onboarding-form";
import { MechanicOnboardingForm } from "./mechanic-onboarding-form";
import { TowingOnboardingForm } from "./towing-onboarding-form";

function withProviders(ui: React.ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <AuthProvider {...buildOidcConfig()}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <Routes>
            <Route path="*" element={ui} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </AuthProvider>,
  );
}

describe("Registration and onboarding forms", () => {
  it("never exposes ADMIN registration on RegisterSelectionPage", () => {
    withProviders(<RegisterSelectionPage />);
    expect(screen.getByText(/Driver \/ Customer/i)).toBeInTheDocument();
    expect(screen.getByText(/Service Provider/i)).toBeInTheDocument();
    expect(screen.getByText(/cannot be requested via public registration/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Admin$/i })).not.toBeInTheDocument();
  });

  it("allows independent mechanic submission without business name or BRN and rejects invalid business mode", () => {
    const onSubmit = vi.fn();
    render(
      <MechanicOnboardingForm
        initialFullName="Kamal Silva"
        isSubmitting={false}
        serverError={null}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Public service display name/i), {
      target: { value: "Kamal Mobile Repairs" },
    });
    fireEvent.change(screen.getByLabelText(/Contact phone number/i), {
      target: { value: "+94771234567" },
    });
    fireEvent.change(screen.getByLabelText(/National ID \/ Passport/i), {
      target: { value: "199212345678" },
    });
    fireEvent.change(screen.getByLabelText(/Service city/i), {
      target: { value: "Kandy" },
    });
    fireEvent.change(screen.getByLabelText(/Service district/i), {
      target: { value: "Kandy" },
    });
    fireEvent.change(screen.getByLabelText(/Driver's licence number/i), {
      target: { value: "DL-445566" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Submit Mechanic Application/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0]?.[0].common.operatingMode).toBe("INDIVIDUAL");
    expect(onSubmit.mock.calls[0]?.[0].common.businessName).toBeUndefined();

    // Switching to Registered Business requires business name & BRN
    fireEvent.click(screen.getByRole("button", { name: /Registered Business/i }));
    fireEvent.click(screen.getByRole("button", { name: /Submit Mechanic Application/i }));
    expect(
      screen.getByText(
        /Registered businesses must provide a business name and registration number/i,
      ),
    ).toBeInTheDocument();
  });

  it("allows individual fuel suppliers without business registration or station affiliation", () => {
    const onSubmit = vi.fn();
    render(
      <FuelSupplierOnboardingForm
        initialFullName="Tharindu Perera"
        isSubmitting={false}
        serverError={null}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Public service display name/i), {
      target: { value: "Tharindu Fuel Delivery" },
    });
    fireEvent.change(screen.getByLabelText(/Contact phone number/i), {
      target: { value: "+94772223344" },
    });
    fireEvent.change(screen.getByLabelText(/National ID \/ Passport/i), {
      target: { value: "199412345678" },
    });
    fireEvent.change(screen.getByLabelText(/Service city/i), {
      target: { value: "Matara" },
    });
    fireEvent.change(screen.getByLabelText(/Service district/i), {
      target: { value: "Matara" },
    });
    fireEvent.change(screen.getByLabelText(/Fuel transport permit/i), {
      target: { value: "FUEL-901" },
    });
    fireEvent.change(screen.getByLabelText(/Driver's licence number/i), {
      target: { value: "DL-881122" },
    });
    fireEvent.change(screen.getByLabelText(/Delivery vehicle registration/i), {
      target: { value: "SP BGT-1122" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Submit Fuel Supplier Application/i }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0]?.[0].common.operatingMode).toBe("INDIVIDUAL");
    expect(onSubmit.mock.calls[0]?.[0].fuelStationAffiliation).toBeUndefined();
  });

  it("validates required towing licences before submission", () => {
    const onSubmit = vi.fn();
    render(
      <TowingOnboardingForm
        initialFullName="Saman Fernando"
        isSubmitting={false}
        serverError={null}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Submit Towing Provider Application/i }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByText(/Complete all required contact, identity, and service location fields/i),
    ).toBeInTheDocument();
  });
});
