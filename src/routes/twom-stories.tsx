import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import TwomStories from "@/pages/TwomStories";

export const Route = createFileRoute("/twom-stories")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة This War of Mine: Stories">
      <TwomStories />
    </ErrorBoundary>
  ),
});
