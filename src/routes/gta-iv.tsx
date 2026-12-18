import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import GtaIV from "@/pages/GtaIV";

export const Route = createFileRoute("/gta-iv")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في فاحص GTA IV">
      <GtaIV />
    </ErrorBoundary>
  ),
});
