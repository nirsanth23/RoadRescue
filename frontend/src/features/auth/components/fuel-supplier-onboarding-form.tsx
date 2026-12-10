import React from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { FuelSupplierOnboardingPayload, FuelType } from "../types";
import { ProviderCommonFields } from "./provider-common-fields";
import {
  createInitialProviderCommonState,
  type ProviderCommonFormState,
  validateAndBuildProviderCommonPayload,
} from "./provider-common-utils";

const FUEL_OPTIONS: { value: FuelType; label: string }[] = [
  { value: "PETROL_92", label: "Petrol 92" },
  { value: "PETROL_95", label: "Petrol 95" },
  { value: "AUTO_DIESEL", label: "Auto Diesel" },
  { value: "SUPER_DIESEL", label: "Super Diesel" },
];

interface FuelSupplierOnboardingFormProps {
  initialFullName: string;
  isSubmitting: boolean;
  serverError: string | null;
  fieldErrors?: Record<string, string>;
  onSubmit: (payload: FuelSupplierOnboardingPayload) => void;
}

export function FuelSupplierOnboardingForm({
  initialFullName,
  isSubmitting,
  serverError,
  fieldErrors,
  onSubmit,
}: FuelSupplierOnboardingFormProps) {
  const [common, setCommon] = React.useState<ProviderCommonFormState>(() =>
    createInitialProviderCommonState(initialFullName),
  );
  const [fuelStationAffiliation, setFuelStationAffiliation] = React.useState("");
  const [deliveryVehicleRegistration, setDeliveryVehicleRegistration] = React.useState("");
  const [fuelTransportPermitNumber, setFuelTransportPermitNumber] = React.useState("");
  const [driversLicenceNumber, setDriversLicenceNumber] = React.useState("");
  const [supportedFuelTypes, setSupportedFuelTypes] = React.useState<FuelType[]>([]);
  const [validationError, setValidationError] = React.useState<string | null>(null);

  function toggleFuelType(fuelType: FuelType) {
    setSupportedFuelTypes((prev) =>
      prev.includes(fuelType) ? prev.filter((item) => item !== fuelType) : [...prev, fuelType],
    );
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const commonResult = validateAndBuildProviderCommonPayload(common, {
      requireOperatingMode: false,
    });
    if ("error" in commonResult) {
      setValidationError(commonResult.error);
      return;
    }

    if (
      !deliveryVehicleRegistration.trim() ||
      !fuelTransportPermitNumber.trim() ||
      !driversLicenceNumber.trim()
    ) {
      setValidationError(
        "Delivery vehicle registration, fuel transport permit, and driver's licence are required.",
      );
      return;
    }
    if (supportedFuelTypes.length === 0) {
      setValidationError("Select at least one fuel grade you can safely deliver.");
      return;
    }

    setValidationError(null);
    onSubmit({
      common: commonResult.payload,
      fuelStationAffiliation: fuelStationAffiliation.trim() || undefined,
      deliveryVehicleRegistration: deliveryVehicleRegistration.trim(),
      fuelTransportPermitNumber: fuelTransportPermitNumber.trim(),
      driversLicenceNumber: driversLicenceNumber.trim(),
      supportedFuelTypes,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {validationError || serverError ? (
        <Alert variant="destructive">
          <AlertTitle>Unable to submit fuel supplier application</AlertTitle>
          <AlertDescription>{validationError ?? serverError}</AlertDescription>
        </Alert>
      ) : null}

      <ProviderCommonFields
        value={common}
        onChange={setCommon}
        fieldErrors={fieldErrors}
        showOperatingMode={false}
      />

      <div className="border-t pt-5">
        <h3 className="text-base font-semibold">Fuel Safety Permits &amp; Delivery Grades</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="fuel-permit" required>
              Fuel transport permit / dealer authorization
            </Label>
            <Input
              id="fuel-permit"
              value={fuelTransportPermitNumber}
              onChange={(e) => setFuelTransportPermitNumber(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="fuel-dl" required>
              Driver&apos;s licence number
            </Label>
            <Input
              id="fuel-dl"
              value={driversLicenceNumber}
              onChange={(e) => setDriversLicenceNumber(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="fuel-vehicle" required>
              Delivery vehicle registration number
            </Label>
            <Input
              id="fuel-vehicle"
              value={deliveryVehicleRegistration}
              onChange={(e) => setDeliveryVehicleRegistration(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="fuel-station">Partner fuel station name</Label>
            <Input
              id="fuel-station"
              placeholder="Optional"
              value={fuelStationAffiliation}
              onChange={(e) => setFuelStationAffiliation(e.target.value)}
            />
          </div>
        </div>

        <fieldset className="mt-4 space-y-2">
          <legend className="text-foreground text-sm font-medium">
            Supported fuel grades <span className="text-destructive">*</span>
          </legend>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {FUEL_OPTIONS.map((option) => {
              const checked = supportedFuelTypes.includes(option.value);
              return (
                <label
                  key={option.value}
                  className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium ${
                    checked ? "border-primary bg-primary/5" : "border-border"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleFuelType(option.value)}
                    className="accent-primary h-4 w-4"
                  />
                  <span>{option.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </div>

      <Button type="submit" className="w-full sm:w-auto" disabled={isSubmitting}>
        {isSubmitting ? "Submitting application..." : "Submit Fuel Supplier Application"}
      </Button>
    </form>
  );
}
