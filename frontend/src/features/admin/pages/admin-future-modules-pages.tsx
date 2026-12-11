import { CalendarClock, CreditCard, MessageSquareWarning, Wrench } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminLayout } from "../components/admin-layout";

export function AdminOperationsPage() {
  return (
    <AdminLayout
      title="Service Operations & Financial Settlements"
      description="Service dispatch, quotations, online payments, and commission settlement oversight."
    >
      <Alert variant="info">
        <AlertTitle>Operational Workflows Not Yet Active (Phase 3 Boundary)</AlertTitle>
        <AlertDescription>
          Service request tables, live mechanic/towing/fuel dispatch, PayHere transaction callbacks,
          and commission ledger records are deferred to Phases 4, 6–8, and 10. No placeholder counts
          or synthetic revenue figures are displayed.
        </AlertDescription>
      </Alert>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wrench className="h-4 w-4 text-slate-600" aria-hidden="true" />
              Service Requests & Dispatch
            </CardTitle>
            <CardDescription>Customer bookings and provider matching</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Badge variant="outline">Scheduled: Phase 4 & Phases 6–9</Badge>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Live roadside repair requests, towing dispatches, emergency fuel deliveries, and
              customer-approved itemised repair quotations will populate this workspace after
              service request schemas are introduced.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CreditCard className="h-4 w-4 text-slate-600" aria-hidden="true" />
              Online Payments & Commission Ledger
            </CardTitle>
            <CardDescription>PayHere Sandbox settlement accounting</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Badge variant="outline">Scheduled: Phase 10</Badge>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Verified PayHere payment notifications, commission deductions using versioned{" "}
              <code>platform_commission_rules</code>, and provider earnings statements activate in
              Phase 10.
            </p>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}

export function AdminComplaintsRatingsPage() {
  return (
    <AdminLayout
      title="Customer Complaints & Provider Ratings"
      description="Dispute resolution, service quality ratings, and emergency fuel quantity-mismatch escalation."
    >
      <Alert variant="info">
        <AlertTitle>Moderation Module Activates With Service Bookings</AlertTitle>
        <AlertDescription>
          Customer ratings and dispute/complaint records depend on completed service requests and
          fuel delivery transactions delivered in upcoming phases. Zero synthetic complaints or mock
          ratings exist.
        </AlertDescription>
      </Alert>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageSquareWarning className="h-4 w-4 text-slate-600" aria-hidden="true" />
              Fuel Quantity Mismatch & Service Disputes
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Badge variant="outline">Scheduled: Future Service Phases</Badge>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Administrators will review customer disputes including delivered vs billed fuel
              quantity mismatches and service cancellation claims once live orders are active.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarClock className="h-4 w-4 text-slate-600" aria-hidden="true" />
              Provider Performance & Rating Moderation
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Badge variant="outline">Scheduled: Future Service Phases</Badge>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Post-completion customer star ratings and review moderation will attach directly to
              verified customer service completions.
            </p>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
