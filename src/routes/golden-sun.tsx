import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import GoldenSun from "@/pages/GoldenSun";

export const Route = createFileRoute("/golden-sun")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة Golden Sun">
      <GoldenSun />
    </ErrorBoundary>
  ),
});
