// The keeper worker's entry (lar:///ha.ka.ba/lararium/browser/browser-custody): the browser's keeper stands here, beside the
// vessel worker and never nested in it, so the store's keys outlive a vessel worker the page rebuilds. The page hands this
// worker one act door per vessel worker it builds (`vessel`); every door reaches the one keeper this thread holds
// (`@lararium/browser/keeper`). Its life ends with the page's. Doors that arrive while the keeper's chain evaluates wait in
// order; a chain that fails to evaluate says so on the error relay, and each waiting door closes.
// A ceremony's port the vessel hands on reaches this thread unread: the keeper sends the ask and decodes the answer here
// (`readCeremonyRoute`), so no route ever reaches a vessel thread.
// THE HAND DOOR: the page alone (never a vessel) posts `hand` with a reply port: `status` reads the keeper, `lock` closes faces in
// two phases or locks the whole place. A hand that arrives before the keeper stands waits in order with the doors.
import { registerWorkerErrorRelay } from "./worker-boot.js";
import { readCeremonyRoute } from "./ceremony-door.js";
import type { CeremonyAsk } from "../ceremony-protocol.js";

registerWorkerErrorRelay("keeper-worker");

type Hand = (verb: string, args: unknown, reply: MessagePort) => void;
const waiting: MessagePort[] = [];
const waitingHands: Array<[string, unknown, MessagePort]> = [];
let serve: ((port: MessagePort) => void) | null = null;
let hand: Hand | null = null;
self.addEventListener("message", (event: MessageEvent) => {
  const port = event.ports[0];
  const data = event.data as { t?: unknown; verb?: unknown; args?: unknown } | null;
  if (!port) return;
  if (data?.t === "hand" && typeof data.verb === "string") { if (hand) hand(data.verb, data.args, port); else waitingHands.push([data.verb, data.args, port]); return; }
  if (data?.t !== "vessel") return;
  if (serve) serve(port); else waiting.push(port);
});

void import("@lararium/browser/keeper").then(({ standBrowserKeeper }) => {
  const keeper = standBrowserKeeper({ readRoute: (ask, port) => readCeremonyRoute(ask as CeremonyAsk, port) });
  serve = (port) => keeper.serve(port);
  hand = (verb, args, reply) => {
    keeper.hand(verb as Parameters<typeof keeper.hand>[0], (args ?? {}) as Parameters<typeof keeper.hand>[1]).then(
      (v) => { reply.postMessage({ ok: true, v }); reply.close(); },
      (e: unknown) => { reply.postMessage({ ok: false, reading: (e as { reading?: unknown } | null)?.reading ?? "error", message: e instanceof Error ? e.message : String(e) }); reply.close(); });
  };
  for (const port of waiting.splice(0)) keeper.serve(port);
  for (const [verb, args, reply] of waitingHands.splice(0)) hand(verb, args, reply);
}, (e: unknown) => {
  console.error("[keeper-worker] run-threw", e instanceof Error ? e.stack ?? e.message : String(e));
  for (const port of waiting.splice(0)) port.close();
  for (const [, , reply] of waitingHands.splice(0)) { reply.postMessage({ ok: false, reading: "pulama-keeper-left", message: "the keeper's chain did not evaluate" }); reply.close(); }
});
