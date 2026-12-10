import { Route, Routes } from "react-router";
import { ProtectedRoute, RoleRoute } from "@/features/auth/components/protected-route";
import { AuthCallbackPage } from "@/features/auth/pages/auth-callback-page";
import { ForgotPasswordPage } from "@/features/auth/pages/forgot-password-page";
import { LoginPage } from "@/features/auth/pages/login-page";
import { OnboardingPage } from "@/features/auth/pages/onboarding-page";
import { ProviderApprovalStatusPage } from "@/features/auth/pages/provider-approval-status-page";
import { RegisterSelectionPage } from "@/features/auth/pages/register-selection-page";
import { UnauthorizedPage } from "@/features/auth/pages/unauthorized-page";
import { VerifyEmailPage } from "@/features/auth/pages/verify-email-page";
import {
  AdminPortalPage,
  CustomerPortalPage,
  FuelPortalPage,
  MechanicPortalPage,
  TowingPortalPage,
} from "@/features/portals/pages/portal-dashboards";
import { LandingPage } from "@/features/system/pages/landing-page";
import { NotFoundPage } from "@/features/system/pages/not-found-page";

export function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterSelectionPage />} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/provider/approval-status" element={<ProviderApprovalStatusPage />} />

        <Route element={<RoleRoute allowedRole="ADMIN" />}>
          <Route path="/admin" element={<AdminPortalPage />} />
        </Route>

        <Route element={<RoleRoute allowedRole="CUSTOMER" />}>
          <Route path="/customer" element={<CustomerPortalPage />} />
        </Route>

        <Route element={<RoleRoute allowedRole="MECHANIC" requireApprovedProvider />}>
          <Route path="/mechanic" element={<MechanicPortalPage />} />
        </Route>

        <Route element={<RoleRoute allowedRole="TOWING_PROVIDER" requireApprovedProvider />}>
          <Route path="/towing" element={<TowingPortalPage />} />
        </Route>

        <Route element={<RoleRoute allowedRole="FUEL_SUPPLIER" requireApprovedProvider />}>
          <Route path="/fuel" element={<FuelPortalPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
