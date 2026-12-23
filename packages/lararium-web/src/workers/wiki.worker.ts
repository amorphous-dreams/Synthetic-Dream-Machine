// Local worker shim — runs @lararium/browser's wiki-worker body. Vite cannot resolve a worker URL
// that points INTO a dependency package (vitejs/vite#10837); this first-party entry the bundler
// statically sees is the cure. Same keyhive-WASM-first sequence as daemon.worker (worker-boot.ts),
// same run().catch so a rejection surfaces instead of a silent module-eval failure.
import { registerWorkerErrorRelay, initKeyhiveWasm } from "./worker-boot.js";
import { answerOpfsRelease } from "@lararium/browser/opfs-hold";

registerWorkerErrorRelay("wiki-worker");
// A reset asks this worker to let go of the origin's files before the page ends it; the first listener answers (`opfs-hold`).
answerOpfsRelease(self as unknown as Parameters<typeof answerOpfsRelease>[0]);

const run = async (): Promise<void> => {
  await initKeyhiveWasm();
  await import("@lararium/browser/browser-wiki-worker");
};
void run().catch((e) => {
  console.error("[wiki-worker] run-threw", e instanceof Error ? e.stack : String(e));
  self.reportError(e);   // the vessel hears a worker's error event and no rejection (`daemon.worker`)
});
