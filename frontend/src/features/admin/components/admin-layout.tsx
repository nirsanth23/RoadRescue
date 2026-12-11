import React from "react";
import { PortalShell, type PortalNavItem } from "@/components/layout/portal-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useAdminDashboardStats } from "../admin-api";

export function AdminLayout({
  title,
  description,
  actions,
  children,
}: React.PropsWithChildren<{
  title: string;
  description: string;
  actions?: React.ReactNode;
}>) {
  const statsQuery = useAdminDashboardStats();
  const pendingCount = statsQuery.data?.providers.pendingApproval ?? 0;

  const navItems: PortalNavItem[] = [
    { label: "Overview", to: "/admin" },
    {
      label: "Service Providers",
      to: "/admin/providers",
      badge: pendingCount > 0 ? String(pendingCount) : undefined,
    },
    { label: "Customers", to: "/admin/customers" },
    { label: "Vehicles Catalogue", to: "/admin/vehicles" },
    { label: "Pricing & Commissions", to: "/admin/pricing" },
    { label: "Spare Parts Reference", to: "/admin/spare-parts" },
    { label: "Repair Knowledge Base", to: "/admin/knowledge-base" },
    { label: "Operations", to: "/admin/operations", badge: "Later" },
    { label: "Complaints & Ratings", to: "/admin/complaints-ratings", badge: "Later" },
    { label: "Audit Logs", to: "/admin/audit-logs" },
  ];

  return (
    <PortalShell
      portalTitle="RoadRescue Administration"
      roleLabel="ADMIN"
      navItems={navItems}
      maxWidthClass="max-w-7xl"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4">
        <div className="space-y-1">
          <h2 className="text-foreground text-xl font-bold tracking-tight sm:text-2xl">{title}</h2>
          <p className="text-muted-foreground text-sm">{description}</p>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>

      {statsQuery.data && statsQuery.data.keycloakSyncAttentionCount > 0 ? (
        <Alert variant="warning">
          <AlertTitle>Keycloak synchronization attention required</AlertTitle>
          <AlertDescription>
            {statsQuery.data.keycloakSyncAttentionCount} account(s) have pending Keycloak sync
            status. Review the Service Providers or Customers directory to retry synchronization.
          </AlertDescription>
        </Alert>
      ) : null}

      {children}
    </PortalShell>
  );
}
