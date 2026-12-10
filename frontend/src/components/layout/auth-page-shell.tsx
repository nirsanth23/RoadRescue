import React from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";
import { BrandLogo } from "./brand-logo";

export function AuthPageShell({
  title,
  description,
  maxWidthClass = "max-w-lg",
  children,
}: React.PropsWithChildren<{
  title: string;
  description: string;
  maxWidthClass?: string;
}>) {
  return (
    <div className="min-h-screen bg-slate-50/70 px-4 py-8 sm:px-6 sm:py-12">
      <div className={`mx-auto ${maxWidthClass} space-y-6`}>
        <header className="flex items-center justify-between">
          <BrandLogo />
          <Link
            to="/"
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring inline-flex items-center gap-1.5 rounded-sm text-xs font-medium focus-visible:ring-2 focus-visible:outline-none"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Home
          </Link>
        </header>

        <main className="bg-card border-border rounded-xl border p-6 shadow-xs sm:p-8">
          <div className="mb-6 space-y-1.5">
            <h1 className="text-foreground text-2xl font-bold tracking-tight">{title}</h1>
            <p className="text-muted-foreground text-sm">{description}</p>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
