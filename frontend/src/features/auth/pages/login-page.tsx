import React from "react";
import { KeyRound } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { AuthPageShell } from "@/components/layout/auth-page-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { resolvePostAuthDestination } from "../types";
import { useRoadRescueAuth } from "../use-roadrescue-auth";

export function LoginPage() {
  const navigate = useNavigate();
  const { oidc, session, isSessionLoading, signIn } = useRoadRescueAuth();
  const [redirectError, setRedirectError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (oidc.isAuthenticated && session) {
      void navigate(resolvePostAuthDestination(session), { replace: true });
    }
  }, [oidc.isAuthenticated, session, navigate]);

  async function handleSignIn() {
    try {
      setRedirectError(null);
      await signIn();
    } catch {
      setRedirectError("Unable to reach the identity provider right now. Please try again.");
    }
  }

  return (
    <AuthPageShell
      title="Sign in to RoadRescue"
      description="Authenticate securely through Keycloak using OpenID Connect and PKCE (S256)."
    >
      {isSessionLoading ? (
        <div className="flex items-center gap-3 py-4 text-sm">
          <Spinner label="Checking existing session" />
          <span>Checking your session...</span>
        </div>
      ) : (
        <div className="space-y-5">
          {redirectError || oidc.error ? (
            <Alert variant="destructive">
              <AlertTitle>Authentication error</AlertTitle>
              <AlertDescription>{redirectError ?? oidc.error?.message}</AlertDescription>
            </Alert>
          ) : null}

          <div className="rounded-lg border bg-slate-50 p-4 text-sm text-slate-700">
            RoadRescue never collects passwords in the frontend or API backend. Selecting below
            opens Keycloak&apos;s verified sign-in page.
          </div>

          <Button className="w-full" size="lg" onClick={() => void handleSignIn()}>
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            Continue with Keycloak Sign In
          </Button>

          <div className="border-t pt-4 text-center text-sm">
            <p className="text-muted-foreground">
              Need an account?{" "}
              <Link to="/register" className="text-primary font-medium hover:underline">
                Register as Driver or Service Provider
              </Link>
            </p>
            <p className="text-muted-foreground mt-2">
              <Link to="/forgot-password" className="text-primary font-medium hover:underline">
                Forgot or reset your password?
              </Link>
            </p>
          </div>
        </div>
      )}
    </AuthPageShell>
  );
}
