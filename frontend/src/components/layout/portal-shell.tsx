import React from "react";
import { KeyRound, LogOut, Menu, ShieldCheck, X } from "lucide-react";
import { Link, useLocation } from "react-router";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useRoadRescueAuth } from "@/features/auth/use-roadrescue-auth";
import { BrandLogo } from "./brand-logo";

export interface PortalNavItem {
  label: string;
  to: string;
  badge?: string;
  active?: boolean;
}

export function PortalShell({
  portalTitle,
  roleLabel,
  navItems,
  maxWidthClass = "max-w-5xl",
  children,
}: React.PropsWithChildren<{
  portalTitle: string;
  roleLabel: string;
  navItems: PortalNavItem[];
  maxWidthClass?: string;
}>) {
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const { pathname } = useLocation();
  const { session, sessionExpired, signIn, signOut } = useRoadRescueAuth();

  const navContent = (
    <nav className="space-y-1" aria-label={`${portalTitle} navigation`}>
      {navItems.map((item) => {
        const isActive = item.active ?? pathname === item.to;
        return (
          <Link
            key={item.label}
            to={item.to}
            onClick={() => setMobileNavOpen(false)}
            className={`flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              isActive
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            <span>{item.label}</span>
            {item.badge ? (
              <Badge variant="outline" className="text-[10px]">
                {item.badge}
              </Badge>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-50/70 lg:flex">
      <aside className="bg-card border-border hidden w-64 shrink-0 flex-col border-r lg:flex">
        <div className="border-b px-5 py-4">
          <BrandLogo compact />
        </div>
        <div className="flex-1 space-y-6 p-4">
          <div className="space-y-1 px-2">
            <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
              Active Portal
            </p>
            <p className="text-foreground text-sm font-semibold">{portalTitle}</p>
            <Badge variant="secondary">{roleLabel}</Badge>
          </div>
          {navContent}
        </div>
        <div className="border-t p-4 text-xs">
          <p className="text-foreground truncate font-medium">{session?.fullName}</p>
          <p className="text-muted-foreground truncate">{session?.email}</p>
          <div className="mt-3 flex flex-col gap-2">
            <Link
              to="/forgot-password"
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-xs font-medium"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              Update Password
            </Link>
            <Button variant="outline" size="sm" onClick={() => void signOut()}>
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </Button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="bg-card border-border flex items-center justify-between border-b px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="border-border inline-flex h-9 w-9 items-center justify-center rounded-md border lg:hidden"
              aria-label="Toggle portal menu"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((prev) => !prev)}
            >
              {mobileNavOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <div>
              <h1 className="text-foreground text-base font-semibold sm:text-lg">{portalTitle}</h1>
              <p className="text-muted-foreground text-xs">
                Verified OIDC Session &bull; {roleLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {session?.emailVerified ? (
              <Badge variant="success" className="hidden sm:inline-flex">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Verified Email
              </Badge>
            ) : null}
            <Button
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => void signOut()}
            >
              Sign out
            </Button>
          </div>
        </header>

        {mobileNavOpen ? <div className="bg-card border-b p-4 lg:hidden">{navContent}</div> : null}

        <main className={`mx-auto w-full ${maxWidthClass} flex-1 space-y-6 p-4 sm:p-6`}>
          {sessionExpired ? (
            <Alert variant="warning">
              <AlertTitle>Session expired</AlertTitle>
              <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                <span>Your access token has expired. Sign in again to continue securely.</span>
                <Button size="sm" onClick={() => void signIn(window.location.pathname)}>
                  Refresh Sign In
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}
          {children}
        </main>
      </div>
    </div>
  );
}
