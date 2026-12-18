import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import PhLogo from "@/pages/PhLogo";

export const Route = createFileRoute("/ph-logo")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة شعار Phantom Hourglass">
      <PhLogo />
    </ErrorBoundary>
  ),
});
