import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import Editor from "@/pages/Editor";

export const Route = createFileRoute("/editor")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في المحرر">
      <Editor />
    </ErrorBoundary>
  ),
});
