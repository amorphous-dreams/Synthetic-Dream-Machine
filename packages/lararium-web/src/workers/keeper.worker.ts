// The keeper worker's entry (lar:///ha.ka.ba/lararium/browser/browser-custody): the browser's keeper stands here, beside the
// vessel worker and never nested in it, so the store's keys outlive a vessel worker the page rebuilds. The page hands this
// worker one act door per vessel worker it builds (`vessel`); every door reaches the one keeper this thread holds
// (`@lararium/browser/keeper`). Its life ends with the page's. Doors that arrive while the keeper's chain evaluates wait in
// order; a chain that fails to evaluate says so on the error relay, and each waiting door closes.
import { registerWorkerErrorRelay } from "./worker-boot.js";

registerWorkerErrorRelay("keeper-worker");

const waiting: MessagePort[] = [];
let serve: ((port: MessagePort) => void) | null = null;
self.addEventListener("message", (event: MessageEvent) => {
  const port = event.ports[0];
  if ((event.data as { t?: unknown } | null)?.t !== "vessel" || !port) return;
  if (serve) serve(port); else waiting.push(port);
});

void import("@lararium/browser/keeper").then(({ standBrowserKeeper }) => {
  const keeper = standBrowserKeeper();
  serve = (port) => keeper.serve(port);
  for (const port of waiting.splice(0)) keeper.serve(port);
}, (e: unknown) => {
  console.error("[keeper-worker] run-threw", e instanceof Error ? e.stack ?? e.message : String(e));
  for (const port of waiting.splice(0)) port.close();
});
