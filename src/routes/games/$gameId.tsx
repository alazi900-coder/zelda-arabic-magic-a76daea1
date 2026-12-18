import { createFileRoute } from "@tanstack/react-router";
import GameWorkspace from "@/pages/GameWorkspace";

export const Route = createFileRoute("/games/$gameId")({
  component: GameWorkspace,
});
