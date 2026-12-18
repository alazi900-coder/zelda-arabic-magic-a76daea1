import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import PlatinumText from "@/pages/PlatinumText";

export const Route = createFileRoute("/platinum/text")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة نصوص Pokémon Platinum">
      <PlatinumText />
    </ErrorBoundary>
  ),
});
