import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import NinthDawnRemake from "@/pages/NinthDawnRemake";

export const Route = createFileRoute("/ninth-dawn-remake")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة 9th Dawn Remake">
      <NinthDawnRemake />
    </ErrorBoundary>
  ),
});
