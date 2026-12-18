import Graph from "graphology";
import { assignComponentAwareGalaxyLayout } from "../src/v2/features/galaxy/galaxyLayout.ts";

// Run with Node 24 in frontend/. Timings exclude fixture construction and WebGL rendering.
for (const kind of ["connected", "pairs"]) {
  for (const count of [500, 1500, 3000]) {
    const g = new Graph({ type: "directed", multi: false });
    const groups = {};
    for (let i = 0; i < count; i++) {
      g.addNode(String(i));
      groups[i] = String(i % 9);
      if (i && (kind === "connected" || i % 2)) g.addEdge(String(i - 1), String(i));
      if (kind === "connected" && i > 8) g.addEdge(String(i - 9), String(i));
    }
    const times = [];
    for (let run = 0; run < 3; run++) {
      const start = performance.now();
      const span = assignComponentAwareGalaxyLayout(g, groups);
      times.push(Math.round(performance.now() - start));
      if (!Number.isFinite(span) || span <= 0) throw new Error("invalid span");
    }
    console.log(JSON.stringify({ kind, count, times, medianMs: [...times].sort((a,b) => a-b)[1] }));
  }
}
