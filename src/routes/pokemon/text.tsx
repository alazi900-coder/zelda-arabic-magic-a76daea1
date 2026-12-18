import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import PokemonText from "@/pages/PokemonText";

export const Route = createFileRoute("/pokemon/text")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة نصوص Pokémon Ruby Destiny">
      <PokemonText />
    </ErrorBoundary>
  ),
});
