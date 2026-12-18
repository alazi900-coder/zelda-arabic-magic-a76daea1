import { createFileRoute } from "@tanstack/react-router";
import ErrorBoundary from "@/components/ErrorBoundary";
import MajorasMaskLogo from "@/pages/MajorasMaskLogo";

export const Route = createFileRoute("/majoras-mask-logo")({
  component: () => (
    <ErrorBoundary fallbackTitle="خطأ في أداة شعار Majora's Mask 3D">
      <MajorasMaskLogo />
    </ErrorBoundary>
  ),
});
