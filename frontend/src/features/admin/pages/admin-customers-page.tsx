import React from "react";
import { RefreshCw, Search, ShieldBan, UserCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { PreferredLanguage } from "@/features/auth/types";
import {
  useAdminCustomerDetail,
  useAdminCustomers,
  useRetryKeycloakSyncMutation,
  useUpdateCustomerStatus,
} from "../admin-api";
import type { AccountStatus } from "../types";
import { AdminLayout } from "../components/admin-layout";
import { formatDateTime, formatErrorMessage } from "../admin-utils";

export function AdminCustomersPage() {
  const [query, setQuery] = React.useState("");
  const [accountStatus, setAccountStatus] = React.useState<AccountStatus | "">("");
  const [language, setLanguage] = React.useState<PreferredLanguage | "">("");
  const [page, setPage] = React.useState(0);
  const [selectedUserId, setSelectedUserId] = React.useState<string | null>(null);
  const [statusModalTarget, setStatusModalTarget] = React.useState<{
    userId: string;
    fullName: string;
    targetStatus: AccountStatus;
    version: number;
  } | null>(null);
  const [reason, setReason] = React.useState("");
  const [bannerMessage, setBannerMessage] = React.useState<string | null>(null);

  const listQuery = useAdminCustomers({ query, accountStatus, language, page });
  const detailQuery = useAdminCustomerDetail(selectedUserId);
  const statusMutation = useUpdateCustomerStatus();
  const retrySyncMutation = useRetryKeycloakSyncMutation();

  async function handleConfirmStatusChange(event: React.FormEvent) {
    event.preventDefault();
    if (!statusModalTarget) return;
    setBannerMessage(null);
    const result = await statusMutation.mutateAsync({
      userId: statusModalTarget.userId,
      accountStatus: statusModalTarget.targetStatus,
      reason: reason.trim() || undefined,
      version: statusModalTarget.version,
    });
    setStatusModalTarget(null);
    setReason("");
    setBannerMessage(
      result.keycloakSyncStatus === "SYNCED"
        ? `Customer account updated to ${result.accountStatus} and synchronized with Keycloak.`
        : `Customer account updated to ${result.accountStatus} in PostgreSQL, but Keycloak sync is ${result.keycloakSyncStatus}. Retry sync when Keycloak is reachable.`,
    );
  }

  return (
    <AdminLayout
      title="Customer Directory"
      description="Inspect verified customer profiles, review onboarding completeness, and enforce account suspension or Keycloak sync recovery."
    >
      {bannerMessage ? (
        <Alert variant="success">
          <AlertTitle>Customer status updated</AlertTitle>
          <AlertDescription>{bannerMessage}</AlertDescription>
        </Alert>
      ) : null}

      {statusMutation.error || retrySyncMutation.error ? (
        <Alert variant="destructive">
          <AlertTitle>Action failed</AlertTitle>
          <AlertDescription>
            {formatErrorMessage(statusMutation.error ?? retrySyncMutation.error)}
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Search & Filters</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="customer-search">Name, Email or Phone</Label>
            <div className="relative">
              <Search
                className="text-muted-foreground absolute top-2.5 left-3 h-4 w-4"
                aria-hidden="true"
              />
              <Input
                id="customer-search"
                className="pl-9"
                placeholder="Search customers..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="customer-status-filter">Account Status</Label>
            <Select
              id="customer-status-filter"
              value={accountStatus}
              onChange={(e) => {
                setAccountStatus(e.target.value as AccountStatus | "");
                setPage(0);
              }}
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="customer-language-filter">Preferred Language</Label>
            <Select
              id="customer-language-filter"
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value as PreferredLanguage | "");
                setPage(0);
              }}
            >
              <option value="">All Languages</option>
              <option value="EN">English (EN)</option>
              <option value="TA">Tamil (TA)</option>
              <option value="SI">Sinhala (SI)</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {listQuery.isLoading ? (
        <div className="flex items-center gap-2 py-8 text-sm">
          <Spinner label="Loading customers" />
          <span>Loading customers...</span>
        </div>
      ) : null}

      {listQuery.error ? (
        <Alert variant="destructive">
          <AlertTitle>Unable to load customers</AlertTitle>
          <AlertDescription>{formatErrorMessage(listQuery.error)}</AlertDescription>
        </Alert>
      ) : null}

      {listQuery.data ? (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/40 border-b text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Customer</th>
                    <th className="px-4 py-3 font-semibold">City & Language</th>
                    <th className="px-4 py-3 font-semibold">Onboarding</th>
                    <th className="px-4 py-3 font-semibold">Account Status</th>
                    <th className="px-4 py-3 font-semibold">Keycloak Sync</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {listQuery.data.content.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-muted-foreground px-4 py-8 text-center">
                        No customers match the current search or filter criteria.
                      </td>
                    </tr>
                  ) : (
                    listQuery.data.content.map((c) => (
                      <tr key={c.userId} className="hover:bg-muted/20">
                        <td className="px-4 py-3">
                          <p className="font-medium">{c.fullName}</p>
                          <p className="text-muted-foreground text-xs">{c.email}</p>
                          <p className="text-muted-foreground text-xs">{c.phoneNumber ?? "—"}</p>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p>{c.city ?? "Not set"}</p>
                          <p className="text-muted-foreground">Lang: {c.preferredLanguage}</p>
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={c.onboardingStatus === "COMPLETED" ? "success" : "warning"}
                          >
                            {c.onboardingStatus}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={c.accountStatus === "ACTIVE" ? "success" : "destructive"}>
                            {c.accountStatus}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Badge
                              variant={c.keycloakSyncStatus === "SYNCED" ? "outline" : "warning"}
                            >
                              {c.keycloakSyncStatus}
                            </Badge>
                            {c.keycloakSyncStatus !== "SYNCED" ? (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={retrySyncMutation.isPending}
                                onClick={() => void retrySyncMutation.mutateAsync(c.userId)}
                              >
                                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                                Retry
                              </Button>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setSelectedUserId(c.userId)}
                            >
                              View
                            </Button>
                            {c.accountStatus === "ACTIVE" ? (
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => {
                                  setReason("");
                                  setStatusModalTarget({
                                    userId: c.userId,
                                    fullName: c.fullName,
                                    targetStatus: "SUSPENDED",
                                    version: c.version,
                                  });
                                }}
                              >
                                <ShieldBan className="h-3.5 w-3.5" aria-hidden="true" />
                                Suspend
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                onClick={() => {
                                  setReason("");
                                  setStatusModalTarget({
                                    userId: c.userId,
                                    fullName: c.fullName,
                                    targetStatus: "ACTIVE",
                                    version: c.version,
                                  });
                                }}
                              >
                                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                Reactivate
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {listQuery.data.totalPages > 1 ? (
              <div className="flex items-center justify-between border-t px-4 py-3 text-xs">
                <span>
                  Page {listQuery.data.number + 1} of {listQuery.data.totalPages} (
                  {listQuery.data.totalElements} customers)
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page + 1 >= listQuery.data.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <Modal
        open={Boolean(selectedUserId)}
        title={detailQuery.data?.fullName ?? "Customer Details"}
        description="Read-only profile and governance history"
        onClose={() => setSelectedUserId(null)}
      >
        {detailQuery.isLoading ? (
          <div className="flex items-center gap-2 py-6 text-sm">
            <Spinner label="Loading customer details" />
            <span>Loading details...</span>
          </div>
        ) : detailQuery.data ? (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground text-xs">Email</dt>
              <dd className="font-medium">{detailQuery.data.email}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Phone</dt>
              <dd className="font-medium">{detailQuery.data.phoneNumber ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Home City</dt>
              <dd className="font-medium">{detailQuery.data.city ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Preferred Language</dt>
              <dd className="font-medium">{detailQuery.data.preferredLanguage}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Emergency Contact</dt>
              <dd className="font-medium">{detailQuery.data.emergencyContactName ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Emergency Phone</dt>
              <dd className="font-medium">{detailQuery.data.emergencyContactPhone ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Account Status</dt>
              <dd className="font-medium">{detailQuery.data.accountStatus}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Keycloak Sync Status</dt>
              <dd className="font-medium">{detailQuery.data.keycloakSyncStatus}</dd>
            </div>
            {detailQuery.data.accountStatusReason ? (
              <div className="sm:col-span-2">
                <dt className="text-muted-foreground text-xs">Status Reason</dt>
                <dd className="font-medium">{detailQuery.data.accountStatusReason}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-muted-foreground text-xs">Registered</dt>
              <dd>{formatDateTime(detailQuery.data.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Last Updated</dt>
              <dd>{formatDateTime(detailQuery.data.updatedAt)}</dd>
            </div>
          </dl>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(statusModalTarget)}
        title={
          statusModalTarget?.targetStatus === "SUSPENDED"
            ? `Suspend ${statusModalTarget.fullName}`
            : `Reactivate ${statusModalTarget?.fullName}`
        }
        description={
          statusModalTarget?.targetStatus === "SUSPENDED"
            ? "Suspending disables portal access in PostgreSQL immediately, disables the Keycloak account, and revokes active SSO sessions."
            : "Reactivating restores ACTIVE account status in PostgreSQL and re-enables sign-in in Keycloak."
        }
        onClose={() => setStatusModalTarget(null)}
      >
        <form onSubmit={(e) => void handleConfirmStatusChange(e)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="customer-status-reason">
              {statusModalTarget?.targetStatus === "SUSPENDED"
                ? "Suspension Reason (required)"
                : "Reactivation Note (optional)"}
            </Label>
            <Textarea
              id="customer-status-reason"
              required={statusModalTarget?.targetStatus === "SUSPENDED"}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Document the administrative reason for this action..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setStatusModalTarget(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={statusModalTarget?.targetStatus === "SUSPENDED" ? "destructive" : "default"}
              disabled={statusMutation.isPending}
            >
              {statusMutation.isPending
                ? "Processing..."
                : statusModalTarget?.targetStatus === "SUSPENDED"
                  ? "Confirm Suspension"
                  : "Confirm Reactivation"}
            </Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}
