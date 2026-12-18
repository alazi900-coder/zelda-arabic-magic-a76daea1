import { createFileRoute } from "@tanstack/react-router";
import WilayViewer from "@/pages/WilayViewer";

export const Route = createFileRoute("/wilay")({
  component: WilayViewer,
});
