import React from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { MechanicOnboardingPayload, ProviderCommonPayload } from "../types";
import { ProviderCommonFields } from "./provider-common-fields";

const MECHANIC_SPECIALIZATIONS = [
  "ENGINE",
  "ELECTRICAL",
  "BATTERY",
  "TYRES",
  "BRAKES",
  "GENERAL",
] as const;

interface MechanicOnboardingFormProps {
  initialFullName: string;
  isSubmitting: boolean;
  serverError: string | null;
  fieldErrors?: Record<string, string>;
  onSubmit: (payload: MechanicOnboardingPayload) => void;
}

export function MechanicOnboardingForm({
  initialFullName,
  isSubmitting,
  serverError,
  fieldErrors,
  onSubmit,
}: MechanicOnboardingFormProps) {
  const [common, setCommon] = React.useState<ProviderCommonPayload>({
    fullName: initialFullName,
    phoneNumber: "",
    preferredLanguage: "EN",
    operatingMode: "INDIVIDUAL",
    displayName: "",
    businessName: "",
    businessRegistrationNumber: "",
    nationalIdNumber: "",
    serviceCity: "",
    serviceDistrict: "",
    serviceRadiusKm: 15,
    supportedVehicleCategories: ["MOTORCYCLE", "CAR"],
  });
  const [mobileServiceAvailable, setMobileServiceAvailable] = React.useState(true);
  const [workshopAddress, setWorkshopAddress] = React.useState("");
  const [specializations, setSpecializations] = React.useState<string[]>(["GENERAL"]);
  const [tradeCertificateNumber, setTradeCertificateNumber] = React.useState("");
  const [driversLicenceNumber, setDriversLicenceNumber] = React.useState("");
  const [yearsOfExperience, setYearsOfExperience] = React.useState(2);
  const [validationError, setValidationError] = React.useState<string | null>(null);

  function toggleSpecialization(spec: string) {
    setSpecializations((prev) =>
      prev.includes(spec) ? prev.filter((item) => item !== spec) : [...prev, spec],
    );
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (
      !common.fullName.trim() ||
      !common.displayName.trim() ||
      !common.phoneNumber.trim() ||
      !common.nationalIdNumber.trim() ||
      !common.serviceCity.trim() ||
      !common.serviceDistrict.trim()
    ) {
      setValidationError("Complete all required contact, identity, and service location fields.");
      return;
    }
    if (
      common.operatingMode === "BUSINESS" &&
      (!common.businessName?.trim() || !common.businessRegistrationNumber?.trim())
    ) {
      setValidationError(
        "Registered businesses must provide a business name and registration number.",
      );
      return;
    }
    if (common.supportedVehicleCategories.length === 0) {
      setValidationError("Select at least one supported vehicle category.");
      return;
    }
    if (specializations.length === 0) {
      setValidationError("Select at least one mechanic specialization.");
      return;
    }
    if (mobileServiceAvailable && !driversLicenceNumber.trim()) {
      setValidationError(
        "Driver's licence number is required when offering mobile roadside repairs.",
      );
      return;
    }
    if (!mobileServiceAvailable && !workshopAddress.trim()) {
      setValidationError("Workshop address is required for garage-only mechanics.");
      return;
    }

    setValidationError(null);
    onSubmit({
      common: {
        ...common,
        fullName: common.fullName.trim(),
        displayName: common.displayName.trim(),
        phoneNumber: common.phoneNumber.trim(),
        businessName: common.businessName?.trim() || undefined,
        businessRegistrationNumber: common.businessRegistrationNumber?.trim() || undefined,
      },
      mobileServiceAvailable,
      workshopAddress: workshopAddress.trim() || undefined,
      specializations,
      tradeCertificateNumber: tradeCertificateNumber.trim() || undefined,
      driversLicenceNumber: driversLicenceNumber.trim() || undefined,
      yearsOfExperience,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {validationError || serverError ? (
        <Alert variant="destructive">
          <AlertTitle>Unable to submit mechanic application</AlertTitle>
          <AlertDescription>{validationError ?? serverError}</AlertDescription>
        </Alert>
      ) : null}

      <ProviderCommonFields
        value={common}
        onChange={setCommon}
        fieldErrors={fieldErrors}
        individualHint="Independent mobile or solo mechanic without a business registration."
      />

      <div className="border-t pt-5">
        <h3 className="text-base font-semibold">Mechanic Credentials &amp; Specializations</h3>
        <div className="mt-4 space-y-4">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={mobileServiceAvailable}
              onChange={(e) => setMobileServiceAvailable(e.target.checked)}
              className="accent-primary h-4 w-4"
            />
            <span>Available for mobile on-site roadside dispatch</span>
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="mech-dl" required={mobileServiceAvailable}>
                Driver&apos;s licence number {mobileServiceAvailable ? "" : "(optional)"}
              </Label>
              <Input
                id="mech-dl"
                value={driversLicenceNumber}
                onChange={(e) => setDriversLicenceNumber(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mech-workshop" required={!mobileServiceAvailable}>
                Workshop address {!mobileServiceAvailable ? "" : "(optional)"}
              </Label>
              <Input
                id="mech-workshop"
                value={workshopAddress}
                onChange={(e) => setWorkshopAddress(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mech-cert">Trade / NVQ certificate reference (optional)</Label>
              <Input
                id="mech-cert"
                value={tradeCertificateNumber}
                onChange={(e) => setTradeCertificateNumber(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mech-exp" required>
                Years of experience
              </Label>
              <Input
                id="mech-exp"
                type="number"
                min={0}
                max={70}
                value={yearsOfExperience}
                onChange={(e) => setYearsOfExperience(Number(e.target.value) || 0)}
              />
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-foreground text-sm font-medium">
              Repair specializations <span className="text-destructive">*</span>
            </legend>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {MECHANIC_SPECIALIZATIONS.map((spec) => {
                const checked = specializations.includes(spec);
                return (
                  <label
                    key={spec}
                    className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium ${
                      checked ? "border-primary bg-primary/5" : "border-border"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSpecialization(spec)}
                      className="accent-primary h-4 w-4"
                    />
                    <span>{spec}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        </div>
      </div>

      <Button type="submit" className="w-full sm:w-auto" disabled={isSubmitting}>
        {isSubmitting ? "Submitting application..." : "Submit Mechanic Application"}
      </Button>
    </form>
  );
}
