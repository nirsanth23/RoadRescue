import React from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { ProviderCommonPayload, TowingOnboardingPayload, TowTruckType } from "../types";
import { ProviderCommonFields } from "./provider-common-fields";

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
  const [common, setCommon] = React.useState<ProviderCommonPayload>({
    fullName: initialFullName,
    phoneNumber: "",
    preferredLanguage: "EN",
    operatingMode: "BUSINESS",
    displayName: "",
    businessName: "",
    businessRegistrationNumber: "",
    nationalIdNumber: "",
    serviceCity: "",
    serviceDistrict: "",
    serviceRadiusKm: 35,
    supportedVehicleCategories: ["CAR", "MINIVAN"],
  });
  const [vehicleRegistrationNumber, setVehicleRegistrationNumber] = React.useState("");
  const [towTruckType, setTowTruckType] = React.useState<TowTruckType>("FLATBED");
  const [commercialDriverLicenceNumber, setCommercialDriverLicenceNumber] = React.useState("");
  const [carrierPermitNumber, setCarrierPermitNumber] = React.useState("");
  const [maxLoadTonnes, setMaxLoadTonnes] = React.useState("3.5");
  const [validationError, setValidationError] = React.useState<string | null>(null);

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
      vehicleRegistrationNumber: vehicleRegistrationNumber.trim(),
      towTruckType,
      commercialDriverLicenceNumber: commercialDriverLicenceNumber.trim(),
      carrierPermitNumber: carrierPermitNumber.trim(),
      maxLoadTonnes: Number(maxLoadTonnes) || 3.5,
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
              value={maxLoadTonnes}
              onChange={(e) => setMaxLoadTonnes(e.target.value)}
              required
            />
          </div>
        </div>
      </div>

      <Button type="submit" className="w-full sm:w-auto" disabled={isSubmitting}>
        {isSubmitting ? "Submitting application..." : "Submit Towing Provider Application"}
      </Button>
    </form>
  );
}
