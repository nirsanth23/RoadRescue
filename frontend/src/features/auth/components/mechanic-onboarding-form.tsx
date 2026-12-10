import React from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { MechanicOnboardingPayload } from "../types";
import { ProviderCommonFields } from "./provider-common-fields";
import {
  createInitialProviderCommonState,
  type ProviderCommonFormState,
  validateAndBuildProviderCommonPayload,
} from "./provider-common-utils";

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
  const [common, setCommon] = React.useState<ProviderCommonFormState>(() =>
    createInitialProviderCommonState(initialFullName, "INDIVIDUAL"),
  );
  const [mobileServiceAvailable, setMobileServiceAvailable] = React.useState(true);
  const [workshopAddress, setWorkshopAddress] = React.useState("");
  const [specializations, setSpecializations] = React.useState<string[]>(["GENERAL"]);
  const [tradeCertificateNumber, setTradeCertificateNumber] = React.useState("");
  const [driversLicenceNumber, setDriversLicenceNumber] = React.useState("");
  const [yearsOfExperience, setYearsOfExperience] = React.useState("");
  const [validationError, setValidationError] = React.useState<string | null>(null);

  function toggleSpecialization(spec: string) {
    setSpecializations((prev) =>
      prev.includes(spec) ? prev.filter((item) => item !== spec) : [...prev, spec],
    );
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const commonResult = validateAndBuildProviderCommonPayload(common, {
      requireOperatingMode: true,
    });
    if ("error" in commonResult) {
      setValidationError(commonResult.error);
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

    const experienceRaw = yearsOfExperience.trim();
    const parsedExperience = Number(experienceRaw);
    if (
      !experienceRaw ||
      !Number.isInteger(parsedExperience) ||
      parsedExperience < 0 ||
      parsedExperience > 70
    ) {
      setValidationError("Enter years of experience between 0 and 70.");
      return;
    }

    setValidationError(null);
    onSubmit({
      common: commonResult.payload,
      mobileServiceAvailable,
      workshopAddress: workshopAddress.trim() || undefined,
      specializations,
      tradeCertificateNumber: tradeCertificateNumber.trim() || undefined,
      driversLicenceNumber: driversLicenceNumber.trim() || undefined,
      yearsOfExperience: parsedExperience,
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
                placeholder="e.g. 5"
                value={yearsOfExperience}
                onChange={(e) => setYearsOfExperience(e.target.value)}
                required
              />
              {fieldErrors?.yearsOfExperience ? (
                <p className="text-destructive text-xs">{fieldErrors.yearsOfExperience}</p>
              ) : null}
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
