import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import MetroidPrime from "@/pages/MetroidPrime";

export const Route = createFileRoute("/metroid-prime/")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في صفحة Metroid Prime">
      <MetroidPrime />
    </ErrorBoundary>
  ),
});
