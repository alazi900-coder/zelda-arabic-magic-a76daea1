import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import SteinsGatePSP from "@/pages/SteinsGatePSP";

export const Route = createFileRoute("/steins-gate-psp")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة Steins;Gate PSP">
      <SteinsGatePSP />
    </ErrorBoundary>
  ),
});
