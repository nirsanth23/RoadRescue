import React from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { AuthProvider } from "react-oidc-context";
import { BrowserRouter } from "react-router";
import { buildOidcConfig } from "@/features/auth/oidc-config";
import { ErrorBoundary } from "./error-boundary";
import { createQueryClient } from "./query-client";

export function AppProviders({ children }: React.PropsWithChildren) {
  const [queryClient] = React.useState(createQueryClient);
  const [oidcConfig] = React.useState(buildOidcConfig);

  return (
    <ErrorBoundary>
      <AuthProvider {...oidcConfig}>
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>{children}</BrowserRouter>
          {import.meta.env.DEV ? <ReactQueryDevtools initialIsOpen={false} /> : null}
        </QueryClientProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
