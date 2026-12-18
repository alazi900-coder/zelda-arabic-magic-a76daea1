import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import PokemonUnbreakableTies from "@/pages/PokemonUnbreakableTies";

export const Route = createFileRoute("/pokemon-unbreakable-ties")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في نصوص Pokémon Unbreakable Ties">
      <PokemonUnbreakableTies />
    </ErrorBoundary>
  ),
});
