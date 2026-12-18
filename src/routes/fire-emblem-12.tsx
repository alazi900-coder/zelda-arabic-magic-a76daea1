import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import FireEmblem12 from "@/pages/FireEmblem12";

export const Route = createFileRoute("/fire-emblem-12")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في فاحص Fire Emblem 12">
      <FireEmblem12 />
    </ErrorBoundary>
  ),
});
