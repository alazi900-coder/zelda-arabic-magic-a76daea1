import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import KingdomHeartsFont from "@/pages/KingdomHeartsFont";

export const Route = createFileRoute("/kingdom-hearts-font")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة خط Kingdom Hearts">
      <KingdomHeartsFont />
    </ErrorBoundary>
  ),
});
