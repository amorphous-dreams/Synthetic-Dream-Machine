/**
 * two-faces-daemon.worker — the page's daemon worker body (lararium-web `workers/daemon.worker.ts`) as the test runner serves it:
 * the keyhive WASM instantiates first, then the daemon island loads from this package's source; a startup fault posts to the vessel.
 */
import "./two-faces-daemon-shim.js";
import { answerOpfsRelease } from "../../src/opfs-hold.js";

answerOpfsRelease(self as unknown as Parameters<typeof answerOpfsRelease>[0]);
void (async () => {
  (await import("@lararium/keyhive")).ensureKeyhiveWasm();
  await import("../../src/browser-daemon-island.js");
})().catch((e: unknown) => self.postMessage({ __laresC4BootTrace: "worker:startup-error", detail: e instanceof Error ? e.stack ?? e.message : String(e) }));
