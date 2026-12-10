import { CheckCircle2, Clock, RefreshCw, ShieldAlert } from "lucide-react";
import { Link } from "react-router";
import { AuthPageShell } from "@/components/layout/auth-page-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useProviderStatus } from "../auth-api";
import { PORTAL_PATHS } from "../types";
import { useRoadRescueAuth } from "../use-roadrescue-auth";

const STATUS_BADGES = {
  PENDING_APPROVAL: { variant: "warning", label: "Pending Admin Approval" },
  APPROVED: { variant: "success", label: "Approved" },
  REJECTED: { variant: "destructive", label: "Application Rejected" },
  SUSPENDED: { variant: "destructive", label: "Account Suspended" },
} as const;

export function ProviderApprovalStatusPage() {
  const { accessToken, session, refetchSession, signOut } = useRoadRescueAuth();
  const statusQuery = useProviderStatus(accessToken, Boolean(session?.emailVerified));

  async function handleRefresh() {
    await Promise.all([statusQuery.refetch(), refetchSession()]);
  }

  if (statusQuery.isLoading) {
    return (
      <AuthPageShell
        title="Provider Approval Status"
        description="Retrieving verification and compliance status from the RoadRescue backend."
      >
        <div className="flex items-center gap-3 py-4 text-sm">
          <Spinner label="Loading provider approval status" />
          <span>Checking verification status...</span>
        </div>
      </AuthPageShell>
    );
  }

  const provider = statusQuery.data;
  if (!provider || !session?.primaryRole) {
    return (
      <AuthPageShell
        title="Provider Status Unavailable"
        description="No service provider application was found for your account."
      >
        <Link to="/onboarding" className="text-primary text-sm font-medium hover:underline">
          Complete Provider Onboarding
        </Link>
      </AuthPageShell>
    );
  }

  const statusMeta = STATUS_BADGES[provider.approvalStatus];
  const portalUrl = PORTAL_PATHS[session.primaryRole];

  return (
    <AuthPageShell
      title="Service Provider Verification Status"
      description="Service dispatch and quotation features remain disabled on the backend until administrator verification is complete."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-slate-50 p-4">
          <div>
            <p className="text-base font-semibold">{provider.displayName}</p>
            <p className="text-muted-foreground text-xs">
              {provider.providerType.replace("_", " ")} &bull;{" "}
              {provider.operatingMode ? `${provider.operatingMode} \u2022 ` : ""}
              {provider.serviceCity}, {provider.serviceDistrict} ({provider.serviceRadiusKm} km)
            </p>
          </div>
          <Badge variant={statusMeta.variant} data-testid="provider-approval-badge">
            {statusMeta.label}
          </Badge>
        </div>

        {provider.approvalStatus === "PENDING_APPROVAL" ? (
          <Alert variant="warning">
            <div className="flex items-start gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <AlertTitle>Application Under Review</AlertTitle>
                <AlertDescription>
                  An administrator will verify your identity documents and required operating
                  licences (in Phase 3 Admin Portal) before enabling dispatch requests.
                </AlertDescription>
              </div>
            </div>
          </Alert>
        ) : null}

        {provider.approvalStatus === "REJECTED" || provider.approvalStatus === "SUSPENDED" ? (
          <Alert variant="destructive">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <AlertTitle>
                  {provider.approvalStatus === "REJECTED"
                    ? "Application Rejected"
                    : "Provider Account Suspended"}
                </AlertTitle>
                <AlertDescription>
                  {provider.rejectionReason ??
                    "Service operations are disabled by platform administration."}
                </AlertDescription>
              </div>
            </div>
          </Alert>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border p-4">
            <p className="text-xs font-medium text-slate-500">Identity Verification</p>
            <div className="mt-1.5 flex items-center gap-2 text-sm font-semibold">
              <CheckCircle2
                className={`h-4 w-4 ${provider.identityVerified ? "text-emerald-600" : "text-slate-400"}`}
                aria-hidden="true"
              />
              <span>{provider.identityVerified ? "Verified" : "Pending Admin Review"}</span>
            </div>
          </div>

          <div className="rounded-lg border p-4">
            <p className="text-xs font-medium text-slate-500">Licence / Permit Verification</p>
            <div className="mt-1.5 flex items-center gap-2 text-sm font-semibold">
              <CheckCircle2
                className={`h-4 w-4 ${provider.licenceVerified ? "text-emerald-600" : "text-slate-400"}`}
                aria-hidden="true"
              />
              <span>{provider.licenceVerified ? "Verified" : "Pending Admin Review"}</span>
            </div>
          </div>
        </div>

        <div>
          <p className="text-muted-foreground mb-2 text-xs font-medium">
            Registered Vehicle Categories
          </p>
          <div className="flex flex-wrap gap-2">
            {provider.supportedVehicleCategories.map((category) => (
              <Badge key={category} variant="secondary">
                {category.replace("_", " ")}
              </Badge>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <div className="flex flex-wrap gap-3">
            {provider.canAccessServiceOperations ? (
              <Link
                to={portalUrl}
                className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex h-9 items-center justify-center rounded-md px-4 text-sm font-medium"
              >
                Open Provider Portal
              </Link>
            ) : null}
            <Button variant="outline" onClick={() => void handleRefresh()}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh Status
            </Button>
          </div>
          <Button variant="ghost" onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      </div>
    </AuthPageShell>
  );
}
