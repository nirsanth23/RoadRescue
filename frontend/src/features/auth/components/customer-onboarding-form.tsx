import React from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { CustomerOnboardingPayload, PreferredLanguage, VehicleCategory } from "../types";

interface CustomerOnboardingFormProps {
  initialFullName: string;
  isSubmitting: boolean;
  serverError: string | null;
  fieldErrors?: Record<string, string>;
  onSubmit: (payload: CustomerOnboardingPayload) => void;
}

export function CustomerOnboardingForm({
  initialFullName,
  isSubmitting,
  serverError,
  fieldErrors,
  onSubmit,
}: CustomerOnboardingFormProps) {
  const [fullName, setFullName] = React.useState(initialFullName);
  const [phoneNumber, setPhoneNumber] = React.useState("");
  const [preferredLanguage, setPreferredLanguage] = React.useState<PreferredLanguage>("EN");
  const [city, setCity] = React.useState("");
  const [defaultVehicleCategory, setDefaultVehicleCategory] =
    React.useState<VehicleCategory>("CAR");
  const [emergencyContactName, setEmergencyContactName] = React.useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = React.useState("");
  const [validationError, setValidationError] = React.useState<string | null>(null);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!fullName.trim() || !phoneNumber.trim()) {
      setValidationError("Full name and phone number are required.");
      return;
    }
    setValidationError(null);
    onSubmit({
      fullName: fullName.trim(),
      phoneNumber: phoneNumber.trim(),
      preferredLanguage,
      city: city.trim() || undefined,
      emergencyContactName: emergencyContactName.trim() || undefined,
      emergencyContactPhone: emergencyContactPhone.trim() || undefined,
      defaultVehicleCategory,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {validationError || serverError ? (
        <Alert variant="destructive">
          <AlertTitle>Unable to complete customer setup</AlertTitle>
          <AlertDescription>{validationError ?? serverError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="cust-fullName" required>
            Full name
          </Label>
          <Input
            id="cust-fullName"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
          {fieldErrors?.fullName ? (
            <p className="text-destructive text-xs">{fieldErrors.fullName}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cust-phone" required>
            Mobile phone number
          </Label>
          <Input
            id="cust-phone"
            type="tel"
            placeholder="+94 77 123 4567"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            required
          />
          {fieldErrors?.phoneNumber ? (
            <p className="text-destructive text-xs">{fieldErrors.phoneNumber}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cust-language" required>
            Preferred language
          </Label>
          <Select
            id="cust-language"
            value={preferredLanguage}
            onChange={(e) => setPreferredLanguage(e.target.value as PreferredLanguage)}
          >
            <option value="EN">English</option>
            <option value="SI">Sinhala</option>
            <option value="TA">Tamil</option>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cust-vehicle">Primary vehicle category</Label>
          <Select
            id="cust-vehicle"
            value={defaultVehicleCategory}
            onChange={(e) => setDefaultVehicleCategory(e.target.value as VehicleCategory)}
          >
            <option value="MOTORCYCLE">Motorcycle</option>
            <option value="THREE_WHEELER">Three-Wheeler</option>
            <option value="CAR">Car</option>
            <option value="MINIVAN">Minivan</option>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cust-city">Home city (optional)</Label>
          <Input
            id="cust-city"
            placeholder="Colombo"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cust-ec-name">Emergency contact name (optional)</Label>
          <Input
            id="cust-ec-name"
            value={emergencyContactName}
            onChange={(e) => setEmergencyContactName(e.target.value)}
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="cust-ec-phone">Emergency contact phone (optional)</Label>
          <Input
            id="cust-ec-phone"
            type="tel"
            placeholder="+94 77 000 0000"
            value={emergencyContactPhone}
            onChange={(e) => setEmergencyContactPhone(e.target.value)}
          />
          {fieldErrors?.emergencyContactPhone ? (
            <p className="text-destructive text-xs">{fieldErrors.emergencyContactPhone}</p>
          ) : null}
        </div>
      </div>

      <Button type="submit" className="w-full sm:w-auto" disabled={isSubmitting}>
        {isSubmitting ? "Creating customer profile..." : "Complete Customer Setup"}
      </Button>
    </form>
  );
}
