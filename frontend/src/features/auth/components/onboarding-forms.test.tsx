import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { AuthProvider } from "react-oidc-context";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { buildOidcConfig } from "../oidc-config";
import { RegisterSelectionPage } from "../pages/register-selection-page";
import { CustomerOnboardingForm } from "./customer-onboarding-form";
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

  it("renders mandatory customer fields without primary vehicle category or optional labels", () => {
    const onSubmit = vi.fn();
    render(
      <CustomerOnboardingForm
        initialFullName="Asha Kumari"
        isSubmitting={false}
        serverError={null}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.queryByLabelText(/Primary vehicle category/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\(optional\)/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Mobile phone number/i), {
      target: { value: "+94771234567" },
    });
    // Missing home city and emergency contact must block submission
    fireEvent.click(screen.getByRole("button", { name: /Complete Customer Setup/i }));
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Home city/i), {
      target: { value: "Colombo" },
    });
    fireEvent.change(screen.getByLabelText(/Emergency contact name/i), {
      target: { value: "Suresh Kumari" },
    });
    fireEvent.change(screen.getByLabelText(/Emergency contact phone/i), {
      target: { value: "+94770009999" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Complete Customer Setup/i }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0]?.[0]).toEqual({
      fullName: "Asha Kumari",
      phoneNumber: "+94771234567",
      preferredLanguage: "EN",
      city: "Colombo",
      emergencyContactName: "Suresh Kumari",
      emergencyContactPhone: "+94770009999",
    });
  });

  it("keeps mechanic radius, experience, and categories initially empty and enforces explicit input", () => {
    const onSubmit = vi.fn();
    render(
      <MechanicOnboardingForm
        initialFullName="Kamal Silva"
        isSubmitting={false}
        serverError={null}
        onSubmit={onSubmit}
      />,
    );

    const radiusInput = screen.getByLabelText(/Coverage radius/i) as HTMLInputElement;
    const expInput = screen.getByLabelText(/Years of experience/i) as HTMLInputElement;
    expect(radiusInput.value).toBe("");
    expect(expInput.value).toBe("");
    expect((screen.getByLabelText(/Motorcycles/i) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByLabelText(/Cars/i) as HTMLInputElement).checked).toBe(false);

    fireEvent.change(screen.getByLabelText(/Public service display name/i), {
      target: { value: "Kamal Mobile Repairs" },
    });
    fireEvent.change(screen.getByLabelText(/Contact phone number/i), {
      target: { value: "+94771234567" },
    });
    fireEvent.change(screen.getByLabelText(/National ID \/ Passport/i), {
      target: { value: "199212345678" },
    });
    fireEvent.change(screen.getByLabelText(/Service city/i), { target: { value: "Kandy" } });
    fireEvent.change(screen.getByLabelText(/Service district/i), { target: { value: "Kandy" } });
    fireEvent.change(screen.getByLabelText(/Driver's licence number/i), {
      target: { value: "DL-445566" },
    });

    // Missing coverage radius, vehicle categories, and years of experience must reject submission
    fireEvent.click(screen.getByRole("button", { name: /Submit Mechanic Application/i }));
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(radiusInput, { target: { value: "20" } });
    fireEvent.click(screen.getByLabelText(/Cars/i));
    fireEvent.change(expInput, { target: { value: "4" } });

    fireEvent.click(screen.getByRole("button", { name: /Submit Mechanic Application/i }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0]?.[0].common.operatingMode).toBe("INDIVIDUAL");
    expect(onSubmit.mock.calls[0]?.[0].common.serviceRadiusKm).toBe(20);
    expect(onSubmit.mock.calls[0]?.[0].yearsOfExperience).toBe(4);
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

  it("keeps towing radius, max load capacity, and categories empty initially and rejects incomplete forms", () => {
    const onSubmit = vi.fn();
    render(
      <TowingOnboardingForm
        initialFullName="Saman Fernando"
        isSubmitting={false}
        serverError={null}
        onSubmit={onSubmit}
      />,
    );

    const radiusInput = screen.getByLabelText(/Coverage radius/i) as HTMLInputElement;
    const loadInput = screen.getByLabelText(/Maximum load capacity/i) as HTMLInputElement;
    expect(radiusInput.value).toBe("");
    expect(loadInput.value).toBe("");
    expect((screen.getByLabelText(/Cars/i) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByLabelText(/Minivans/i) as HTMLInputElement).checked).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: /Submit Towing Provider Application/i }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("omits operating mode and container capacity from fuel suppliers and works with or without partner station", () => {
    const onSubmit = vi.fn();
    render(
      <FuelSupplierOnboardingForm
        initialFullName="Tharindu Perera"
        isSubmitting={false}
        serverError={null}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.queryByText(/How do you operate\?/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Approved container capacity/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Partner fuel station name$/i)).toBeInTheDocument();
    expect(
      screen.queryByText(/Partner fuel station name \(optional for individual couriers\)/i),
    ).not.toBeInTheDocument();

    const radiusInput = screen.getByLabelText(/Coverage radius/i) as HTMLInputElement;
    expect(radiusInput.value).toBe("");
    expect((screen.getByLabelText(/Cars/i) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByLabelText(/Petrol 92/i) as HTMLInputElement).checked).toBe(false);

    fireEvent.change(screen.getByLabelText(/Public service display name/i), {
      target: { value: "Tharindu Fuel Delivery" },
    });
    fireEvent.change(screen.getByLabelText(/Contact phone number/i), {
      target: { value: "+94772223344" },
    });
    fireEvent.change(screen.getByLabelText(/National ID \/ Passport/i), {
      target: { value: "199412345678" },
    });
    fireEvent.change(screen.getByLabelText(/Service city/i), { target: { value: "Matara" } });
    fireEvent.change(screen.getByLabelText(/Service district/i), { target: { value: "Matara" } });
    fireEvent.change(screen.getByLabelText(/Fuel transport permit/i), {
      target: { value: "FUEL-901" },
    });
    fireEvent.change(screen.getByLabelText(/Driver's licence number/i), {
      target: { value: "DL-881122" },
    });
    fireEvent.change(screen.getByLabelText(/Delivery vehicle registration/i), {
      target: { value: "SP BGT-1122" },
    });

    // Missing coverage radius, vehicle categories, and fuel grades must reject submission
    fireEvent.click(screen.getByRole("button", { name: /Submit Fuel Supplier Application/i }));
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(radiusInput, { target: { value: "15" } });
    fireEvent.click(screen.getByLabelText(/Motorcycles/i));
    fireEvent.click(screen.getByLabelText(/Petrol 92/i));

    // Submit without partner fuel station name
    fireEvent.click(screen.getByRole("button", { name: /Submit Fuel Supplier Application/i }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0]?.[0].common.operatingMode).toBeUndefined();
    expect(onSubmit.mock.calls[0]?.[0]).not.toHaveProperty("maxContainerLitres");
    expect(onSubmit.mock.calls[0]?.[0].fuelStationAffiliation).toBeUndefined();

    // Submit with optional partner fuel station name
    fireEvent.change(screen.getByLabelText(/^Partner fuel station name$/i), {
      target: { value: "Lanka IOC Matara" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Submit Fuel Supplier Application/i }));
    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(onSubmit.mock.calls[1]?.[0].fuelStationAffiliation).toBe("Lanka IOC Matara");
  });
});
