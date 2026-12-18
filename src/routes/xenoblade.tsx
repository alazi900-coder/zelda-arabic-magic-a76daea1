import { createFileRoute } from "@tanstack/react-router";
import Xenoblade from "@/pages/Xenoblade";

export const Route = createFileRoute("/xenoblade")({
  component: Xenoblade,
});
