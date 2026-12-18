import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import LumenTale from "@/pages/LumenTale";

export const Route = createFileRoute("/lumentale")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة LumenTale">
      <LumenTale />
    </ErrorBoundary>
  ),
});
