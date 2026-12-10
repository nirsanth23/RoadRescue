import { useQueryClient } from "@tanstack/react-query";
import React from "react";
import { useAuth } from "react-oidc-context";
import { AUTH_SESSION_QUERY_KEY, createRegistrationIntent, useAuthSession } from "./auth-api";
import {
  clearAuthBrowserState,
  saveRegistrationIntentToken,
  saveReturnToPath,
} from "./oidc-config";
import type { OnboardingRole } from "./types";

export function useRoadRescueAuth() {
  const oidc = useAuth();
  const queryClient = useQueryClient();
  const accessToken = oidc.isAuthenticated ? oidc.user?.access_token : undefined;
  const sessionQuery = useAuthSession(accessToken);
  const [sessionExpired, setSessionExpired] = React.useState(false);

  React.useEffect(() => {
    const handleExpired = () => setSessionExpired(true);
    const handleLoaded = () => setSessionExpired(false);

    oidc.events.addAccessTokenExpired(handleExpired);
    oidc.events.addSilentRenewError(handleExpired);
    oidc.events.addUserLoaded(handleLoaded);

    return () => {
      oidc.events.removeAccessTokenExpired(handleExpired);
      oidc.events.removeSilentRenewError(handleExpired);
      oidc.events.removeUserLoaded(handleLoaded);
    };
  }, [oidc.events]);

  const signIn = React.useCallback(
    async (returnTo?: string, loginHint?: string) => {
      if (returnTo) {
        saveReturnToPath(returnTo);
      }
      await oidc.signinRedirect(
        loginHint ? { extraQueryParams: { login_hint: loginHint } } : undefined,
      );
    },
    [oidc],
  );

  const startRegistration = React.useCallback(
    async (intent?: OnboardingRole) => {
      if (intent) {
        const issued = await createRegistrationIntent(intent);
        saveRegistrationIntentToken(issued.intentToken);
      }
      await oidc.signinRedirect({
        extraQueryParams: { prompt: "create" },
      });
    },
    [oidc],
  );

  const refreshTokens = React.useCallback(async () => {
    const user = await oidc.signinSilent();
    setSessionExpired(false);
    await queryClient.invalidateQueries({ queryKey: AUTH_SESSION_QUERY_KEY });
    return user;
  }, [oidc, queryClient]);

  const signOut = React.useCallback(async () => {
    clearAuthBrowserState();
    setSessionExpired(false);
    await oidc.signoutRedirect();
  }, [oidc]);

  return {
    oidc,
    accessToken,
    session: sessionQuery.data,
    isSessionLoading: oidc.isLoading || (oidc.isAuthenticated && sessionQuery.isLoading),
    sessionError: sessionQuery.error,
    refetchSession: sessionQuery.refetch,
    sessionExpired,
    signIn,
    startRegistration,
    refreshTokens,
    signOut,
  };
}
