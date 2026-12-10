import { Route, Routes } from "react-router";
import { LandingPage } from "@/features/system/pages/landing-page";
import { NotFoundPage } from "@/features/system/pages/not-found-page";

export function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
