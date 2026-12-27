import { computeLayout, type LayoutInput } from "./galaxyLayout";

self.onmessage = (event: MessageEvent<LayoutInput>) => {
  const result = computeLayout(event.data);
  self.postMessage(result, { transfer: [result.positions.buffer, result.scores.buffer, result.degrees.buffer] });
};
