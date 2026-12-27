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

const REACT_VENDOR_PACKAGES = new Set([
  "react",
  "react-dom",
  "scheduler",
  "react-router",
  "react-router-dom",
]);

const GRAPHOLOGY_VENDOR_PACKAGES = new Set([
  "graphology",
  "mnemonist",
  "obliterator",
  "pandemonium",
  "events",
]);

const XYFLOW_SUPPORT_PACKAGES = new Set(["classcat"]);

export function resolveNodeModulePackage(id: string): string | null {
  const normalized = id.replace(/\\/g, "/");
  const marker = "/node_modules/";
  const idx = normalized.lastIndexOf(marker);
  if (idx === -1) return null;
  const rest = normalized.slice(idx + marker.length);
  const parts = rest.split("/");
  if (parts[0]?.startsWith("@") && parts.length >= 2) {
    return `${parts[0]}/${parts[1]}`;
  }
  return parts[0] || null;
}

export function resolveManualChunk(id: string): string | undefined {
  const pkg = resolveNodeModulePackage(id);
  if (!pkg) return undefined;
  if (REACT_VENDOR_PACKAGES.has(pkg)) return "vendor-react";
  if (pkg.startsWith("@tanstack/")) return "vendor-query";
  if (pkg === "sigma" || pkg.startsWith("@sigma/")) return "vendor-sigma";
  if (GRAPHOLOGY_VENDOR_PACKAGES.has(pkg) || pkg.startsWith("graphology-")) {
    return "vendor-graphology";
  }
  // A worker URL is a tiny asset reference. Putting it in the PDF runtime
  // chunk would make the viewer import the entire parser synchronously.
  if (pkg === "pdfjs-dist") return id.includes("?worker") ? undefined : "vendor-pdfjs";
  if (pkg.startsWith("@xyflow/") || pkg.startsWith("d3-") || XYFLOW_SUPPORT_PACKAGES.has(pkg)) {
    return "vendor-xyflow";
  }
  return undefined;
}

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
        manualChunks: resolveManualChunk,
      },
    },
  },
});
