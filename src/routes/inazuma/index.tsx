import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import Inazuma from "@/pages/Inazuma";

export const Route = createFileRoute("/inazuma/")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة Inazuma Eleven">
      <Inazuma />
    </ErrorBoundary>
  ),
});
