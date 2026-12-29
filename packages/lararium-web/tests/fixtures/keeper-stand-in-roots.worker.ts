/** keeper-stand-in-roots.worker — the page's keeper with stand-in roots: a dev-served bundle carries no closure for the page's own
 *  worker to verify. It listens before its chain evaluates, as the page's worker does, so no door handed early gets lost. */
import type { CeremonyAsk } from "../../src/ceremony-protocol.js";

const standing = Promise.all([import("@lararium/browser/keeper"), import("../../src/workers/ceremony-door.js")])
  .then(([{ standBrowserKeeper }, { readCeremonyRoute }]) => standBrowserKeeper({ readRoute: (ask, port) => readCeremonyRoute(ask as CeremonyAsk, port) }));
self.addEventListener("message", (event: MessageEvent) => {
  const [port] = event.ports;
  if ((event.data as { t?: unknown } | null)?.t === "vessel" && port) void standing.then((keeper) => { keeper.serve(port, { image: "c".repeat(64), floor: "f".repeat(64) }); });
});
