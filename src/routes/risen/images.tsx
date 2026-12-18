import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import RisenImages from "@/pages/RisenImages";

export const Route = createFileRoute("/risen/images")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة صور Risen">
      <RisenImages />
    </ErrorBoundary>
  ),
});
