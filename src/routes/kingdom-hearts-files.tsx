import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import KingdomHeartsFiles from "@/pages/KingdomHeartsFiles";

export const Route = createFileRoute("/kingdom-hearts-files")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في مدير ملفات Kingdom Hearts">
      <KingdomHeartsFiles />
    </ErrorBoundary>
  ),
});
