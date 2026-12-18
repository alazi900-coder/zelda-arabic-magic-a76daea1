import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import MetroidPrimeFont from "@/pages/MetroidPrimeFont";

export const Route = createFileRoute("/metroid-prime/font")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في عارض خطوط Metroid Prime">
      <MetroidPrimeFont />
    </ErrorBoundary>
  ),
});
