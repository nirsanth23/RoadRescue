import React from "react";
import { ShieldCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useAdminAuditLogs } from "../admin-api";
import type { AdminAuditLog, AdminAuditOutcome } from "../types";
import { AdminLayout } from "../components/admin-layout";
import { formatDateTime, formatErrorMessage } from "../admin-utils";

function formatJsonBlock(raw: string | null): string {
  if (!raw) return "—";
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

export function AdminAuditLogsPage() {
  const [actionType, setActionType] = React.useState("");
  const [targetType, setTargetType] = React.useState("");
  const [outcome, setOutcome] = React.useState<AdminAuditOutcome | "">("");
  const [actor, setActor] = React.useState("");
  const [page, setPage] = React.useState(0);
  const [selectedLog, setSelectedLog] = React.useState<AdminAuditLog | null>(null);

  const logsQuery = useAdminAuditLogs({
    actionType,
    targetType,
    outcome,
    actor,
    page,
  });

  return (
    <AdminLayout
      title="Immutable Admin Audit Logs"
      description="Append-only record of committed governance actions, failed attempts, and partial Keycloak sync failures."
    >
      <Alert variant="info">
        <AlertTitle className="flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          Database-Enforced Append-Only Guarantees
        </AlertTitle>
        <AlertDescription>
          PostgreSQL revokes UPDATE/DELETE/TRUNCATE privileges from the runtime application role and
          enforces trigger protection on <code>admin_audit_logs</code>. Secrets and national IDs are
          redacted before serialization.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filter Audit Events</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="audit-actor">Actor Email / Subject</Label>
            <Input
              id="audit-actor"
              value={actor}
              onChange={(e) => {
                setActor(e.target.value);
                setPage(0);
              }}
              placeholder="admin@roadrescue..."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="audit-action">Action Type</Label>
            <Input
              id="audit-action"
              value={actionType}
              onChange={(e) => {
                setActionType(e.target.value);
                setPage(0);
              }}
              placeholder="PROVIDER_APPROVED"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="audit-target">Target Type</Label>
            <Input
              id="audit-target"
              value={targetType}
              onChange={(e) => {
                setTargetType(e.target.value);
                setPage(0);
              }}
              placeholder="SERVICE_PROVIDER"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="audit-outcome">Outcome</Label>
            <Select
              id="audit-outcome"
              value={outcome}
              onChange={(e) => {
                setOutcome(e.target.value as AdminAuditOutcome | "");
                setPage(0);
              }}
            >
              <option value="">All Outcomes</option>
              <option value="SUCCESS">Success</option>
              <option value="FAILED">Failed</option>
              <option value="PARTIAL_FAILURE">Partial Failure</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {logsQuery.error ? (
        <Alert variant="destructive">
          <AlertTitle>Failed to load audit logs</AlertTitle>
          <AlertDescription>{formatErrorMessage(logsQuery.error)}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardContent className="p-0">
          {logsQuery.isLoading ? (
            <div className="p-6">
              <Spinner label="Loading audit logs" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/40 border-b text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Action & Target</th>
                    <th className="px-4 py-3">Outcome</th>
                    <th className="px-4 py-3">Summary</th>
                    <th className="px-4 py-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {!logsQuery.data || logsQuery.data.content.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-muted-foreground px-4 py-8 text-center">
                        No audit entries match the current filters.
                      </td>
                    </tr>
                  ) : (
                    logsQuery.data.content.map((log) => (
                      <tr key={log.id} className="hover:bg-muted/20">
                        <td className="text-muted-foreground px-4 py-3 text-xs whitespace-nowrap">
                          {formatDateTime(log.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-xs">{log.actorEmail}</td>
                        <td className="px-4 py-3">
                          <p className="font-mono text-xs font-medium">{log.actionType}</p>
                          <p className="text-muted-foreground text-[11px]">
                            {log.targetType} • {log.targetId}
                          </p>
                        </td>
                        <td className="px-4 py-3">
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
                        </td>
                        <td className="px-4 py-3 text-xs">{log.summary}</td>
                        <td className="px-4 py-3 text-right">
                          <Button size="sm" variant="outline" onClick={() => setSelectedLog(log)}>
                            Inspect
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {logsQuery.data && logsQuery.data.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t px-4 py-3 text-xs">
              <span>
                Page {logsQuery.data.number + 1} of {logsQuery.data.totalPages} (
                {logsQuery.data.totalElements} events)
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
                  disabled={page + 1 >= logsQuery.data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Modal
        open={Boolean(selectedLog)}
        title={selectedLog ? `Audit Event #${selectedLog.id}: ${selectedLog.actionType}` : ""}
        description={
          selectedLog ? `${selectedLog.actorEmail} • ${formatDateTime(selectedLog.createdAt)}` : ""
        }
        maxWidthClass="max-w-2xl"
        onClose={() => setSelectedLog(null)}
      >
        {selectedLog ? (
          <div className="space-y-4 text-xs">
            <p className="text-sm font-medium">{selectedLog.summary}</p>
            {selectedLog.failureDetail ? (
              <Alert variant="warning">
                <AlertTitle>Failure Detail</AlertTitle>
                <AlertDescription>{selectedLog.failureDetail}</AlertDescription>
              </Alert>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <p className="font-semibold">Before State (Sanitized)</p>
                <pre className="bg-muted/50 overflow-x-auto rounded-md border p-3 font-mono text-[11px]">
                  {formatJsonBlock(selectedLog.beforeState)}
                </pre>
              </div>
              <div className="space-y-1">
                <p className="font-semibold">After State (Sanitized)</p>
                <pre className="bg-muted/50 overflow-x-auto rounded-md border p-3 font-mono text-[11px]">
                  {formatJsonBlock(selectedLog.afterState)}
                </pre>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </AdminLayout>
  );
}
