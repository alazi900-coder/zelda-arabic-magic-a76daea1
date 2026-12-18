import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import MetroidPrimeImages from "@/pages/MetroidPrimeImages";

export const Route = createFileRoute("/metroid-prime/images")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة صور Metroid Prime">
      <MetroidPrimeImages />
    </ErrorBoundary>
  ),
});
