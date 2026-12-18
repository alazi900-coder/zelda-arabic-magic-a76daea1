import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import FranBow from "@/pages/FranBow";

export const Route = createFileRoute("/fran-bow")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة Fran Bow">
      <FranBow />
    </ErrorBoundary>
  ),
});
