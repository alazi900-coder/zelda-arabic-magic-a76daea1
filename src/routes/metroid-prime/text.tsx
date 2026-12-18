import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import MetroidPrimeText from "@/pages/MetroidPrimeText";

export const Route = createFileRoute("/metroid-prime/text")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة نصوص Metroid Prime">
      <MetroidPrimeText />
    </ErrorBoundary>
  ),
});
