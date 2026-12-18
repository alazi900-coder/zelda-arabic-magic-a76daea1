import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import InazumaImages from "@/pages/InazumaImages";

export const Route = createFileRoute("/inazuma/images")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة صور Inazuma Eleven">
      <InazumaImages />
    </ErrorBoundary>
  ),
});
