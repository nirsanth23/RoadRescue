import React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CarFront, Fuel, RefreshCw, ShieldAlert, Truck, Wrench } from "lucide-react";
import { useNavigate } from "react-router";
import { AuthPageShell } from "@/components/layout/auth-page-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ApiError } from "@/lib/api-client";
import {
  AUTH_SESSION_QUERY_KEY,
  useConfirmRegistrationIntent,
  useCustomerOnboarding,
  useFuelSupplierOnboarding,
  useMechanicOnboarding,
  useRecoverRegistrationIntent,
  useRetryOnboarding,
  useTowingOnboarding,
} from "../auth-api";
import { CustomerOnboardingForm } from "../components/customer-onboarding-form";
import { FuelSupplierOnboardingForm } from "../components/fuel-supplier-onboarding-form";
import { MechanicOnboardingForm } from "../components/mechanic-onboarding-form";
import { TowingOnboardingForm } from "../components/towing-onboarding-form";
import {
  clearAuthBrowserState,
  clearRegistrationIntentToken,
  peekRegistrationIntentToken,
} from "../oidc-config";
import { type AuthSession, type OnboardingRole, resolvePostAuthDestination } from "../types";
import { useRoadRescueAuth } from "../use-roadrescue-auth";

const PORTAL_META: Record<
  OnboardingRole,
  {
    title: string;
    badge: string;
    description: string;
    icon: typeof CarFront;
  }
> = {
  CUSTOMER: {
    title: "Customer / Driver Setup",
    badge: "Customer Portal",
    description:
      "Complete your mandatory contact and emergency details to enter the Customer Portal.",
    icon: CarFront,
  },
  MECHANIC: {
    title: "Mechanic Application",
    badge: "Mechanic Portal",
    description:
      "Provide your workshop or mobile service credentials for administrator verification before accepting jobs.",
    icon: Wrench,
  },
  TOWING_PROVIDER: {
    title: "Towing Provider Application",
    badge: "Towing Provider Portal",
    description:
      "Provide your recovery vehicle and commercial carrier licence details for administrator verification.",
    icon: Truck,
  },
  FUEL_SUPPLIER: {
    title: "Fuel Supplier Application",
    badge: "Fuel Supplier Portal",
    description:
      "Provide your fuel transport permit, licence, and delivery grade details for administrator verification.",
    icon: Fuel,
  },
};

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

