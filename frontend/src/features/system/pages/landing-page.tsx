import {
  ArrowRight,
  CheckCircle2,
  Fuel,
  Lock,
  ShieldCheck,
  Truck,
  UserCheck,
  Wrench,
} from "lucide-react";
import { Link } from "react-router";
import { PublicHeader } from "@/components/layout/public-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useRoadRescueAuth } from "@/features/auth/use-roadrescue-auth";
import { resolvePostAuthDestination } from "@/features/auth/types";

const CORE_SERVICES = [
  {
    title: "Roadside Mechanics",
    description:
      "Connect with independent mechanics or registered garages for battery, tyre, electrical, and engine diagnostics.",
    highlights: ["Mobile & workshop support", "Itemised repair quotes"],
    icon: Wrench,
  },
  {
    title: "Towing & Recovery",
    description:
      "Match verified flatbed, wheel-lift, and heavy recovery trucks suited to your vehicle category and distance.",
    highlights: ["Verified commercial licences", "Vehicle-class matched capacity"],
    icon: Truck,
  },
  {
    title: "Emergency Fuel Delivery",
    description:
      "Request emergency petrol or diesel delivery from licensed individual fuel couriers or partner fuel stations.",
    highlights: ["Petrol & diesel options", "Permit-verified delivery"],
    icon: Fuel,
  },
] as const;

const VEHICLE_CATEGORIES = [
  { name: "Motorcycles", detail: "Two-wheel roadside repairs & fuel" },
  { name: "Three-Wheelers", detail: "Dedicated commuter & commercial support" },
  { name: "Cars", detail: "Sedan, hatchback, hybrid & SUV recovery" },
  { name: "Minivans", detail: "Passenger van towing & on-site assistance" },
] as const;

const SECURITY_TRUST_PILLARS = [
  {
    title: "OIDC + PKCE Authentication",
    description:
      "Credentials are handled exclusively by Keycloak using Authorization Code Flow with PKCE (S256).",
    icon: Lock,
  },
  {
    title: "Email Verification Enforced",
    description:
      "Drivers and service providers must verify their email before completing onboarding or accessing portals.",
    icon: CheckCircle2,
  },
  {
    title: "Admin-Verified Service Providers",
    description:
      "Independent providers and businesses undergo identity and licence checks before accepting requests.",
    icon: UserCheck,
  },
] as const;

