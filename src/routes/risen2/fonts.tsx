import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import RisenFonts from "@/pages/RisenFonts";

export const Route = createFileRoute("/risen2/fonts")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة خطوط Risen 2">
      <RisenFonts />
    </ErrorBoundary>
  ),
});
