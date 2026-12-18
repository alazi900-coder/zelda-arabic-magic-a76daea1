import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import Pokemon from "@/pages/Pokemon";

export const Route = createFileRoute("/pokemon/")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في صفحة Pokémon Ruby Destiny">
      <Pokemon />
    </ErrorBoundary>
  ),
});
