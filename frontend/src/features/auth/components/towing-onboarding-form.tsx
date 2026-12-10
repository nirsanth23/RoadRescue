import React from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { TowingOnboardingPayload, TowTruckType } from "../types";
import { ProviderCommonFields } from "./provider-common-fields";
import {
  createInitialProviderCommonState,
  type ProviderCommonFormState,
  validateAndBuildProviderCommonPayload,
} from "./provider-common-utils";

interface TowingOnboardingFormProps {
  initialFullName: string;
  isSubmitting: boolean;
  serverError: string | null;
  fieldErrors?: Record<string, string>;
  onSubmit: (payload: TowingOnboardingPayload) => void;
}

export function TowingOnboardingForm({
  initialFullName,
  isSubmitting,
  serverError,
  fieldErrors,
  onSubmit,
}: TowingOnboardingFormProps) {
  const [common, setCommon] = React.useState<ProviderCommonFormState>(() =>
    createInitialProviderCommonState(initialFullName, "BUSINESS"),
  );
  const [vehicleRegistrationNumber, setVehicleRegistrationNumber] = React.useState("");
  const [towTruckType, setTowTruckType] = React.useState<TowTruckType>("FLATBED");
  const [commercialDriverLicenceNumber, setCommercialDriverLicenceNumber] = React.useState("");
  const [carrierPermitNumber, setCarrierPermitNumber] = React.useState("");
  const [maxLoadTonnes, setMaxLoadTonnes] = React.useState("");
  const [validationError, setValidationError] = React.useState<string | null>(null);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const commonResult = validateAndBuildProviderCommonPayload(common, {
      requireOperatingMode: true,
    });
    if ("error" in commonResult) {
      setValidationError(commonResult.error);
      return;
    }

    if (
      !vehicleRegistrationNumber.trim() ||
      !commercialDriverLicenceNumber.trim() ||
      !carrierPermitNumber.trim()
    ) {
      setValidationError(
        "Vehicle registration, commercial driving licence, and carrier permit are required.",
      );
      return;
    }

    const loadRaw = maxLoadTonnes.trim();
    const parsedLoad = Number(loadRaw);
    if (!loadRaw || !Number.isFinite(parsedLoad) || parsedLoad < 0.5 || parsedLoad > 50) {
      setValidationError("Enter a maximum load capacity between 0.5 and 50 tonnes.");
      return;
    }

    setValidationError(null);
    onSubmit({
      common: commonResult.payload,
      vehicleRegistrationNumber: vehicleRegistrationNumber.trim(),
      towTruckType,
      commercialDriverLicenceNumber: commercialDriverLicenceNumber.trim(),
      carrierPermitNumber: carrierPermitNumber.trim(),
      maxLoadTonnes: parsedLoad,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {validationError || serverError ? (
        <Alert variant="destructive">
          <AlertTitle>Unable to submit towing provider application</AlertTitle>
          <AlertDescription>{validationError ?? serverError}</AlertDescription>
        </Alert>
      ) : null}

      <ProviderCommonFields
        value={common}
        onChange={setCommon}
        fieldErrors={fieldErrors}
        individualHint="Independent owner-operator with a licensed recovery vehicle."
      />

      <div className="border-t pt-5">
        <h3 className="text-base font-semibold">Recovery Vehicle &amp; Carrier Licences</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="tow-reg" required>
              Recovery vehicle registration number
            </Label>
            <Input
              id="tow-reg"
              placeholder="WP LK-7741"
              value={vehicleRegistrationNumber}
              onChange={(e) => setVehicleRegistrationNumber(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tow-type" required>
              Tow truck configuration
            </Label>
            <Select
              id="tow-type"
              value={towTruckType}
              onChange={(e) => setTowTruckType(e.target.value as TowTruckType)}
            >
              <option value="FLATBED">Flatbed Carrier</option>
              <option value="WHEEL_LIFT">Wheel-Lift</option>
              <option value="INTEGRATED">Integrated Boom</option>
              <option value="HEAVY_RECOVERY">Heavy Recovery</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tow-cdl" required>
              Commercial driving licence number
            </Label>
            <Input
              id="tow-cdl"
              value={commercialDriverLicenceNumber}
              onChange={(e) => setCommercialDriverLicenceNumber(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tow-permit" required>
              Carrier / transport permit number
            </Label>
            <Input
              id="tow-permit"
              value={carrierPermitNumber}
              onChange={(e) => setCarrierPermitNumber(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tow-load" required>
              Maximum load capacity (tonnes)
            </Label>
            <Input
              id="tow-load"
              type="number"
              step="0.5"
              min="0.5"
              max="50"
              placeholder="e.g. 3.5"
              value={maxLoadTonnes}
              onChange={(e) => setMaxLoadTonnes(e.target.value)}
              required
            />
            {fieldErrors?.maxLoadTonnes ? (
              <p className="text-destructive text-xs">{fieldErrors.maxLoadTonnes}</p>
            ) : null}
          </div>
        </div>
      </div>

      <Button type="submit" className="w-full sm:w-auto" disabled={isSubmitting}>
        {isSubmitting ? "Submitting application..." : "Submit Towing Provider Application"}
      </Button>
    </form>
  );
}
