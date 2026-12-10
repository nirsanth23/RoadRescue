import { ShieldX } from "lucide-react";
import { Link } from "react-router";
import { AuthPageShell } from "@/components/layout/auth-page-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { resolvePostAuthDestination } from "../types";
import { useRoadRescueAuth } from "../use-roadrescue-auth";

export function UnauthorizedPage() {
  const { oidc, session, signOut } = useRoadRescueAuth();
  const homeDestination = session ? resolvePostAuthDestination(session) : "/";

  return (
    <AuthPageShell
      title="Access Restricted (403)"
      description="Your RoadRescue role does not permit access to this portal or administrative route."
    >
      <div className="space-y-5">
        <Alert variant="destructive">
          <div className="flex items-start gap-2.5">
            <ShieldX className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <AlertTitle>Unauthorized Portal Request</AlertTitle>
              <AlertDescription>
                {session?.primaryRole
                  ? `You are signed in with the ${session.primaryRole} role.`
                  : "No matching authorization was found for this destination."}
              </AlertDescription>
            </div>
          </div>
        </Alert>

        <div className="flex flex-wrap gap-3">
          <Link
            to={homeDestination}
            className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex h-9 items-center justify-center rounded-md px-4 text-sm font-medium"
          >
            Return to Your Workspace
          </Link>
          {oidc.isAuthenticated ? (
            <Button variant="outline" onClick={() => void signOut()}>
              Sign out
            </Button>
          ) : null}
        </div>
      </div>
    </AuthPageShell>
  );
}
