import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import Black2Text from "@/pages/Black2Text";

export const Route = createFileRoute("/platinum/black2")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في محرر Pokémon Black 2">
      <Black2Text />
    </ErrorBoundary>
  ),
});
