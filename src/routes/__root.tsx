import { useEffect, Suspense, forwardRef } from "react";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import {
  ClientOnly,
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  Scripts,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import ErrorBoundary from "@/components/ErrorBoundary";
import UpdateBanner from "@/components/UpdateBanner";
import NotFound from "@/pages/NotFound";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import appCss from "../styles.css?url";

const TITLE = "اداة تعريب Xenoblade Chronicles  and risen 1 and 2";
const DESCRIPTION = "أداة لتعريب ملفات لعبة Xenoblade Chronicles 3 تلقائياً - معالجة النصوص العربية وإعادة تصدير الملفات";
const OG_IMAGE = "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/f6abdfa1-a8dc-42a1-aefa-84e7ad3ae257/id-preview-f9389b73--ae81de18-2d61-430d-aa24-885b04c84a6b.lovable.app-1771475599166.png";
const FONTS_URL = "https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;900&family=Tajawal:wght@400;500;700&display=swap";

// ported from index.html: stale service-worker cleanup + app-version drift check
const VERSION_CHECK_SCRIPT = "    // Aggressive stale-content cleanup + hard version check.\n    // This app is NOT a PWA anymore. Old service workers or the browser's\n    // HTTP cache can serve stale HTML/JS. We:\n    //  1) Unregister any lingering SW + clear Cache Storage.\n    //  2) Fetch the current index.html with no-store and compare its\n    //     <meta name=\"app-version\"> against ours. If different → hard reload\n    //     with a cache-busting query so the browser must re-fetch chunks.\n    (function () {\n      var CURRENT = document.querySelector('meta[name=\"app-version\"]');\n      var CURRENT_VERSION = CURRENT ? CURRENT.getAttribute('content') : null;\n\n      function bustReload() {\n        try { sessionStorage.setItem('__ver_busted__', '1'); } catch (e) {}\n        var u = new URL(location.href);\n        u.searchParams.set('_v', Date.now().toString(36));\n        location.replace(u.toString());\n      }\n\n      // 1) Kill any leftover service worker + caches.\n      try {\n        if ('serviceWorker' in navigator) {\n          navigator.serviceWorker.getRegistrations().then(function (regs) {\n            if (!regs.length) return;\n            var hadController = !!navigator.serviceWorker.controller;\n            Promise.allSettled(regs.map(function (r) { return r.unregister(); })).then(function () {\n              if ('caches' in window) {\n                caches.keys().then(function (names) {\n                  Promise.allSettled(names.map(function (n) { return caches.delete(n); })).then(function () {\n                    if (hadController && !sessionStorage.getItem('__sw_cleaned__')) {\n                      sessionStorage.setItem('__sw_cleaned__', '1');\n                      bustReload();\n                    }\n                  });\n                });\n              } else if (hadController && !sessionStorage.getItem('__sw_cleaned__')) {\n                sessionStorage.setItem('__sw_cleaned__', '1');\n                bustReload();\n              }\n            });\n          }).catch(function () {});\n        }\n      } catch (e) {}\n\n      // 2) Version drift check against the server (bypasses HTTP cache).\n      try {\n        if (CURRENT_VERSION && !sessionStorage.getItem('__ver_checked__')) {\n          sessionStorage.setItem('__ver_checked__', '1');\n          fetch('/?_=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' })\n            .then(function (r) { return r.ok ? r.text() : null; })\n            .then(function (html) {\n              if (!html) return;\n              var m = html.match(/name=[\"']app-version[\"']\\s+content=[\"']([^\"']+)[\"']/i);\n              var serverVer = m ? m[1] : null;\n              if (serverVer && serverVer !== CURRENT_VERSION && !sessionStorage.getItem('__ver_busted__')) {\n                console.warn('[version-check] stale version', CURRENT_VERSION, '→', serverVer, '— reloading');\n                bustReload();\n              } else {\n                // Reset busted flag once we're on the fresh version.\n                if (serverVer === CURRENT_VERSION) sessionStorage.removeItem('__ver_busted__');\n              }\n            })\n            .catch(function () {});\n        }\n        // Allow re-check on tab focus.\n        document.addEventListener('visibilitychange', function () {\n          if (document.visibilityState === 'visible') {\n            sessionStorage.removeItem('__ver_checked__');\n          }\n        });\n      } catch (e) {}\n    })();\n  ";

const PageLoader = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>((props, ref) => (
  <div ref={ref} className="min-h-screen flex items-center justify-center bg-background" {...props}>
    <Loader2 className="w-8 h-8 animate-spin text-primary" />
  </div>
));
PageLoader.displayName = "PageLoader";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content:
          "width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover",
      },
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { name: "app-version", content: "2.25.11" },
      { name: "theme-color", content: "#0f2617" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "تعريب XC3" },
      { property: "og:type", content: "website" },
      { property: "og:image", content: OG_IMAGE },
      { name: "twitter:image", content: OG_IMAGE },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:title", content: TITLE },
      { name: "twitter:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { name: "twitter:description", content: DESCRIPTION },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/pwa-icon-192.png" },
      { rel: "icon", type: "image/png", href: "/pwa-icon-192.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: FONTS_URL },
    ],
    scripts: [{ children: VERSION_CHECK_SCRIPT }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFound,
  errorComponent: RootError,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" style={{ overflowX: "hidden" }} suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <div id="root">{children}</div>
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <Toaster />
          <Sonner />
          <UpdateBanner />
          <ErrorBoundary fallbackTitle="حدث خطأ في التطبيق">
            {/* The tools read files, IndexedDB and localStorage while rendering, so pages render in the browser only. */}
            <ClientOnly fallback={<PageLoader />}>
              <Suspense fallback={<PageLoader />}>
                <Outlet />
              </Suspense>
            </ClientOnly>
          </ErrorBoundary>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

function RootError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  useEffect(() => {
    console.error(error);
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-8 text-center text-foreground">
      <h1 className="text-2xl font-bold">This page didn't load</h1>
      <p className="text-sm text-muted-foreground">تعذّر تحميل هذه الصفحة. حاول مرة أخرى.</p>
      <div className="flex gap-3">
        <button
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className="rounded-lg bg-primary px-6 py-2 text-primary-foreground hover:bg-primary/90"
        >
          Try again
        </button>
        <a href="/" className="rounded-lg border border-border px-6 py-2 hover:bg-muted">
          Go home
        </a>
      </div>
    </div>
  );
}
