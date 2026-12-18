import { createFileRoute } from "@tanstack/react-router";
import PwaStatus from "@/pages/PwaStatus";

export const Route = createFileRoute("/pwa-status")({
  component: PwaStatus,
});
