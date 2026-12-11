import { Link } from "react-router";
import {
  Activity,
  BookOpen,
  CarFront,
  ClipboardCheck,
  DollarSign,
  ShieldAlert,
  Users,
  Wrench,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { StatCard } from "@/components/ui/stat-card";
import { useAdminDashboardStats } from "../admin-api";
import { AdminLayout } from "../components/admin-layout";
import { formatDateTime, formatErrorMessage } from "../admin-utils";

export function AdminDashboardPage() {
  const { data, isLoading, error } = useAdminDashboardStats();

  return (
    <AdminLayout
      title="Platform Governance Overview"
      description="Real PostgreSQL-backed user counts, provider verification queues, reference pricing catalogues, and governance controls."
      actions={
        <Link to="/admin/providers">
          <Button size="sm">Review Provider Applications</Button>
        </Link>
      }
    >
      {isLoading ? (
        <div className="flex items-center gap-2 py-8 text-sm">
          <Spinner label="Loading admin statistics" />
          <span>Loading platform overview...</span>
        </div>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Failed to load overview metrics</AlertTitle>
          <AlertDescription>{formatErrorMessage(error)}</AlertDescription>
        </Alert>
      ) : null}

      {data ? (
        <>
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Registered Customers"
              value={data.customers.total}
              hint={`${data.customers.active} active • ${data.customers.suspended} suspended`}
              icon={<Users className="h-4 w-4" aria-hidden="true" />}
            />
            <StatCard
              label="Pending Provider Reviews"
              value={data.providers.pendingApproval}
              hint={`${data.providers.approved} approved • ${data.providers.rejected} rejected`}
              icon={<ClipboardCheck className="h-4 w-4" aria-hidden="true" />}
            />
            <StatCard
              label="Active Pricing & Commissions"
              value={data.catalog.activePricingRules + data.catalog.activeCommissionRules}
              hint={`${data.catalog.activePricingRules} service pricing • ${data.catalog.activeCommissionRules} commission rules`}
              icon={<DollarSign className="h-4 w-4" aria-hidden="true" />}
            />
            <StatCard
              label="Reference & AI Knowledge"
              value={data.catalog.activeBrands + data.catalog.activeSpareParts}
              hint={`${data.catalog.activeModels} vehicle models • ${data.catalog.publishedKnowledgeArticles} published KB articles`}
              icon={<BookOpen className="h-4 w-4" aria-hidden="true" />}
            />
          </section>

          <section className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Wrench className="h-4 w-4 text-slate-600" aria-hidden="true" />
                  Provider Network Breakdown
                </CardTitle>
                <CardDescription>Total accounts grouped by service provider portal</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between border-b pb-2">
                  <span>Mechanics</span>
                  <span className="font-semibold">{data.providers.mechanicTotal}</span>
                </div>
                <div className="flex items-center justify-between border-b pb-2">
                  <span>Towing Providers</span>
                  <span className="font-semibold">{data.providers.towingTotal}</span>
                </div>
                <div className="flex items-center justify-between border-b pb-2">
                  <span>Fuel Suppliers</span>
                  <span className="font-semibold">{data.providers.fuelTotal}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Suspended Providers</span>
                  <Badge variant={data.providers.suspended > 0 ? "warning" : "outline"}>
                    {data.providers.suspended}
                  </Badge>
                </div>
              </CardContent>
            </Card>

            <Card className="md:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">Pending Provider Verification Queue</CardTitle>
                  <CardDescription>Oldest applications awaiting checklist review</CardDescription>
                </div>
                <Link to="/admin/providers?status=PENDING_APPROVAL">
                  <Button variant="outline" size="sm">
                    Open Queue
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                {data.pendingProviders.length === 0 ? (
                  <p className="text-muted-foreground py-4 text-sm">
                    No provider applications are currently awaiting verification.
                  </p>
                ) : (
                  <div className="divide-y text-sm">
                    {data.pendingProviders.map((provider) => (
                      <div
                        key={provider.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                      >
                        <div>
                          <p className="font-medium">{provider.displayName}</p>
                          <p className="text-muted-foreground text-xs">
                            {provider.providerType.replaceAll("_", " ")} • {provider.serviceCity},{" "}
                            {provider.serviceDistrict}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-muted-foreground text-xs">
                            {formatDateTime(provider.createdAt)}
                          </span>
                          <Link to={`/admin/providers?selected=${provider.id}`}>
                            <Button size="sm" variant="outline">
                              Inspect
                            </Button>
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Activity className="h-4 w-4 text-slate-600" aria-hidden="true" />
                    Recent Administrative Audit Events
                  </CardTitle>
                  <CardDescription>Immutable append-only activity log</CardDescription>
                </div>
                <Link to="/admin/audit-logs">
                  <Button variant="outline" size="sm">
                    View All
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                {data.recentAuditLogs.length === 0 ? (
                  <p className="text-muted-foreground py-4 text-sm">
                    No administrative actions have been logged yet.
                  </p>
                ) : (
                  <div className="divide-y text-sm">
                    {data.recentAuditLogs.slice(0, 6).map((log) => (
                      <div key={log.id} className="space-y-1 py-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium">{log.actionType}</span>
                          <Badge
                            variant={
                              log.outcome === "SUCCESS"
                                ? "success"
                                : log.outcome === "PARTIAL_FAILURE"
                                  ? "warning"
                                  : "destructive"
                            }
                          >
                            {log.outcome}
                          </Badge>
                        </div>
                        <p className="text-muted-foreground text-xs">{log.summary}</p>
                        <p className="text-muted-foreground text-[11px]">
                          {log.actorEmail} • {formatDateTime(log.createdAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShieldAlert className="h-4 w-4 text-slate-600" aria-hidden="true" />
                  Future Phase Operational Modules
                </CardTitle>
                <CardDescription>
                  Upcoming modules are shown honestly as inactive until their delivery phase
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {data.futureModules.map((mod) => (
                  <div key={mod.moduleKey} className="rounded-lg border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">{mod.title}</span>
                      <Badge variant="outline">{mod.targetPhase}</Badge>
                    </div>
                    <p className="text-muted-foreground mt-1 text-xs">{mod.note}</p>
                  </div>
                ))}
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link to="/admin/vehicles">
                    <Button size="sm" variant="outline">
                      <CarFront className="h-3.5 w-3.5" aria-hidden="true" />
                      Manage Vehicle Brands
                    </Button>
                  </Link>
                  <Link to="/admin/pricing">
                    <Button size="sm" variant="outline">
                      Configure Pricing & Fuel Limit
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </section>
        </>
      ) : null}
    </AdminLayout>
  );
}
