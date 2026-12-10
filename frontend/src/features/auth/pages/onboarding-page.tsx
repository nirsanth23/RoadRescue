import React from "react";
import { RefreshCw } from "lucide-react";
import { useNavigate } from "react-router";
import { AuthPageShell } from "@/components/layout/auth-page-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ApiError } from "@/lib/api-client";
import {
  useCustomerOnboarding,
  useFuelSupplierOnboarding,
  useMechanicOnboarding,
  useRetryOnboarding,
  useTowingOnboarding,
} from "../auth-api";
import { CustomerOnboardingForm } from "../components/customer-onboarding-form";
import { FuelSupplierOnboardingForm } from "../components/fuel-supplier-onboarding-form";
import { MechanicOnboardingForm } from "../components/mechanic-onboarding-form";
import { TowingOnboardingForm } from "../components/towing-onboarding-form";
import { clearAuthBrowserState, consumeRegistrationIntent } from "../oidc-config";
import { type AuthSession, type OnboardingRole, resolvePostAuthDestination } from "../types";
import { useRoadRescueAuth } from "../use-roadrescue-auth";

const ROLE_TABS: { role: OnboardingRole; label: string }[] = [
  { role: "CUSTOMER", label: "Customer / Driver" },
  { role: "MECHANIC", label: "Mechanic" },
  { role: "TOWING_PROVIDER", label: "Towing Provider" },
  { role: "FUEL_SUPPLIER", label: "Fuel Supplier" },
];

