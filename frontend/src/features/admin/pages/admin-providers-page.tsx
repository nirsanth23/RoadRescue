import React from "react";
import { CheckCircle2, RefreshCw, Search, ShieldAlert, ShieldBan, UserCheck } from "lucide-react";
import { useSearchParams } from "react-router";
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
import type { ApprovalStatus, ProviderType } from "@/features/auth/types";
import {
  useAdminProviderDetail,
  useAdminProviders,
  useProviderAccountStatusMutation,
  useProviderChecklistMutation,
  useProviderDecisionMutation,
  useRetryKeycloakSyncMutation,
} from "../admin-api";
import type { AccountStatus } from "../types";
import { AdminLayout } from "../components/admin-layout";
import { formatDateTime, formatErrorMessage } from "../admin-utils";

function approvalBadgeVariant(status: ApprovalStatus) {
  switch (status) {
    case "APPROVED":
      return "success";
    case "PENDING_APPROVAL":
      return "warning";
    case "REJECTED":
    case "SUSPENDED":
      return "destructive";
  }
}

export function AdminProvidersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [providerType, setProviderType] = React.useState<ProviderType | "">("");
  const [approvalStatus, setApprovalStatus] = React.useState<ApprovalStatus | "">(
    (searchParams.get("status") as ApprovalStatus | null) ?? "",
  );
  const [query, setQuery] = React.useState("");
  const [page, setPage] = React.useState(0);
  const [selectedProviderId, setSelectedProviderId] = React.useState<string | null>(
    searchParams.get("selected"),
  );
  const [bannerMessage, setBannerMessage] = React.useState<string | null>(null);

  const listQuery = useAdminProviders({
    type: providerType,
    status: approvalStatus,
    query,
    page,
  });
  const detailQuery = useAdminProviderDetail(selectedProviderId);
  const checklistMutation = useProviderChecklistMutation();
  const decisionMutation = useProviderDecisionMutation();
  const accountStatusMutation = useProviderAccountStatusMutation();
  const retrySyncMutation = useRetryKeycloakSyncMutation();

  const [draftChecklist, setDraftChecklist] = React.useState<
    Record<string, { verified: boolean; notes: string }>
  >({});
  const [verificationNotes, setVerificationNotes] = React.useState<string | null>(null);
  const [decisionDialog, setDecisionDialog] = React.useState<{
    action: "approve" | "reject" | "suspend" | "reactivate";
  } | null>(null);
  const [decisionReason, setDecisionReason] = React.useState("");
  const [accountDialog, setAccountDialog] = React.useState<{
    targetStatus: AccountStatus;
  } | null>(null);
  const [accountReason, setAccountReason] = React.useState("");

  function selectProvider(providerId: string | null) {
    setDraftChecklist({});
    setVerificationNotes(null);
    setSelectedProviderId(providerId);
    const nextParams = new URLSearchParams(searchParams);
    if (providerId) {
      nextParams.set("selected", providerId);
    } else {
      nextParams.delete("selected");
    }
    setSearchParams(nextParams, { replace: true });
  }

  async function handleSaveChecklist(event: React.FormEvent) {
    event.preventDefault();
    const detail = detailQuery.data;
    if (!detail) return;
    setBannerMessage(null);
    const resolvedNotes = verificationNotes ?? detail.verificationNotes ?? "";
    await checklistMutation.mutateAsync({
      providerId: detail.providerId,
      items: detail.checklist
        .filter((item) => item.applicable)
        .map((item) => ({
          checkCode: item.checkCode,
          verified: draftChecklist[item.checkCode]?.verified ?? item.verified,
          notes: (draftChecklist[item.checkCode]?.notes ?? item.notes ?? "").trim() || null,
        })),
      verificationNotes: resolvedNotes,
      version: detail.version,
    });
    setDraftChecklist({});
    setVerificationNotes(null);
    setBannerMessage(`Verification checklist saved for ${detail.displayName}.`);
  }

  async function handleConfirmDecision(event: React.FormEvent) {
    event.preventDefault();
    const detail = detailQuery.data;
    if (!detail || !decisionDialog) return;
    setBannerMessage(null);
    const updated = await decisionMutation.mutateAsync({
      providerId: detail.providerId,
      action: decisionDialog.action,
      reason: decisionReason.trim() || undefined,
      notes: (verificationNotes ?? detail.verificationNotes ?? "").trim() || undefined,
      version: detail.version,
    });
    setDecisionDialog(null);
    setDecisionReason("");
    setBannerMessage(
      `Provider ${updated.displayName} updated to ${updated.approvalStatus} (canOperate: ${updated.canOperate ? "Yes" : "No"}).`,
    );
  }

  async function handleConfirmAccountStatus(event: React.FormEvent) {
    event.preventDefault();
    const detail = detailQuery.data;
    if (!detail || !accountDialog) return;
    setBannerMessage(null);
    const summary = await accountStatusMutation.mutateAsync({
      providerId: detail.providerId,
      accountStatus: accountDialog.targetStatus,
      reason: accountReason.trim() || undefined,
      version: detail.accountVersion,
    });
    setAccountDialog(null);
    setAccountReason("");
    setBannerMessage(
      `Underlying user account set to ${summary.accountStatus} (Keycloak sync: ${summary.keycloakSyncStatus}).`,
    );
  }

  const detail = detailQuery.data;
  const mandatoryIncomplete = detail
    ? detail.checklist.some((item) => item.mandatoryForApproval && !item.verified)
    : true;

  return (
    <AdminLayout
      title="Service Provider Verification & Governance"
      description="Inspect mechanics, towing operators, and fuel suppliers using role-specific checklists and enforce account vs provider suspension boundaries."
    >
      {bannerMessage ? (
        <Alert variant="success">
          <AlertTitle>Update applied</AlertTitle>
          <AlertDescription>{bannerMessage}</AlertDescription>
        </Alert>
      ) : null}

      {checklistMutation.error ||
      decisionMutation.error ||
      accountStatusMutation.error ||
      retrySyncMutation.error ? (
        <Alert variant="destructive">
          <AlertTitle>Administrative action failed</AlertTitle>
          <AlertDescription>
            {formatErrorMessage(
              checklistMutation.error ??
                decisionMutation.error ??
                accountStatusMutation.error ??
                retrySyncMutation.error,
            )}
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filter Providers</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="provider-search">Search Name, City or District</Label>
            <div className="relative">
              <Search
                className="text-muted-foreground absolute top-2.5 left-3 h-4 w-4"
                aria-hidden="true"
              />
              <Input
                id="provider-search"
                className="pl-9"
                placeholder="Search providers..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="provider-type-filter">Provider Type</Label>
            <Select
              id="provider-type-filter"
              value={providerType}
              onChange={(e) => {
                setProviderType(e.target.value as ProviderType | "");
                setPage(0);
              }}
            >
              <option value="">All Provider Types</option>
              <option value="MECHANIC">Mechanic</option>
              <option value="TOWING_PROVIDER">Towing Provider</option>
              <option value="FUEL_SUPPLIER">Fuel Supplier</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="provider-status-filter">Approval Status</Label>
            <Select
              id="provider-status-filter"
              value={approvalStatus}
              onChange={(e) => {
                setApprovalStatus(e.target.value as ApprovalStatus | "");
                setPage(0);
              }}
            >
              <option value="">All Approval Statuses</option>
              <option value="PENDING_APPROVAL">Pending Approval</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="SUSPENDED">Suspended</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {listQuery.isLoading ? (
        <div className="flex items-center gap-2 py-8 text-sm">
          <Spinner label="Loading service providers" />
          <span>Loading service providers...</span>
        </div>
      ) : null}

      {listQuery.error ? (
        <Alert variant="destructive">
          <AlertTitle>Unable to load providers</AlertTitle>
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
                    <th className="px-4 py-3 font-semibold">Provider</th>
                    <th className="px-4 py-3 font-semibold">Type & Mode</th>
                    <th className="px-4 py-3 font-semibold">Service Area</th>
                    <th className="px-4 py-3 font-semibold">Approval & Operation</th>
                    <th className="px-4 py-3 font-semibold">Account Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {listQuery.data.content.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-muted-foreground px-4 py-8 text-center">
                        No service providers match the active filters.
                      </td>
                    </tr>
                  ) : (
                    listQuery.data.content.map((p) => (
                      <tr key={p.providerId} className="hover:bg-muted/20">
                        <td className="px-4 py-3">
                          <p className="font-medium">{p.displayName}</p>
                          <p className="text-muted-foreground text-xs">
                            {p.fullName} • {p.email}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p className="font-medium">{p.providerType.replaceAll("_", " ")}</p>
                          <p className="text-muted-foreground">
                            {p.operatingMode ?? "Not specified"}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p>
                            {p.serviceCity}, {p.serviceDistrict}
                          </p>
                          <p className="text-muted-foreground">{p.serviceRadiusKm} km radius</p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col items-start gap-1">
                            <Badge variant={approvalBadgeVariant(p.approvalStatus)}>
                              {p.approvalStatus}
                            </Badge>
                            <span className="text-muted-foreground text-[11px]">
                              {p.canOperate ? "Can accept requests" : "Blocked from services"}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col items-start gap-1">
                            <Badge
                              variant={p.accountStatus === "ACTIVE" ? "success" : "destructive"}
                            >
                              {p.accountStatus}
                            </Badge>
                            {p.keycloakSyncStatus !== "SYNCED" ? (
                              <Badge variant="warning">{p.keycloakSyncStatus}</Badge>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => selectProvider(p.providerId)}
                          >
                            Review & Verify
                          </Button>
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
                  {listQuery.data.totalElements} providers)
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
        open={Boolean(selectedProviderId)}
        title={detail ? `${detail.displayName} — Verification & Governance` : "Provider Inspection"}
        description={
          detail
            ? `${detail.providerType.replaceAll("_", " ")} • ${detail.email}`
            : "Loading provider dossier..."
        }
        maxWidthClass="max-w-3xl"
        onClose={() => selectProvider(null)}
      >
        {detailQuery.isLoading ? (
          <div className="flex items-center gap-2 py-8 text-sm">
            <Spinner label="Loading provider details" />
            <span>Loading provider verification details...</span>
          </div>
        ) : detail ? (
          <div className="space-y-6">
            <div className="bg-muted/30 grid gap-3 rounded-lg border p-4 text-sm sm:grid-cols-3">
              <div>
                <p className="text-muted-foreground text-xs">Approval Status</p>
                <Badge variant={approvalBadgeVariant(detail.approvalStatus)} className="mt-1">
                  {detail.approvalStatus}
                </Badge>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">User Account Status</p>
                <div className="mt-1 flex items-center gap-2">
                  <Badge variant={detail.accountStatus === "ACTIVE" ? "success" : "destructive"}>
                    {detail.accountStatus}
                  </Badge>
                  {detail.keycloakSyncStatus !== "SYNCED" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void retrySyncMutation.mutateAsync(detail.userId)}
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      Retry Sync
                    </Button>
                  ) : null}
                </div>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Service Operations Gate</p>
                <p className="mt-1 font-semibold">
                  {detail.canOperate ? "Permitted" : "Blocked until requirements pass"}
                </p>
              </div>
            </div>

            {detail.accountStatus === "SUSPENDED" ? (
              <Alert variant="destructive">
                <AlertTitle>Underlying user account is suspended</AlertTitle>
                <AlertDescription>
                  Provider approval or reactivation cannot override an active user account
                  suspension ({detail.accountStatusReason ?? "No reason recorded"}).
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Submitted Profile & Credentials</h3>
              <dl className="grid gap-3 rounded-lg border p-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground text-xs">Applicant Full Name</dt>
                  <dd className="font-medium">{detail.fullName}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground text-xs">Phone & Language</dt>
                  <dd>
                    {detail.phoneNumber ?? "—"} ({detail.preferredLanguage})
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground text-xs">National ID / Passport Ref</dt>
                  <dd className="font-mono text-xs">{detail.nationalIdNumber}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground text-xs">Operating Mode</dt>
                  <dd>{detail.operatingMode ?? "Not applicable / Individual dispatch"}</dd>
                </div>
                {detail.businessName || detail.businessRegistrationNumber ? (
                  <>
                    <div>
                      <dt className="text-muted-foreground text-xs">Business Name</dt>
                      <dd>{detail.businessName ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs">Business Registration No.</dt>
                      <dd>{detail.businessRegistrationNumber ?? "—"}</dd>
                    </div>
                  </>
                ) : null}
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground text-xs">Supported Vehicle Categories</dt>
                  <dd className="mt-1 flex flex-wrap gap-1.5">
                    {detail.supportedVehicleCategories.map((cat) => (
                      <Badge key={cat} variant="secondary">
                        {cat}
                      </Badge>
                    ))}
                  </dd>
                </div>

                {detail.mechanicDetails ? (
                  <>
                    <div>
                      <dt className="text-muted-foreground text-xs">Mobile Service</dt>
                      <dd>
                        {detail.mechanicDetails.mobileServiceAvailable ? "Yes" : "Workshop only"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs">Experience</dt>
                      <dd>{detail.mechanicDetails.yearsOfExperience} year(s)</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs">Workshop Address</dt>
                      <dd>{detail.mechanicDetails.workshopAddress ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs">
                        Trade Certificate / Driver Licence
                      </dt>
                      <dd>
                        {detail.mechanicDetails.tradeCertificateNumber ?? "—"} /{" "}
                        {detail.mechanicDetails.driversLicenceNumber ?? "—"}
                      </dd>
                    </div>
                  </>
                ) : null}

                {detail.towingDetails ? (
                  <>
                    <div>
                      <dt className="text-muted-foreground text-xs">Recovery Truck</dt>
                      <dd>
                        {detail.towingDetails.vehicleRegistrationNumber} (
                        {detail.towingDetails.towTruckType})
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs">Max Load Capacity</dt>
                      <dd>{detail.towingDetails.maxLoadTonnes} tonnes</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs">Commercial Driving Licence</dt>
                      <dd>{detail.towingDetails.commercialDriverLicenceNumber}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs">Carrier Permit</dt>
                      <dd>{detail.towingDetails.carrierPermitNumber}</dd>
                    </div>
                  </>
                ) : null}

                {detail.fuelDetails ? (
                  <>
                    <div>
                      <dt className="text-muted-foreground text-xs">Partner Fuel Station</dt>
                      <dd>{detail.fuelDetails.fuelStationAffiliation ?? "Independent courier"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs">Delivery Vehicle Reg</dt>
                      <dd>{detail.fuelDetails.deliveryVehicleRegistration}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs">Transport Permit & Licence</dt>
                      <dd>
                        {detail.fuelDetails.fuelTransportPermitNumber} /{" "}
                        {detail.fuelDetails.driversLicenceNumber}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs">Supported Fuel Grades</dt>
                      <dd>{detail.fuelDetails.supportedFuelTypes.join(", ")}</dd>
                    </div>
                  </>
                ) : null}
              </dl>
            </div>

            <form onSubmit={(e) => void handleSaveChecklist(e)} className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Role-Specific Verification Checklist</h3>
                <span className="text-muted-foreground text-xs">
                  Revoking a mandatory item immediately blocks service operations.
                </span>
              </div>

              <div className="space-y-2.5">
                {detail.checklist.map((item) => {
                  const state = draftChecklist[item.checkCode] ?? {
                    verified: item.verified,
                    notes: item.notes ?? "",
                  };
                  return (
                    <div
                      key={item.checkCode}
                      className={`rounded-lg border p-3 ${
                        item.applicable ? "bg-card" : "bg-muted/30 opacity-75"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <label className="flex items-start gap-2.5 text-sm font-medium">
                          <input
                            type="checkbox"
                            className="mt-1 h-4 w-4 rounded border-slate-300"
                            disabled={!item.applicable}
                            checked={state.verified}
                            onChange={(e) =>
                              setDraftChecklist((prev) => ({
                                ...prev,
                                [item.checkCode]: {
                                  verified: e.target.checked,
                                  notes: state.notes,
                                },
                              }))
                            }
                          />
                          <span>
                            {item.label}
                            <span className="text-muted-foreground block text-xs font-normal">
                              {item.guidance}
                            </span>
                          </span>
                        </label>
                        <div className="flex gap-1.5">
                          <Badge variant={item.mandatoryForApproval ? "warning" : "outline"}>
                            {item.applicable
                              ? item.mandatoryForApproval
                                ? "Mandatory"
                                : "Optional"
                              : "Not Applicable"}
                          </Badge>
                        </div>
                      </div>
                      {item.applicable ? (
                        <Input
                          className="mt-2"
                          aria-label={`Notes for ${item.label}`}
                          placeholder="Reviewer verification note (optional)"
                          value={state.notes}
                          onChange={(e) =>
                            setDraftChecklist((prev) => ({
                              ...prev,
                              [item.checkCode]: {
                                verified: state.verified,
                                notes: e.target.value,
                              },
                            }))
                          }
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="provider-verification-notes">Overall Verification Notes</Label>
                <Textarea
                  id="provider-verification-notes"
                  value={verificationNotes ?? detail.verificationNotes ?? ""}
                  onChange={(e) => setVerificationNotes(e.target.value)}
                  placeholder="Summary of document inspection findings..."
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
                <Button type="submit" variant="outline" disabled={checklistMutation.isPending}>
                  {checklistMutation.isPending
                    ? "Saving Checklist..."
                    : "Save Verification Checklist"}
                </Button>

                <div className="flex flex-wrap gap-2">
                  {detail.approvalStatus === "PENDING_APPROVAL" ||
                  detail.approvalStatus === "REJECTED" ? (
                    <Button
                      type="button"
                      disabled={mandatoryIncomplete || detail.accountStatus === "SUSPENDED"}
                      title={
                        mandatoryIncomplete
                          ? "Complete and save all mandatory checklist items before approving."
                          : undefined
                      }
                      onClick={() => {
                        setDecisionReason("");
                        setDecisionDialog({ action: "approve" });
                      }}
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Approve Provider
                    </Button>
                  ) : null}

                  {detail.approvalStatus === "PENDING_APPROVAL" ? (
                    <Button
                      type="button"
                      variant="destructive"
                      onClick={() => {
                        setDecisionReason("");
                        setDecisionDialog({ action: "reject" });
                      }}
                    >
                      <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                      Reject
                    </Button>
                  ) : null}

                  {detail.approvalStatus === "APPROVED" ? (
                    <Button
                      type="button"
                      variant="destructive"
                      onClick={() => {
                        setDecisionReason("");
                        setDecisionDialog({ action: "suspend" });
                      }}
                    >
                      <ShieldBan className="h-4 w-4" aria-hidden="true" />
                      Suspend Provider
                    </Button>
                  ) : null}

                  {detail.approvalStatus === "SUSPENDED" ? (
                    <Button
                      type="button"
                      disabled={mandatoryIncomplete || detail.accountStatus === "SUSPENDED"}
                      onClick={() => {
                        setDecisionReason("");
                        setDecisionDialog({ action: "reactivate" });
                      }}
                    >
                      <UserCheck className="h-4 w-4" aria-hidden="true" />
                      Reactivate Provider
                    </Button>
                  ) : null}

                  {detail.accountStatus === "ACTIVE" ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setAccountReason("");
                        setAccountDialog({ targetStatus: "SUSPENDED" });
                      }}
                    >
                      Suspend User Account
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setAccountReason("");
                        setAccountDialog({ targetStatus: "ACTIVE" });
                      }}
                    >
                      Reactivate User Account
                    </Button>
                  )}
                </div>
              </div>
              {detail.reviewedAt ? (
                <p className="text-muted-foreground text-xs">
                  Last reviewed {formatDateTime(detail.reviewedAt)} by {detail.reviewedBySubject}
                </p>
              ) : null}
            </form>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(decisionDialog)}
        title={decisionDialog ? `Confirm provider ${decisionDialog.action}` : "Confirm decision"}
        description="This provider lifecycle change will be recorded in the immutable admin audit log."
        onClose={() => setDecisionDialog(null)}
      >
        <form onSubmit={(e) => void handleConfirmDecision(e)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="provider-decision-reason">
              {decisionDialog?.action === "reject" || decisionDialog?.action === "suspend"
                ? "Reason (required)"
                : "Administrative Note (optional)"}
            </Label>
            <Textarea
              id="provider-decision-reason"
              required={decisionDialog?.action === "reject" || decisionDialog?.action === "suspend"}
              value={decisionReason}
              onChange={(e) => setDecisionReason(e.target.value)}
              placeholder="Document the verification or governance reason..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDecisionDialog(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={
                decisionDialog?.action === "reject" || decisionDialog?.action === "suspend"
                  ? "destructive"
                  : "default"
              }
              disabled={decisionMutation.isPending}
            >
              {decisionMutation.isPending ? "Submitting..." : "Confirm"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(accountDialog)}
        title={
          accountDialog?.targetStatus === "SUSPENDED"
            ? "Suspend Underlying User Account"
            : "Reactivate Underlying User Account"
        }
        description="User account status is tracked independently of provider approval status and synchronizes with Keycloak."
        onClose={() => setAccountDialog(null)}
      >
        <form onSubmit={(e) => void handleConfirmAccountStatus(e)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="provider-account-reason">
              {accountDialog?.targetStatus === "SUSPENDED"
                ? "Suspension Reason (required)"
                : "Reactivation Note (optional)"}
            </Label>
            <Textarea
              id="provider-account-reason"
              required={accountDialog?.targetStatus === "SUSPENDED"}
              value={accountReason}
              onChange={(e) => setAccountReason(e.target.value)}
              placeholder="Document the account governance reason..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAccountDialog(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={accountDialog?.targetStatus === "SUSPENDED" ? "destructive" : "default"}
              disabled={accountStatusMutation.isPending}
            >
              {accountStatusMutation.isPending ? "Submitting..." : "Confirm"}
            </Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}
