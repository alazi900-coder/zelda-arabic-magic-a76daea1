import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import GtaSa from "@/pages/GtaSa";

export const Route = createFileRoute("/gta-sa")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة GTA San Andreas">
      <GtaSa />
    </ErrorBoundary>
  ),
});
