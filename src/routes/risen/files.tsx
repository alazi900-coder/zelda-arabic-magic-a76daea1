import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import RisenFileManager from "@/pages/RisenFileManager";

export const Route = createFileRoute("/risen/files")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في مدير ملفات Risen">
      <RisenFileManager />
    </ErrorBoundary>
  ),
});
