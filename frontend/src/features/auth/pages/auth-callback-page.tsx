import React from "react";
import { useNavigate } from "react-router";
import { AuthPageShell } from "@/components/layout/auth-page-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { consumeReturnToPath } from "../oidc-config";
import { resolvePostAuthDestination } from "../types";
import { useRoadRescueAuth } from "../use-roadrescue-auth";

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const { oidc, session, isSessionLoading, sessionError, signIn } = useRoadRescueAuth();

  React.useEffect(() => {
    if (oidc.isLoading || isSessionLoading || !oidc.isAuthenticated || !session) {
      return;
    }

    const destination = resolvePostAuthDestination(session);
    const returnTo = consumeReturnToPath();
    if (destination !== "/verify-email" && destination !== "/onboarding" && returnTo) {
      void navigate(returnTo, { replace: true });
      return;
    }
    void navigate(destination, { replace: true });
  }, [oidc.isLoading, oidc.isAuthenticated, isSessionLoading, session, navigate]);

  return (
    <AuthPageShell
      title="Completing Sign In"
      description="Exchanging PKCE authorization code and synchronizing your RoadRescue session."
    >
      {oidc.error || sessionError ? (
        <div className="space-y-4">
          <Alert variant="destructive">
            <AlertTitle>Sign-in callback failed</AlertTitle>
            <AlertDescription>
              {oidc.error?.message ??
                (sessionError instanceof Error
                  ? sessionError.message
                  : "Unable to verify your RoadRescue session.")}
            </AlertDescription>
          </Alert>
          <Button onClick={() => void signIn()}>Try Signing In Again</Button>
        </div>
      ) : (
        <div className="flex items-center gap-3 py-4 text-sm">
          <Spinner label="Validating authentication callback" />
          <span>Validating token claims and loading your account profile...</span>
        </div>
      )}
    </AuthPageShell>
  );
}
