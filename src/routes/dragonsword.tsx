import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import DragonSword from "@/pages/DragonSword";

export const Route = createFileRoute("/dragonsword")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة DragonSword Awakening">
      <DragonSword />
    </ErrorBoundary>
  ),
});
