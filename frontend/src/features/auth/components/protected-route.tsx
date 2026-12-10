import { Navigate, Outlet, useLocation } from "react-router";
import { AuthPageShell } from "@/components/layout/auth-page-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { UserRole } from "../types";
import { useRoadRescueAuth } from "../use-roadrescue-auth";

export function ProtectedRoute() {
  const location = useLocation();
  const { oidc, session, isSessionLoading, sessionError, signIn } = useRoadRescueAuth();

  if (oidc.isLoading || isSessionLoading) {
    return (
      <AuthPageShell title="Loading Workspace" description="Verifying your authenticated session.">
        <div className="flex items-center gap-3 py-4 text-sm">
          <Spinner label="Loading session" />
          <span>Validating access token...</span>
        </div>
      </AuthPageShell>
    );
  }

  if (!oidc.isAuthenticated) {
    void signIn(location.pathname);
    return (
      <AuthPageShell
        title="Authentication Required"
        description="Redirecting to Keycloak sign-in..."
      >
        <Button onClick={() => void signIn(location.pathname)}>Continue to Sign In</Button>
      </AuthPageShell>
    );
  }

  if (sessionError) {
    return (
      <AuthPageShell title="Session Verification Failed" description="Unable to load your profile.">
        <Alert variant="destructive">
          <AlertTitle>Backend session check failed</AlertTitle>
          <AlertDescription>
            {sessionError instanceof Error
              ? sessionError.message
              : "Please sign in again to refresh your token."}
          </AlertDescription>
        </Alert>
      </AuthPageShell>
    );
  }

  if (!session) {
    return null;
  }

  if (!session.emailVerified && location.pathname !== "/verify-email") {
    return <Navigate to="/verify-email" replace />;
  }

  if (
    (session.onboardingRequired || session.roleSyncPending || !session.primaryRole) &&
    location.pathname !== "/onboarding"
  ) {
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
}

export function RoleRoute({
  allowedRole,
  requireApprovedProvider = false,
}: {
  allowedRole: UserRole;
  requireApprovedProvider?: boolean;
}) {
  const { session } = useRoadRescueAuth();

  if (!session || !session.primaryRole) {
    return <Navigate to="/onboarding" replace />;
  }

  if (session.primaryRole !== allowedRole) {
    return <Navigate to="/unauthorized" replace />;
  }

  if (requireApprovedProvider && !session.canAccessServiceOperations) {
    return <Navigate to="/provider/approval-status" replace />;
  }

  return <Outlet />;
}
