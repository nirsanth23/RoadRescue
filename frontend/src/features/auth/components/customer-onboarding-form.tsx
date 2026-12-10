import React from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { CustomerOnboardingPayload, PreferredLanguage } from "../types";

const PHONE_PATTERN = /^[+]?[0-9\s-]{7,20}$/;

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
  const [emergencyContactName, setEmergencyContactName] = React.useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = React.useState("");
  const [validationError, setValidationError] = React.useState<string | null>(null);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (
      !fullName.trim() ||
      !phoneNumber.trim() ||
      !city.trim() ||
      !emergencyContactName.trim() ||
      !emergencyContactPhone.trim()
    ) {
      setValidationError(
        "Full name, mobile phone number, preferred language, home city, emergency contact name, and emergency contact phone are all required.",
      );
      return;
    }
    if (!PHONE_PATTERN.test(phoneNumber.trim())) {
      setValidationError("Enter a valid mobile phone number (7-20 digits).");
      return;
    }
    if (!PHONE_PATTERN.test(emergencyContactPhone.trim())) {
      setValidationError("Enter a valid emergency contact phone number (7-20 digits).");
      return;
    }

    setValidationError(null);
    onSubmit({
      fullName: fullName.trim(),
      phoneNumber: phoneNumber.trim(),
      preferredLanguage,
      city: city.trim(),
      emergencyContactName: emergencyContactName.trim(),
      emergencyContactPhone: emergencyContactPhone.trim(),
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
            required
          >
            <option value="EN">English</option>
            <option value="SI">Sinhala</option>
            <option value="TA">Tamil</option>
          </Select>
          {fieldErrors?.preferredLanguage ? (
            <p className="text-destructive text-xs">{fieldErrors.preferredLanguage}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cust-city" required>
            Home city
          </Label>
          <Input
            id="cust-city"
            placeholder="Colombo"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            required
          />
          {fieldErrors?.city ? (
            <p className="text-destructive text-xs">{fieldErrors.city}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cust-ec-name" required>
            Emergency contact name
          </Label>
          <Input
            id="cust-ec-name"
            value={emergencyContactName}
            onChange={(e) => setEmergencyContactName(e.target.value)}
            required
          />
          {fieldErrors?.emergencyContactName ? (
            <p className="text-destructive text-xs">{fieldErrors.emergencyContactName}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cust-ec-phone" required>
            Emergency contact phone
          </Label>
          <Input
            id="cust-ec-phone"
            type="tel"
            placeholder="+94 77 000 0000"
            value={emergencyContactPhone}
            onChange={(e) => setEmergencyContactPhone(e.target.value)}
            required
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
