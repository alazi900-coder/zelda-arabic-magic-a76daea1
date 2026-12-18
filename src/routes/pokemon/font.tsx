import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import PokemonFont from "@/pages/PokemonFont";

export const Route = createFileRoute("/pokemon/font")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة خط Pokémon Ruby Destiny">
      <PokemonFont />
    </ErrorBoundary>
  ),
});
