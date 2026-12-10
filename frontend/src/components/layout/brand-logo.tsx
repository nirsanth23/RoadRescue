import { CarFront } from "lucide-react";
import { Link } from "react-router";
import { cn } from "@/lib/utils";

export function BrandLogo({
  to = "/",
  compact = false,
  className,
}: {
  to?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link to={to} className={cn("inline-flex items-center gap-2.5 focus:outline-none", className)}>
      <span className="bg-primary text-primary-foreground flex h-9 w-9 shrink-0 items-center justify-center rounded-lg shadow-xs">
        <CarFront className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="flex flex-col text-left">
        <span className="text-foreground text-base leading-tight font-semibold tracking-tight">
          RoadRescue
        </span>
        {!compact ? (
          <span className="text-muted-foreground hidden text-xs leading-tight sm:inline">
            Roadside Assistance &amp; Fuel Delivery
          </span>
        ) : null}
      </span>
    </Link>
  );
}
