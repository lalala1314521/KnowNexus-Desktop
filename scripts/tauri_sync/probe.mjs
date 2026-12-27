// Bundled against the working tree. Only the handshake uses the test command.
import { desktopBridge as bridge } from "../../frontend/src/v2/lib/desktopBridge.ts";

const { core, event, window: windows } = window.__TAURI__;
const label = windows.getCurrentWindow().label;
const peer = label === "main" ? "workspace-sync" : "main";
const report = (phase, detail = "") =>
  core.invoke("record_probe", { phase, id: bridge.windowId, detail });
const fail = (error) => report("error", String(error));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const cases = [
  ["galaxy", "concept:星图"],
  ["sources", "organization:42"],
  ["spaces", "space:1"],
  ["notes", "action:undo"],
  ["boards", "board:1"],
  ["layouts", "layout:1"],
  ["ask", "session:1"],
  ["actions", "action:confirm"],
  ["all", undefined],
];

async function start() {
  if (bridge.runtime !== "tauri") throw Error("Expected Tauri");
  const received = [];
  const listen = () => bridge.window.onStateSync((message) => received.push(message));
  let expired = 0;
  const early = bridge.window.onStateSync(() => expired++);
  early();
  if (await early.ready !== false) throw Error("Disposed listener remained registered");
  let off = listen();
  if (!await off.ready) throw Error("Failed to bind state sync");
  const stop = bridge.window.onStateSync(() => expired++);
  stop();
  await event.listen("probe-start", async ({ payload: [phase, ids] }) => {
    try {
      const peerId = ids[peer + ":ready"];
      const prefix = phase + ":" + label + ":";
      for (const [domain, key] of cases) {
        bridge.window.emitStateSync(domain, key && prefix + key);
      }
      for (let n = 0; n < 200 && received.length < cases.length; n++) await sleep(20);
      await sleep(150);
      const batch = received.splice(0);
      for (const [domain, key] of cases) {
        const entity = key && phase + ":" + peer + ":" + key;
        const matches = batch.filter((m) => m.domain === domain && m.entityId === entity &&
          m.sourceWindowId === peerId && m.ts > 0);
        if (matches.length !== 1 || expired || batch.length !== cases.length) {
          throw Error(JSON.stringify({ phase, domain, expired, batch }));
        }
      }
      off();
      if (phase === "ready") {
        off = listen();
        if (!await off.ready) throw Error("Failed to rebind state sync");
      }
      await report(phase === "ready" ? "rebound" : "done", JSON.stringify(batch));
    } catch (err) { await fail(err); }
  });
  await report("ready");
}
start().catch(fail);