export function OnboardingPage() {
  const navigate = useNavigate();
  const { oidc, accessToken, session, isSessionLoading, refetchSession, refreshTokens, signIn } =
    useRoadRescueAuth();
  const [selectedRole, setSelectedRole] = React.useState<OnboardingRole>(
    () => consumeRegistrationIntent() ?? "CUSTOMER",
  );

  const customerMutation = useCustomerOnboarding(accessToken);
  const mechanicMutation = useMechanicOnboarding(accessToken);
  const towingMutation = useTowingOnboarding(accessToken);
  const fuelMutation = useFuelSupplierOnboarding(accessToken);
  const retryMutation = useRetryOnboarding(accessToken);

  React.useEffect(() => {
    if (oidc.isLoading || isSessionLoading) {
      return;
    }
    if (!oidc.isAuthenticated) {
      void signIn("/onboarding");
      return;
    }
    if (!session) {
      return;
    }
    if (!session.emailVerified) {
      void navigate("/verify-email", { replace: true });
      return;
    }
    if (session.onboardingStatus === "COMPLETED" && session.primaryRole) {
      clearAuthBrowserState();
      void navigate(resolvePostAuthDestination(session), { replace: true });
    }
  }, [oidc.isLoading, oidc.isAuthenticated, isSessionLoading, session, navigate, signIn]);

  async function finalizeOnboarding(completedSession: AuthSession) {
    clearAuthBrowserState();
    const destination = resolvePostAuthDestination(completedSession);
    try {
      await refreshTokens();
      void navigate(destination, { replace: true });
    } catch {
      // Fallback to a quick SSO redirect so the browser obtains a fresh JWT with the assigned role.
      await signIn(destination);
    }
  }

  function extractError(err: unknown): {
    message: string | null;
    fieldErrors?: Record<string, string>;
  } {
    if (!err) {
      return { message: null };
    }
    if (err instanceof ApiError) {
      return {
        message: err.detail ?? err.message,
        fieldErrors: err.fieldErrors,
      };
    }
    if (err instanceof Error) {
      return { message: err.message };
    }
    return { message: "Onboarding request failed." };
  }

  const activeError =
    selectedRole === "CUSTOMER"
      ? extractError(customerMutation.error)
      : selectedRole === "MECHANIC"
        ? extractError(mechanicMutation.error)
        : selectedRole === "TOWING_PROVIDER"
          ? extractError(towingMutation.error)
          : extractError(fuelMutation.error);

  if (oidc.isLoading || isSessionLoading || !session) {
    return (
      <AuthPageShell
        title="Complete Your Profile"
        description="Preparing your RoadRescue onboarding workspace..."
      >
        <div className="flex items-center gap-3 py-4 text-sm">
          <Spinner label="Loading onboarding state" />
          <span>Loading your verified Keycloak identity...</span>
        </div>
      </AuthPageShell>
    );
  }

  if (session.roleSyncPending) {
    const retryErr = extractError(retryMutation.error).message;
    return (
      <AuthPageShell
        title="Resume Account Setup"
        description="Your profile was saved in RoadRescue, and identity role synchronization needs one final confirmation."
      >
        <div className="space-y-5">
          <Alert variant="warning">
            <AlertTitle>Role synchronization pending ({session.primaryRole})</AlertTitle>
            <AlertDescription>
              Your profile data is safely preserved with no duplicate records. Click below to
              complete Keycloak role synchronization and continue.
            </AlertDescription>
          </Alert>

          {retryErr ? (
            <Alert variant="destructive">
              <AlertTitle>Retry failed</AlertTitle>
              <AlertDescription>{retryErr}</AlertDescription>
            </Alert>
          ) : null}

          <Button
            disabled={retryMutation.isPending}
            onClick={() =>
              retryMutation.mutate(undefined, {
                onSuccess: (completedSession) => void finalizeOnboarding(completedSession),
              })
            }
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {retryMutation.isPending ? "Synchronizing role..." : "Complete Account Setup"}
          </Button>
        </div>
      </AuthPageShell>
    );
  }

  return (
    <AuthPageShell
      title="Complete your RoadRescue profile"
      description={`Signed in cleanly as ${session.email}. Select your portal track and provide required profile details.`}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-6">
        <div
          className="flex flex-wrap gap-2 border-b pb-4"
          role="tablist"
          aria-label="Onboarding role selection"
        >
          {ROLE_TABS.map((tab) => {
            const active = selectedRole === tab.role;
            return (
              <button
                key={tab.role}
                id={`onboarding-tab-${tab.role}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls="onboarding-tabpanel"
                onClick={() => setSelectedRole(tab.role)}
                className={`focus-visible:ring-ring rounded-md px-3.5 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none ${
                  active
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "border-border bg-background text-foreground hover:bg-accent border"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div
          id="onboarding-tabpanel"
          role="tabpanel"
          aria-labelledby={`onboarding-tab-${selectedRole}`}
        >
          {selectedRole === "CUSTOMER" ? (
            <CustomerOnboardingForm
              initialFullName={session.fullName}
              isSubmitting={customerMutation.isPending}
              serverError={activeError.message}
              fieldErrors={activeError.fieldErrors}
              onSubmit={(payload) =>
                customerMutation.mutate(payload, {
                  onSuccess: (completedSession) => void finalizeOnboarding(completedSession),
                  onError: (err) => {
                    if (err instanceof ApiError && err.retryable) {
                      void refetchSession();
                    }
                  },
                })
              }
            />
          ) : null}

          {selectedRole === "MECHANIC" ? (
            <MechanicOnboardingForm
              initialFullName={session.fullName}
              isSubmitting={mechanicMutation.isPending}
              serverError={activeError.message}
              fieldErrors={activeError.fieldErrors}
              onSubmit={(payload) =>
                mechanicMutation.mutate(payload, {
                  onSuccess: (completedSession) => void finalizeOnboarding(completedSession),
                  onError: (err) => {
                    if (err instanceof ApiError && err.retryable) {
                      void refetchSession();
                    }
                  },
                })
              }
            />
          ) : null}

          {selectedRole === "TOWING_PROVIDER" ? (
            <TowingOnboardingForm
              initialFullName={session.fullName}
              isSubmitting={towingMutation.isPending}
              serverError={activeError.message}
              fieldErrors={activeError.fieldErrors}
              onSubmit={(payload) =>
                towingMutation.mutate(payload, {
                  onSuccess: (completedSession) => void finalizeOnboarding(completedSession),
                  onError: (err) => {
                    if (err instanceof ApiError && err.retryable) {
                      void refetchSession();
                    }
                  },
                })
              }
            />
          ) : null}

          {selectedRole === "FUEL_SUPPLIER" ? (
            <FuelSupplierOnboardingForm
              initialFullName={session.fullName}
              isSubmitting={fuelMutation.isPending}
              serverError={activeError.message}
              fieldErrors={activeError.fieldErrors}
              onSubmit={(payload) =>
                fuelMutation.mutate(payload, {
                  onSuccess: (completedSession) => void finalizeOnboarding(completedSession),
                  onError: (err) => {
                    if (err instanceof ApiError && err.retryable) {
                      void refetchSession();
                    }
                  },
                })
              }
            />
          ) : null}
        </div>
      </div>
    </AuthPageShell>
  );
}
