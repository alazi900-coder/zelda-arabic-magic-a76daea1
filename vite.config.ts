// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import path from "path";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/supabase/vite";

/**
 * LumenTale reads Unity MonoBehaviour string tables only. unityfs-js imports an
 * image-decoder worker at module load time even when no texture is requested;
 * Vitest and Vite dev reject that worker's non-module default export. Keeping
 * the binding inert avoids the optional image path while preserving the parser.
 */
function unityFsTextTablesOnly() {
  const inertWorkerId = "\0unityfs-text-tables-only-worker";
  return {
    name: "unityfs-text-tables-only",
    enforce: "pre" as const,
    resolveId(source: string, importer?: string) {
      if (
        source === "./textureDecoder.worker.js?worker&inline" &&
        importer?.includes("decoders/drivers/TextureDecoderPool.js")
      ) {
        return inertWorkerId;
      }
      return null;
    },
    load(id: string) {
      if (id === inertWorkerId) return "export default undefined;";
      return null;
    },
  };
}

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    plugins: [unityFsTextTablesOnly(), mcpPlugin()],
    resolve: {
      // Use the checked-in, verified UnityFS source so the LumenTale writer
      // always includes the LZ4HC/header fixes.
      alias: [
        {
          find: /^unityfs-js$/,
          replacement: path.resolve(__dirname, "./src/lib/vendor/unityfs-js/index.js"),
        },
        {
          find: /^unityfs-js\/(.*)$/,
          replacement: path.resolve(__dirname, "./src/lib/vendor/unityfs-js/$1"),
        },
      ],
    },
    worker: { format: "es" },
  },
});
