import React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { AuthPageShell } from "@/components/layout/auth-page-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { AUTH_SESSION_QUERY_KEY, useConfirmRegistrationIntent } from "../auth-api";
import {
  canAttemptCallbackRecovery,
  clearCallbackRecoveryState,
  clearRegistrationIntentToken,
  consumeReturnToPath,
  isRecoverableCallbackStateError,
  peekRegistrationIntentToken,
  recordCallbackRecoveryAttempt,
} from "../oidc-config";
import { resolvePostAuthDestination } from "../types";
import { useRoadRescueAuth } from "../use-roadrescue-auth";

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { oidc, accessToken, session, isSessionLoading, sessionError, signIn } =
    useRoadRescueAuth();
  const confirmIntentMutation = useConfirmRegistrationIntent(accessToken);
  const recoveryTriggeredRef = React.useRef(false);
  const intentConfirmStartedRef = React.useRef(false);
  const [isRecovering, setIsRecovering] = React.useState(false);
  const [recoveryFailed, setRecoveryFailed] = React.useState(false);

  const shouldShowMissingStateRecovery =
    !recoveryFailed &&
    !oidc.isAuthenticated &&
    isRecoverableCallbackStateError(oidc.error) &&
    (isRecovering || canAttemptCallbackRecovery());

  React.useEffect(() => {
    if (
      recoveryTriggeredRef.current ||
      oidc.isLoading ||
      oidc.isAuthenticated ||
      !isRecoverableCallbackStateError(oidc.error) ||
      !canAttemptCallbackRecovery()
    ) {
      return;
    }

    recoveryTriggeredRef.current = true;
    setIsRecovering(true);
    recordCallbackRecoveryAttempt();
    window.history.replaceState({}, document.title, window.location.pathname);

    void (async () => {
      try {
        await oidc.clearStaleState();
        await signIn();
      } catch {
        setRecoveryFailed(true);
        setIsRecovering(false);
      }
    })();
  }, [oidc, signIn]);

  React.useEffect(() => {
    if (oidc.isLoading || isSessionLoading || !oidc.isAuthenticated || !session) {
      return;
    }

    clearCallbackRecoveryState();

    if (!session.emailVerified) {
      void navigate("/verify-email", { replace: true });
      return;
    }

    const pendingIntentToken = !session.primaryRole ? peekRegistrationIntentToken() : null;
    if (!session.primaryRole && pendingIntentToken && accessToken) {
      if (intentConfirmStartedRef.current) {
        return;
      }
      intentConfirmStartedRef.current = true;

      void (async () => {
        try {
          const confirmedSession = await confirmIntentMutation.mutateAsync(pendingIntentToken);
          clearRegistrationIntentToken();
          queryClient.setQueryData([...AUTH_SESSION_QUERY_KEY, accessToken], confirmedSession);
          void navigate(resolvePostAuthDestination(confirmedSession), { replace: true });
        } catch {
          clearRegistrationIntentToken();
          await queryClient.invalidateQueries({ queryKey: AUTH_SESSION_QUERY_KEY });
          void navigate("/onboarding", { replace: true });
        }
      })();
      return;
    }

    if (session.primaryRole) {
      clearRegistrationIntentToken();
    }

    const destination = resolvePostAuthDestination(session);
    const returnTo = consumeReturnToPath();
    if (destination !== "/verify-email" && destination !== "/onboarding" && returnTo) {
      void navigate(returnTo, { replace: true });
      return;
    }
    void navigate(destination, { replace: true });
  }, [
    oidc.isLoading,
    oidc.isAuthenticated,
    isSessionLoading,
    session,
    accessToken,
    confirmIntentMutation,
    queryClient,
    navigate,
  ]);

  async function handleManualRetry() {
    clearCallbackRecoveryState();
    window.history.replaceState({}, document.title, window.location.pathname);
    try {
      await oidc.clearStaleState();
    } catch {
      // Proceed with fresh redirect even if clearing stale storage fails.
    }
    await signIn();
  }

  const showError = Boolean(!shouldShowMissingStateRecovery && (oidc.error || sessionError));

  return (
    <AuthPageShell
      title="Completing Sign In"
      description="Exchanging PKCE authorization code and synchronizing your RoadRescue session."
    >
      {showError ? (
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
          <Button onClick={() => void handleManualRetry()}>Try Signing In Again</Button>
        </div>
      ) : (
        <div className="flex items-center gap-3 py-4 text-sm">
          <Spinner
            label={
              shouldShowMissingStateRecovery
                ? "Refreshing authentication session"
                : "Validating authentication callback"
            }
          />
          <span>
            {shouldShowMissingStateRecovery
              ? "Restoring your RoadRescue authentication session..."
              : "Validating token claims and loading your account profile..."}
          </span>
        </div>
      )}
    </AuthPageShell>
  );
}
