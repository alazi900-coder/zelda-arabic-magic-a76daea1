import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import XenobladeProcess from "@/pages/XenobladeProcess";

export const Route = createFileRoute("/process")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في المعالجة">
      <XenobladeProcess />
    </ErrorBoundary>
  ),
});
