import { createFileRoute } from "@tanstack/react-router";
import Risen from "@/pages/Risen";

export const Route = createFileRoute("/risen/")({
  component: Risen,
});
