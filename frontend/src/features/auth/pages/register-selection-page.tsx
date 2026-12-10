import React from "react";
import { CarFront, Fuel, ShieldAlert, Truck, Wrench } from "lucide-react";
import { Link } from "react-router";
import { AuthPageShell } from "@/components/layout/auth-page-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { OnboardingRole, ProviderType } from "../types";
import { useRoadRescueAuth } from "../use-roadrescue-auth";

const PROVIDER_OPTIONS: {
  role: ProviderType;
  label: string;
  description: string;
  icon: typeof Wrench;
}[] = [
  {
    role: "MECHANIC",
    label: "Mechanic",
    description: "Independent roadside mechanics or registered repair garages.",
    icon: Wrench,
  },
  {
    role: "TOWING_PROVIDER",
    label: "Towing Provider",
    description: "Licensed flatbed, wheel-lift, and heavy recovery vehicle operators.",
    icon: Truck,
  },
  {
    role: "FUEL_SUPPLIER",
    label: "Fuel Supplier",
    description: "Individual emergency fuel couriers or fuel stations with transport permits.",
    icon: Fuel,
  },
];

export function RegisterSelectionPage() {
  const { startRegistration } = useRoadRescueAuth();
  const [accountTrack, setAccountTrack] = React.useState<"CUSTOMER" | "PROVIDER">("CUSTOMER");
  const [providerRole, setProviderRole] = React.useState<ProviderType>("MECHANIC");
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const selectedIntent: OnboardingRole = accountTrack === "CUSTOMER" ? "CUSTOMER" : providerRole;

  async function handleContinue() {
    try {
      setErrorMessage(null);
      await startRegistration(selectedIntent);
    } catch {
      setErrorMessage("Unable to open Keycloak registration. Please check Keycloak availability.");
    }
  }

  return (
    <AuthPageShell
      title="Create your RoadRescue account"
      description="Choose your account track first, create credentials in Keycloak, verify your email, then complete your profile."
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-6">
        {errorMessage ? (
          <Alert variant="destructive">
            <AlertTitle>Registration redirect failed</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          <button
            type="button"
            aria-pressed={accountTrack === "CUSTOMER"}
            onClick={() => setAccountTrack("CUSTOMER")}
            className={`focus-visible:ring-ring rounded-xl border p-5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none ${
              accountTrack === "CUSTOMER"
                ? "border-primary bg-primary/5 ring-primary ring-1"
                : "border-border hover:bg-accent/40"
            }`}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="bg-primary/10 text-primary flex h-9 w-9 items-center justify-center rounded-lg">
                <CarFront className="h-5 w-5" aria-hidden="true" />
              </span>
              <Badge variant="success">Instant portal access</Badge>
            </div>
            <h2 className="text-base font-semibold">Driver / Customer</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Request mechanics, towing recovery, or emergency fuel for your motorcycle,
              three-wheeler, car, or minivan.
            </p>
          </button>

          <button
            type="button"
            aria-pressed={accountTrack === "PROVIDER"}
            onClick={() => setAccountTrack("PROVIDER")}
            className={`focus-visible:ring-ring rounded-xl border p-5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none ${
              accountTrack === "PROVIDER"
                ? "border-primary bg-primary/5 ring-primary ring-1"
                : "border-border hover:bg-accent/40"
            }`}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="bg-primary/10 text-primary flex h-9 w-9 items-center justify-center rounded-lg">
                <Wrench className="h-5 w-5" aria-hidden="true" />
              </span>
              <Badge variant="warning">Admin approval required</Badge>
            </div>
            <h2 className="text-base font-semibold">Service Provider</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Register as an independent operator or registered business in mechanic, towing, or
              fuel supply services.
            </p>
          </button>
        </div>

        {accountTrack === "PROVIDER" ? (
          <fieldset className="space-y-3 rounded-xl border bg-slate-50/70 p-4">
            <legend className="text-foreground px-1 text-sm font-semibold">
              Select Service Provider Type
            </legend>
            <div className="grid gap-3 sm:grid-cols-3">
              {PROVIDER_OPTIONS.map(({ role, label, description, icon: Icon }) => {
                const selected = providerRole === role;
                return (
                  <button
                    key={role}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setProviderRole(role)}
                    className={`bg-card focus-visible:ring-ring rounded-lg border p-3.5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none ${
                      selected ? "border-primary ring-primary ring-1" : "border-border"
                    }`}
                  >
                    <Icon className="text-primary mb-2 h-4 w-4" aria-hidden="true" />
                    <p className="text-sm font-semibold">{label}</p>
                    <p className="text-muted-foreground mt-1 text-xs">{description}</p>
                  </button>
                );
              })}
            </div>
            <p className="text-muted-foreground text-xs">
              Note: Business registration numbers are only required for registered businesses, not
              independent mechanics or individual fuel suppliers. Operating licences are verified by
              an administrator before service dispatch is enabled.
            </p>
          </fieldset>
        ) : null}

        <Alert variant="info">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <AlertTitle>Role Security Policy</AlertTitle>
              <AlertDescription>
                Administrator accounts are provisioned out-of-band and cannot be requested via
                public registration.
              </AlertDescription>
            </div>
          </div>
        </Alert>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Button size="lg" onClick={() => void handleContinue()}>
            Continue to Create Credentials ({selectedIntent.replace("_", " ")})
          </Button>
          <p className="text-muted-foreground text-sm">
            Already registered?{" "}
            <Link to="/login" className="text-primary font-medium hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </AuthPageShell>
  );
}
