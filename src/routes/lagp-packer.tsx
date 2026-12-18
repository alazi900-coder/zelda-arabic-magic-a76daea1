import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import LagpPacker from "@/pages/LagpPacker";

export const Route = createFileRoute("/lagp-packer")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة LAGP">
      <LagpPacker />
    </ErrorBoundary>
  ),
});
