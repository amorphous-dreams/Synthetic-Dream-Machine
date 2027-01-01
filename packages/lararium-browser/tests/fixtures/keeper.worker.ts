/**
 * keeper.worker — the browser keeper on a worker thread of its own, as the page stands it beside the vessel worker: each act door
 * the test hands it (`vessel`) reaches the one keeper this thread holds, so a re-dial after a vessel's restart finds its keys.
 */
import { standBrowserKeeper } from "../../src/browser-keeper-host.js";

const scope = globalThis as unknown as {
  addEventListener(type: "message", callback: (event: MessageEvent) => void): void;
  postMessage(message: unknown): void;
};
// A STAND-IN CEREMONY CODEC: the ask goes down the port and the answer's passphrase comes back; the page's own codec
// (`lararium-web` readCeremonyRoute) decodes transferred bytes the same way, here.
const cleared = new Set<string>();
const keeper = standBrowserKeeper({
  // A STAND-IN SHELF OF KEPT BUILDS: one whole, one whose files read as another build's, and nothing else kept.
  // A build of `ef…` reads whole once and then stands gone, as one this browser cleared.
  readBuild: async (image) => image.startsWith("ab".repeat(8)) || (image.startsWith("ef") && !cleared.has(image) && cleared.add(image)) ? { ok: true, image, files: 1 }
    : image === "cd".repeat(32) ? { ok: true, image: "ef".repeat(32), files: 1 }
    : { ok: false, reading: "bundle-closure-absent", why: "no such build rests here" },
  // A STAND-IN SHELF OF FLOORS: one manifest rests here, and no other.
  readFloor: async (manifest) => manifest === "d1".repeat(32) ? { ok: true } : { ok: false, why: "no such manifest rests here" },
  readRoute: (ask, port) => new Promise((resolve) => {
    port.onmessage = (e: MessageEvent) => {
      const said = (e.data as { passphrase?: unknown } | null)?.passphrase;
      port.close();
      resolve(typeof said === "string" ? { kind: "passphrase", passphrase: said } : null);
    };
    port.postMessage(ask);
  }),
});
scope.addEventListener("message", (event: MessageEvent) => {
  const port = event.ports[0];
  const data = event.data as { t?: unknown; verb?: unknown; args?: unknown; image?: unknown; floor?: unknown } | null;
  // THE DOOR'S ROOTS (image, served floor) ride beside it here; the page's keeper worker binds the ones it read itself.
  if (data?.t === "vessel" && port) keeper.serve(port, { image: typeof data.image === "string" ? data.image : null, floor: typeof data.floor === "string" ? data.floor : null });
  // THE HAND DOOR, as the page's keeper worker serves it: one verb, its answer or its refusal by reading, on the reply port.
  if (data?.t === "hand" && typeof data.verb === "string" && port) {
    keeper.hand(data.verb as Parameters<typeof keeper.hand>[0], (data.args ?? {}) as Parameters<typeof keeper.hand>[1]).then(
      (v) => { port.postMessage({ ok: true, v }); port.close(); },
      (e: unknown) => { port.postMessage({ ok: false, reading: (e as { reading?: unknown } | null)?.reading ?? "error" }); port.close(); });
  }
});
scope.postMessage({ type: "ready" });
