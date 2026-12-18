import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import KingdomHeartsImages from "@/pages/KingdomHeartsImages";

export const Route = createFileRoute("/kingdom-hearts-images")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة صور Kingdom Hearts">
      <KingdomHeartsImages />
    </ErrorBoundary>
  ),
});
