// Local worker shim — runs @lararium/browser's daemon-island body. keyhive WASM instantiates first
// (worker-boot.ts), then the island chain; wrapped in run().catch (NOT top-level await) so a
// rejection surfaces as a logged error, raised to the vessel, instead of a silent module-eval failure.
import { registerWorkerErrorRelay, initKeyhiveWasm } from "./worker-boot.js";
import { answerOpfsRelease } from "@lararium/browser/opfs-hold";

registerWorkerErrorRelay("daemon-worker");
// A reset asks this worker to let go of the origin's files before the page ends it; the first listener answers (`opfs-hold`).
answerOpfsRelease(self as unknown as Parameters<typeof answerOpfsRelease>[0]);
const trace = (phase: string, detail?: string): void => {
  if (new URL(self.location.href).searchParams.get("c4trace") !== "1") return;
  self.postMessage({ __laresC4BootTrace: phase, ...(detail ? { detail } : {}) });
};

const run = async (): Promise<void> => {
  trace("worker:entry");
  trace("worker:wasm-start");
  await initKeyhiveWasm();
  trace("worker:wasm-ready");
  trace("worker:kernel-import-start");
  await import("@lararium/browser/browser-daemon-island");
  trace("worker:kernel-imported");
};
void run().catch((e) => {
  const detail = e instanceof Error ? e.stack ?? e.message : String(e);
  trace("worker:startup-error", detail);
  console.error("[daemon-worker] run-threw", detail);
  // The vessel hears a worker's error event and no rejection: raised here, its boot ends by name and the page offers the retry.
  self.reportError(e);
});
