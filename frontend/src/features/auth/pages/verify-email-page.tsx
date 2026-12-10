import React from "react";
import { MailCheck, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router";
import { AuthPageShell } from "@/components/layout/auth-page-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api-client";
import { useResendVerificationEmail } from "../auth-api";
import { resolvePostAuthDestination } from "../types";
import { useRoadRescueAuth } from "../use-roadrescue-auth";

export function VerifyEmailPage() {
  const navigate = useNavigate();
  const { oidc, accessToken, session, refreshTokens, signIn } = useRoadRescueAuth();
  const resendMutation = useResendVerificationEmail(accessToken);
  const [refreshError, setRefreshError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (session?.emailVerified) {
      void navigate(resolvePostAuthDestination(session), { replace: true });
    }
  }, [session, navigate]);

  async function handleRefreshStatus() {
    try {
      setRefreshError(null);
      await refreshTokens();
    } catch {
      setRefreshError("Could not refresh token automatically. Please sign in again.");
    }
  }

  const resendErrorText =
    resendMutation.error instanceof ApiError
      ? (resendMutation.error.detail ?? resendMutation.error.message)
      : resendMutation.error instanceof Error
        ? resendMutation.error.message
        : null;

  return (
    <AuthPageShell
      title="Verify your email address"
      description="Email ownership is required before completing RoadRescue onboarding or accessing protected portals."
    >
      <div className="space-y-5">
        {!oidc.isAuthenticated ? (
          <>
            <Alert variant="info">
              <AlertTitle>Check your inbox</AlertTitle>
              <AlertDescription>
                Open the verification email from RoadRescue (or check Mailpit at localhost:8025 in
                local development), then sign in.
              </AlertDescription>
            </Alert>
            <Button onClick={() => void signIn()}>Sign in after Verification</Button>
          </>
        ) : (
          <>
            <div className="flex items-start gap-3 rounded-lg border bg-amber-50/70 p-4 text-sm text-amber-950">
              <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
              <div>
                <p className="font-medium">
                  Verification pending for {session?.email ?? "your email"}
                </p>
                <p className="mt-1 text-xs opacity-90">
                  Click the link in your verification email, then click &ldquo;Refresh Verification
                  Status&rdquo; below.
                </p>
              </div>
            </div>

            {resendMutation.isSuccess ? (
              <Alert variant="success">
                <AlertTitle>Verification email dispatched</AlertTitle>
                <AlertDescription>
                  A fresh verification email has been queued by Keycloak.
                </AlertDescription>
              </Alert>
            ) : null}

            {resendErrorText || refreshError ? (
              <Alert variant="destructive">
                <AlertTitle>Action unsuccessful</AlertTitle>
                <AlertDescription>{resendErrorText ?? refreshError}</AlertDescription>
              </Alert>
            ) : null}

            <div className="flex flex-wrap gap-3">
              <Button onClick={() => void handleRefreshStatus()}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Refresh Verification Status
              </Button>
              <Button
                variant="outline"
                disabled={resendMutation.isPending}
                onClick={() => resendMutation.mutate()}
              >
                {resendMutation.isPending ? "Sending..." : "Resend Verification Email"}
              </Button>
            </div>
          </>
        )}
      </div>
    </AuthPageShell>
  );
}
