import { CarFront, Fuel, ShieldCheck, Truck, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useBackendHealth } from "../api/health-api";

const SUPPORTED_SERVICES = [
  {
    title: "Roadside Mechanics",
    description: "Location-based dispatch for on-site diagnostics and minor repairs.",
    icon: Wrench,
  },
  {
    title: "Towing Recovery",
    description: "Matched flatbed and recovery transport for immobilized vehicles.",
    icon: Truck,
  },
  {
    title: "Emergency Fuel Delivery",
    description: "On-demand petrol and diesel delivery directly to stranded drivers.",
    icon: Fuel,
  },
] as const;

const VEHICLE_CATEGORIES = ["Motorcycles", "Three-Wheelers", "Cars", "Minivans"] as const;

export function LandingPage() {
  const { data, isLoading, isError, refetch } = useBackendHealth();

  const statusBadge = isLoading ? (
    <Badge variant="secondary" data-testid="backend-health-badge">
      Checking API status...
    </Badge>
  ) : isError || data?.status !== "UP" ? (
    <Badge variant="destructive" data-testid="backend-health-badge">
      API Unavailable
    </Badge>
  ) : (
    <Badge variant="success" data-testid="backend-health-badge">
      API Status: {data.status}
    </Badge>
  );

  return (
    <div className="bg-background min-h-screen">
      <header className="bg-card border-b">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="bg-primary text-primary-foreground flex h-9 w-9 items-center justify-center rounded-lg">
              <CarFront className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="text-lg font-semibold tracking-tight">RoadRescue</span>
              <p className="text-muted-foreground text-xs">
                Roadside Assistance &amp; Emergency Fuel Platform
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {statusBadge}
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Refresh Status
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-10 px-6 py-12">
        <section className="space-y-4">
          <Badge variant="outline">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Phase 1 — Platform Foundation
          </Badge>
          <h1 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
            Location-Based Roadside Vehicle Assistance &amp; Emergency Fuel Delivery
          </h1>
          <p className="text-muted-foreground max-w-2xl text-base">
            Core modular monolith API, spatial PostgreSQL/PostGIS/pgvector infrastructure, and
            Keycloak OIDC foundation. Authentication and role-based portals will be enabled in
            subsequent phases.
          </p>
          <div className="flex flex-wrap gap-2 pt-1" aria-label="Supported vehicle categories">
            {VEHICLE_CATEGORIES.map((category) => (
              <Badge key={category} variant="secondary">
                {category}
              </Badge>
            ))}
          </div>
        </section>

        <section className="grid gap-6 md:grid-cols-3" aria-label="Platform capabilities">
          {SUPPORTED_SERVICES.map(({ title, description, icon: Icon }) => (
            <Card key={title}>
              <CardHeader>
                <div className="bg-accent text-accent-foreground mb-2 flex h-10 w-10 items-center justify-center rounded-lg">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <CardTitle>{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
              </CardHeader>
              <CardContent>
                <span className="text-muted-foreground text-xs font-medium">
                  Scheduled in upcoming portal phases
                </span>
              </CardContent>
            </Card>
          ))}
        </section>
      </main>
    </div>
  );
}
