import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import KingdomHeartsBBS from "@/pages/KingdomHeartsBBS";

export const Route = createFileRoute("/kingdom-hearts-bbs")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة Kingdom Hearts">
      <KingdomHeartsBBS />
    </ErrorBoundary>
  ),
});
