import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import Risen3Fonts from "@/pages/Risen3Fonts";

export const Route = createFileRoute("/risen3/fonts")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة خطوط Risen 3">
      <Risen3Fonts />
    </ErrorBoundary>
  ),
});
