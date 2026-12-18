import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import PhTranslate from "@/pages/PhTranslate";

export const Route = createFileRoute("/ph-translate")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في مسار ترجمة Phantom Hourglass">
      <PhTranslate />
    </ErrorBoundary>
  ),
});
