import { CheckCircle2, ShieldCheck } from "lucide-react";
import { PortalShell, type PortalNavItem } from "@/components/layout/portal-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { usePortalOverview } from "@/features/auth/auth-api";
import type { UserRole } from "@/features/auth/types";
import { useRoadRescueAuth } from "@/features/auth/use-roadrescue-auth";
import { ApiError } from "@/lib/api-client";

interface PortalConfig {
  role: UserRole;
  title: string;
  roleLabel: string;
  phaseNote: string;
  navItems: PortalNavItem[];
}

const PORTAL_CONFIGS: Record<UserRole, PortalConfig> = {
  ADMIN: {
    role: "ADMIN",
    title: "Admin Portal",
    roleLabel: "Platform Administrator",
    phaseNote: "Provider approval queues and reference pricing open in Phase 3.",
    navItems: [
      { label: "Overview", to: "/admin", active: true },
      { label: "Provider Verification", to: "/admin", badge: "Phase 3" },
      { label: "Reference Pricing", to: "/admin", badge: "Phase 3" },
    ],
  },
  CUSTOMER: {
    role: "CUSTOMER",
    title: "Customer Portal",
    roleLabel: "Vehicle Owner",
    phaseNote: "Service requests open in Phase 4 and the AI Assistant opens in Phase 5.",
    navItems: [
      { label: "Overview", to: "/customer", active: true },
      { label: "Request Assistance", to: "/customer", badge: "Phase 4" },
      { label: "AI Troubleshooter", to: "/customer", badge: "Phase 5" },
    ],
  },
  MECHANIC: {
    role: "MECHANIC",
    title: "Mechanic Portal",
    roleLabel: "Verified Mechanic",
    phaseNote: "Job dispatch and itemised repair quotations unlock in Phase 6.",
    navItems: [
      { label: "Overview", to: "/mechanic", active: true },
      { label: "Approval Status", to: "/provider/approval-status" },
      { label: "Repair Queue", to: "/mechanic", badge: "Phase 6" },
    ],
  },
  TOWING_PROVIDER: {
    role: "TOWING_PROVIDER",
    title: "Towing Provider Portal",
    roleLabel: "Verified Towing Operator",
    phaseNote: "Recovery dispatch and distance-based towing workflows unlock in Phase 7.",
    navItems: [
      { label: "Overview", to: "/towing", active: true },
      { label: "Approval Status", to: "/provider/approval-status" },
      { label: "Recovery Dispatch", to: "/towing", badge: "Phase 7" },
    ],
  },
  FUEL_SUPPLIER: {
    role: "FUEL_SUPPLIER",
    title: "Fuel Supplier Portal",
    roleLabel: "Verified Fuel Supplier",
    phaseNote: "Emergency fuel orders and stock management unlock in Phase 8.",
    navItems: [
      { label: "Overview", to: "/fuel", active: true },
      { label: "Approval Status", to: "/provider/approval-status" },
      { label: "Fuel Delivery Orders", to: "/fuel", badge: "Phase 8" },
    ],
  },
};

function PortalPlaceholderDashboard({ role }: { role: UserRole }) {
  const config = PORTAL_CONFIGS[role];
  const { accessToken, session } = useRoadRescueAuth();
  const overviewQuery = usePortalOverview(role, accessToken, Boolean(session));

  const apiError =
    overviewQuery.error instanceof ApiError
      ? (overviewQuery.error.detail ?? overviewQuery.error.message)
      : overviewQuery.error instanceof Error
        ? overviewQuery.error.message
        : null;

  return (
    <PortalShell portalTitle={config.title} roleLabel={config.roleLabel} navItems={config.navItems}>
      {overviewQuery.isLoading ? (
        <div className="flex items-center gap-3 py-6 text-sm">
          <Spinner label="Loading portal overview" />
          <span>Authorizing portal workspace with backend API...</span>
        </div>
      ) : apiError ? (
        <Alert variant="destructive">
          <AlertTitle>Portal authorization check failed</AlertTitle>
          <AlertDescription>{apiError}</AlertDescription>
        </Alert>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant="success">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Backend RBAC Verified ({overviewQuery.data?.role})
                </Badge>
                <span className="text-muted-foreground text-xs">Phase 2 Foundation Shell</span>
              </div>
              <CardTitle className="pt-2 text-xl">
                Welcome, {overviewQuery.data?.displayName}
              </CardTitle>
              <CardDescription>{overviewQuery.data?.summary}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground text-sm">{config.phaseNote}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {overviewQuery.data?.upcomingModules.map((moduleTitle) => (
                  <div
                    key={moduleTitle}
                    className="flex items-center gap-2.5 rounded-lg border bg-slate-50 p-3 text-sm"
                  >
                    <CheckCircle2 className="text-primary h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{moduleTitle}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </PortalShell>
  );
}

export function AdminPortalPage() {
  return <PortalPlaceholderDashboard role="ADMIN" />;
}

export function CustomerPortalPage() {
  return <PortalPlaceholderDashboard role="CUSTOMER" />;
}

export function MechanicPortalPage() {
  return <PortalPlaceholderDashboard role="MECHANIC" />;
}

export function TowingPortalPage() {
  return <PortalPlaceholderDashboard role="TOWING_PROVIDER" />;
}

export function FuelPortalPage() {
  return <PortalPlaceholderDashboard role="FUEL_SUPPLIER" />;
}