export function LandingPage() {
  const { oidc, session, signIn, startRegistration } = useRoadRescueAuth();
  const activeDestination = session ? resolvePostAuthDestination(session) : "/onboarding";

  return (
    <div className="bg-background min-h-screen">
      <PublicHeader />

      <main>
        <section className="border-b bg-slate-50/70">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20">
            <div className="space-y-6 lg:col-span-7">
              <Badge variant="outline">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Verified Roadside Assistance &amp; Fuel Dispatch
              </Badge>

              <h1 className="text-foreground text-3xl font-bold tracking-tight sm:text-5xl">
                Location-Based Roadside Vehicle Assistance &amp; Emergency Fuel Delivery
              </h1>

              <p className="text-muted-foreground max-w-2xl text-base leading-relaxed sm:text-lg">
                RoadRescue connects stranded motorists across motorcycles, three-wheelers, cars, and
                minivans with verified mechanics, towing operators, and licensed emergency fuel
                suppliers through one unified platform.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {oidc.isAuthenticated ? (
                  <Link
                    to={activeDestination}
                    className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex h-10 items-center justify-center gap-2 rounded-md px-6 text-sm font-medium shadow-xs transition-colors"
                  >
                    Continue to Workspace
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                ) : (
                  <>
                    <Button size="lg" onClick={() => void startRegistration("CUSTOMER")}>
                      Register as Driver
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Link
                      to="/register"
                      className="border-border bg-background hover:bg-accent hover:text-accent-foreground inline-flex h-10 items-center justify-center rounded-md border px-6 text-sm font-medium transition-colors"
                    >
                      Join as Service Provider
                    </Link>
                    <Button variant="ghost" size="lg" onClick={() => void signIn()}>
                      Sign in
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div className="lg:col-span-5">
              <Card className="border-slate-200 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-lg">How RoadRescue Accounts Work</CardTitle>
                  <CardDescription>
                    Secure identity setup for drivers, independent providers, and businesses.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-start gap-3">
                    <span className="bg-primary/10 text-primary flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                      1
                    </span>
                    <div>
                      <p className="text-sm font-medium">Create credentials in Keycloak</p>
                      <p className="text-muted-foreground text-xs">
                        Passwords are never collected or stored in the React or Spring Boot tiers.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="bg-primary/10 text-primary flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                      2
                    </span>
                    <div>
                      <p className="text-sm font-medium">Verify your email address</p>
                      <p className="text-muted-foreground text-xs">
                        Confirm ownership of your email before submitting profile or licence
                        details.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="bg-primary/10 text-primary flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                      3
                    </span>
                    <div>
                      <p className="text-sm font-medium">Complete role-specific onboarding</p>
                      <p className="text-muted-foreground text-xs">
                        Drivers gain instant portal access; mechanics, towing operators, and fuel
                        suppliers enter admin licence review.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        <section id="services" className="mx-auto max-w-6xl space-y-6 px-4 py-14 sm:px-6">
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight">Core Roadside Capabilities</h2>
            <p className="text-muted-foreground max-w-2xl text-sm">
              Dedicated workflows built for rapid roadside troubleshooting, transparent quotes, and
              verified provider dispatch.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {CORE_SERVICES.map(({ title, description, highlights, icon: Icon }) => (
              <Card key={title}>
                <CardHeader>
                  <div className="bg-accent text-accent-foreground mb-2 flex h-10 w-10 items-center justify-center rounded-lg">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <CardTitle className="text-lg">{title}</CardTitle>
                  <CardDescription>{description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="text-muted-foreground space-y-1.5 text-xs">
                    {highlights.map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <CheckCircle2
                          className="text-primary h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section id="vehicles" className="border-y bg-slate-50/60">
          <div className="mx-auto max-w-6xl space-y-6 px-4 py-12 sm:px-6">
            <div className="space-y-1">
              <h2 className="text-xl font-semibold tracking-tight">Supported Vehicle Categories</h2>
              <p className="text-muted-foreground text-sm">
                Provider capabilities and vehicle compatibility are modeled explicitly across all
                four supported categories.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {VEHICLE_CATEGORIES.map((category) => (
                <div
                  key={category.name}
                  className="bg-card border-border rounded-lg border p-4 shadow-2xs"
                >
                  <p className="text-sm font-semibold">{category.name}</p>
                  <p className="text-muted-foreground mt-1 text-xs">{category.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="portals" className="mx-auto max-w-6xl space-y-8 px-4 py-14 sm:px-6">
          <div className="grid gap-6 md:grid-cols-3">
            {SECURITY_TRUST_PILLARS.map(({ title, description, icon: Icon }) => (
              <div key={title} className="space-y-2">
                <div className="bg-primary/10 text-primary flex h-9 w-9 items-center justify-center rounded-lg">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="text-base font-semibold">{title}</h3>
                <p className="text-muted-foreground text-sm">{description}</p>
              </div>
            ))}
          </div>

          <Card className="border-slate-200 bg-slate-900 text-slate-50">
            <CardContent className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center sm:p-8">
              <div className="space-y-1">
                <h2 className="text-xl font-semibold tracking-tight">
                  Ready to set up your RoadRescue account?
                </h2>
                <p className="text-sm text-slate-300">
                  Register as a vehicle owner or apply as an independent mechanic, towing operator,
                  or fuel supplier.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/register"
                  className="inline-flex h-10 items-center justify-center rounded-md bg-white px-5 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-100"
                >
                  Choose Account Type
                </Link>
                <Link
                  to="/forgot-password"
                  className="inline-flex h-10 items-center justify-center rounded-md border border-slate-700 px-4 text-sm font-medium text-slate-100 transition-colors hover:bg-slate-800"
                >
                  Reset Password
                </Link>
              </div>
            </CardContent>
          </Card>
        </section>
      </main>

      <footer className="border-t bg-slate-50">
        <div className="text-muted-foreground mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs sm:flex-row sm:px-6">
          <p>RoadRescue Platform — Modular Monolith &amp; OIDC PKCE Architecture</p>
          <div className="flex items-center gap-4">
            <Link to="/login" className="hover:text-foreground">
              Sign in
            </Link>
            <Link to="/register" className="hover:text-foreground">
              Register
            </Link>
            <Link to="/forgot-password" className="hover:text-foreground">
              Forgot Password
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
