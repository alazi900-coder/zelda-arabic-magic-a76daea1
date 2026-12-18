import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import Crashlands from "@/pages/Crashlands";

export const Route = createFileRoute("/crashlands")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة Crashlands">
      <Crashlands />
    </ErrorBoundary>
  ),
});
