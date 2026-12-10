import React from "react";
import { KeyRound } from "lucide-react";
import { Link } from "react-router";
import { AuthPageShell } from "@/components/layout/auth-page-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRoadRescueAuth } from "../use-roadrescue-auth";

export function ForgotPasswordPage() {
  const { oidc, signIn } = useRoadRescueAuth();
  const [emailHint, setEmailHint] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  async function handleResetFlow(event: React.FormEvent) {
    event.preventDefault();
    try {
      setError(null);
      if (oidc.isAuthenticated) {
        await oidc.signinRedirect({
          extraQueryParams: { kc_action: "UPDATE_PASSWORD" },
        });
        return;
      }
      await signIn(undefined, emailHint.trim() || undefined);
    } catch {
      setError("Unable to open Keycloak password recovery right now.");
    }
  }

  return (
    <AuthPageShell
      title="Forgot or reset password"
      description="Password resets are verified and completed securely inside Keycloak via email reset links."
    >
      <form onSubmit={handleResetFlow} className="space-y-5">
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Unable to start reset</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {!oidc.isAuthenticated ? (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="reset-email">Account email address (optional)</Label>
              <Input
                id="reset-email"
                type="email"
                placeholder="driver@roadrescue.local"
                value={emailHint}
                onChange={(e) => setEmailHint(e.target.value)}
              />
            </div>

            <div className="rounded-lg border bg-slate-50 p-4 text-xs text-slate-700">
              After clicking continue, select <strong>Forgot Password?</strong> on the Keycloak
              sign-in card to receive your password reset link. In local development, inspect
              delivered messages in Mailpit (<code>localhost:8025</code>).
            </div>
          </>
        ) : (
          <div className="rounded-lg border bg-slate-50 p-4 text-sm text-slate-700">
            You are currently signed in. Continue to Keycloak&apos;s verified password update screen
            to choose a new password.
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button type="submit">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            {oidc.isAuthenticated ? "Update Password in Keycloak" : "Continue to Password Reset"}
          </Button>
          <Link to="/login" className="text-primary text-sm font-medium hover:underline">
            Back to Sign In
          </Link>
        </div>
      </form>
    </AuthPageShell>
  );
}
