import { createFileRoute } from "@tanstack/react-router";
import ModPackager from "@/pages/ModPackager";

export const Route = createFileRoute("/mod-packager")({
  component: ModPackager,
});
