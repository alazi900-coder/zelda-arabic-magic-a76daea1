import { createFileRoute } from "@tanstack/react-router";
import GameLibrary from "@/pages/GameLibrary";

export const Route = createFileRoute("/")({
  component: GameLibrary,
});
