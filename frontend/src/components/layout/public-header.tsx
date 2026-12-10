import React from "react";
import { Menu, X } from "lucide-react";
import { Link } from "react-router";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useRoadRescueAuth } from "@/features/auth/use-roadrescue-auth";
import { resolvePostAuthDestination } from "@/features/auth/types";
import { useBackendHealth } from "@/features/system/api/health-api";
import { BrandLogo } from "./brand-logo";

export function PublicHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const { oidc, session, signIn, signOut } = useRoadRescueAuth();
  const { data: healthData, isLoading: healthLoading, isError: healthError } = useBackendHealth();

  const statusBadge = healthLoading ? (
    <Badge variant="secondary" data-testid="backend-health-badge">
      Checking API...
    </Badge>
  ) : healthError || healthData?.status !== "UP" ? (
    <Badge variant="destructive" data-testid="backend-health-badge">
      API Unavailable
    </Badge>
  ) : (
    <Badge variant="success" data-testid="backend-health-badge">
      API Status: {healthData.status}
    </Badge>
  );

  const portalPath = session ? resolvePostAuthDestination(session) : "/onboarding";

  return (
    <header className="bg-card/95 border-b backdrop-blur-xs">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <BrandLogo />

        <nav className="hidden items-center gap-6 md:flex" aria-label="Primary navigation">
          <a
            href="#services"
            className="text-muted-foreground hover:text-foreground text-sm font-medium transition-colors"
          >
            Services
          </a>
          <a
            href="#vehicles"
            className="text-muted-foreground hover:text-foreground text-sm font-medium transition-colors"
          >
            Vehicle Coverage
          </a>
          <a
            href="#portals"
            className="text-muted-foreground hover:text-foreground text-sm font-medium transition-colors"
          >
            For Providers
          </a>
          <Link
            to="/register"
            className="text-muted-foreground hover:text-foreground text-sm font-medium transition-colors"
          >
            Onboarding
          </Link>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {statusBadge}
          {oidc.isAuthenticated ? (
            <>
              <Link
                to={portalPath}
                className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex h-9 items-center justify-center rounded-md px-4 text-sm font-medium shadow-xs transition-colors"
              >
                Open Workspace
              </Link>
              <Button variant="outline" size="sm" onClick={() => void signOut()}>
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={() => void signIn()}>
                Sign in
              </Button>
              <Link
                to="/register"
                className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex h-9 items-center justify-center rounded-md px-4 text-sm font-medium shadow-xs transition-colors"
              >
                Register
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="border-border inline-flex h-9 w-9 items-center justify-center rounded-md border md:hidden"
          aria-expanded={mobileMenuOpen}
          aria-label="Toggle navigation menu"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          {mobileMenuOpen ? (
            <X className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Menu className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileMenuOpen ? (
        <div className="bg-card border-t px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            {statusBadge}
            <a
              href="#services"
              className="text-foreground text-sm font-medium"
              onClick={() => setMobileMenuOpen(false)}
            >
              Services
            </a>
            <a
              href="#vehicles"
              className="text-foreground text-sm font-medium"
              onClick={() => setMobileMenuOpen(false)}
            >
              Vehicle Coverage
            </a>
            <a
              href="#portals"
              className="text-foreground text-sm font-medium"
              onClick={() => setMobileMenuOpen(false)}
            >
              For Providers
            </a>
            <div className="flex flex-col gap-2 pt-2">
              {oidc.isAuthenticated ? (
                <>
                  <Link
                    to={portalPath}
                    onClick={() => setMobileMenuOpen(false)}
                    className="bg-primary text-primary-foreground inline-flex h-9 items-center justify-center rounded-md px-4 text-sm font-medium"
                  >
                    Open Workspace
                  </Link>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void signOut();
                    }}
                  >
                    Sign out
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void signIn();
                    }}
                  >
                    Sign in
                  </Button>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="bg-primary text-primary-foreground inline-flex h-9 items-center justify-center rounded-md px-4 text-sm font-medium"
                  >
                    Register
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
