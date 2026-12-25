import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function omitUnusedBuildSourceMaps(): Plugin {
  return {
    name: "knownexus:omit-unused-build-source-maps",
    apply: "build",
    config: {
      order: "post",
      handler(config) {
        const builds = [config.build, ...Object.values(config.environments ?? {}).map((environment) => environment.build)];
        const sourceMapsRequested = builds.some((build) => {
          const outputs = build?.rollupOptions?.output;
          const outputMapsRequested = (Array.isArray(outputs) ? outputs : [outputs]).some((output) => output?.sourcemap);
          return Boolean(build?.sourcemap || outputMapsRequested);
        });
        if (sourceMapsRequested || config.esbuild === false || config.esbuild?.sourcemap !== undefined) return;

        // Vite's esbuild transforms otherwise create maps even when no build map is emitted.
        return { esbuild: { sourcemap: false } };
      },
    },
  };
}

const nodeEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;

export default defineConfig({
  plugins: [react(), tailwindcss(), omitUnusedBuildSourceMaps()],
  base: "/static/app/",
  server: {
    port: 5173,
    proxy: { "/api": nodeEnv?.VITE_API_TARGET || "http://127.0.0.1:8000" },
  },
  build: {
    outDir: "../app/web/static/app",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (
            /[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/.test(id)
          ) {
            return "vendor-react";
          }
          if (/[\\/]node_modules[\\/]@tanstack[\\/]/.test(id)) {
            return "vendor-query";
          }
          return undefined;
        },
      },
    },
  },
});
