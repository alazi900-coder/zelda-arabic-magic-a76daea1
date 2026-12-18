import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import RisenProcess from "@/pages/RisenProcess";

export const Route = createFileRoute("/risen/process")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في معالجة Risen">
      <RisenProcess />
    </ErrorBoundary>
  ),
});
