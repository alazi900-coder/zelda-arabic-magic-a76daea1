import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import Mother3 from "@/pages/Mother3";

export const Route = createFileRoute("/mother3")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة Mother 3">
      <Mother3 />
    </ErrorBoundary>
  ),
});
