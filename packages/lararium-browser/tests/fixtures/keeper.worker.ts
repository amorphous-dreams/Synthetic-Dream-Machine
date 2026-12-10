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
const keeper = standBrowserKeeper({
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
  if ((event.data as { t?: unknown } | null)?.t === "vessel" && port) keeper.serve(port);
});
scope.postMessage({ type: "ready" });