export function OnboardingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const {
    oidc,
    accessToken,
    session,
    isSessionLoading,
    refetchSession,
    refreshTokens,
    signIn,
    signOut,
  } = useRoadRescueAuth();

  const confirmIntentMutation = useConfirmRegistrationIntent(accessToken);
  const recoverIntentMutation = useRecoverRegistrationIntent(accessToken);
  const customerMutation = useCustomerOnboarding(accessToken);
  const mechanicMutation = useMechanicOnboarding(accessToken);
  const towingMutation = useTowingOnboarding(accessToken);
  const fuelMutation = useFuelSupplierOnboarding(accessToken);
  const retryMutation = useRetryOnboarding(accessToken);

  const confirmTriggeredRef = React.useRef(false);
  const [recoveryChoice, setRecoveryChoice] = React.useState<OnboardingRole | null>(null);
  const [recoveryNotice, setRecoveryNotice] = React.useState<string | null>(null);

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
      return;
    }

    if (!session.primaryRole && accessToken && !confirmTriggeredRef.current) {
      const pendingToken = peekRegistrationIntentToken();
      if (!pendingToken) {
        return;
      }

      confirmTriggeredRef.current = true;

      void (async () => {
        try {
          const boundSession = await confirmIntentMutation.mutateAsync(pendingToken);
          clearRegistrationIntentToken();
          queryClient.setQueryData([...AUTH_SESSION_QUERY_KEY, accessToken], boundSession);
        } catch (err) {
          clearRegistrationIntentToken();
          const detail = extractError(err).message;
          setRecoveryNotice(
            detail ??
              "Your original registration track could not be verified automatically. Confirm your intended portal below to continue.",
          );
          await refetchSession();
        }
      })();
    }
  }, [
    oidc.isLoading,
    oidc.isAuthenticated,
    isSessionLoading,
    session,
    accessToken,
    confirmIntentMutation,
    queryClient,
    refetchSession,
    navigate,
    signIn,
  ]);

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

  function handleRecoverySubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!recoveryChoice) {
      return;
    }
    recoverIntentMutation.mutate(recoveryChoice, {
      onSuccess: (boundSession) => {
        clearRegistrationIntentToken();
        if (accessToken) {
          queryClient.setQueryData([...AUTH_SESSION_QUERY_KEY, accessToken], boundSession);
        }
        void refetchSession();
      },
    });
  }

  if (oidc.isLoading || isSessionLoading || confirmIntentMutation.isPending || !session) {
    return (
      <AuthPageShell
        title="Complete Your Profile"
        description="Preparing your RoadRescue onboarding workspace..."
      >
        <div className="flex items-center gap-3 py-4 text-sm">
          <Spinner label="Loading onboarding state" />
          <span>
            {confirmIntentMutation.isPending
              ? "Verifying your selected registration portal..."
              : "Loading your verified Keycloak identity..."}
          </span>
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

  if (!session.primaryRole) {
    const recoverErr = extractError(recoverIntentMutation.error).message;
    return (
      <AuthPageShell
        title="Confirm Your Registration Portal"
        description="Your original registration selection was unavailable or expired (for example, after clearing browser storage or verifying in another browser)."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleRecoverySubmit} className="space-y-5" noValidate>
          {recoveryNotice || recoverErr ? (
            <Alert variant={recoverErr ? "destructive" : "warning"}>
              <AlertTitle>
                {recoverErr
                  ? "Unable to lock portal selection"
                  : "Registration portal confirmation required"}
              </AlertTitle>
              <AlertDescription>{recoverErr ?? recoveryNotice}</AlertDescription>
            </Alert>
          ) : (
            <Alert variant="info">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <AlertTitle>One-Time Portal Binding</AlertTitle>
                  <AlertDescription>
                    Choose the exact account type you intended to register for. Once confirmed, it
                    is permanently locked to your account.
                  </AlertDescription>
                </div>
              </div>
            </Alert>
          )}

          <fieldset className="space-y-2.5">
            <legend className="text-foreground text-sm font-medium">
              Select the registration portal you started with{" "}
              <span className="text-destructive">*</span>
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {(Object.keys(PORTAL_META) as OnboardingRole[]).map((role) => {
                const meta = PORTAL_META[role];
                const Icon = meta.icon;
                const selected = recoveryChoice === role;
                return (
                  <button
                    key={role}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setRecoveryChoice(role)}
                    className={`focus-visible:ring-ring rounded-lg border p-3.5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none ${
                      selected
                        ? "border-primary bg-primary/5 ring-primary ring-1"
                        : "border-border hover:bg-accent/50"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon className="text-primary h-4 w-4" aria-hidden="true" />
                      <span className="text-sm font-semibold">{meta.badge}</span>
                    </div>
                    <p className="text-muted-foreground mt-1 text-xs">{meta.description}</p>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <Button type="submit" disabled={!recoveryChoice || recoverIntentMutation.isPending}>
              {recoverIntentMutation.isPending
                ? "Locking portal track..."
                : "Confirm Portal & Continue"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => void signOut()}>
              Sign out and restart
            </Button>
          </div>
        </form>
      </AuthPageShell>
    );
  }

  if (session.primaryRole === "ADMIN") {
    return null;
  }

  const boundRole = session.primaryRole;
  const meta = PORTAL_META[boundRole];
  const Icon = meta.icon;

  const activeError =
    boundRole === "CUSTOMER"
      ? extractError(customerMutation.error)
      : boundRole === "MECHANIC"
        ? extractError(mechanicMutation.error)
        : boundRole === "TOWING_PROVIDER"
          ? extractError(towingMutation.error)
          : extractError(fuelMutation.error);

  return (
    <AuthPageShell
      title={meta.title}
      description={`Signed in as ${session.email}. ${meta.description}`}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-4">
          <div className="flex items-center gap-2.5">
            <span className="bg-primary/10 text-primary flex h-8 w-8 items-center justify-center rounded-lg">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold">{meta.badge}</p>
              <p className="text-muted-foreground text-xs">
                Locked registration track for {session.email}
              </p>
            </div>
          </div>
          <Badge variant="secondary" data-testid="locked-onboarding-role">
            {boundRole.replace("_", " ")}
          </Badge>
        </div>

        {boundRole === "CUSTOMER" ? (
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

        {boundRole === "MECHANIC" ? (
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

        {boundRole === "TOWING_PROVIDER" ? (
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

        {boundRole === "FUEL_SUPPLIER" ? (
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
    </AuthPageShell>
  );
}
