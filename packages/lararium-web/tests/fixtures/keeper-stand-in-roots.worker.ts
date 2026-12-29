/** keeper-stand-in-roots.worker — the page's keeper with stand-in roots: a dev-served bundle carries no closure for the page's own worker to verify. */
import { standBrowserKeeper } from "@lararium/browser/keeper";
import { readCeremonyRoute } from "../../src/workers/ceremony-door.js";
import type { CeremonyAsk } from "../../src/ceremony-protocol.js";

const keeper = standBrowserKeeper({ readRoute: (ask, port) => readCeremonyRoute(ask as CeremonyAsk, port) });
self.addEventListener("message", (event: MessageEvent) => {
  const [port] = event.ports;
  if ((event.data as { t?: unknown } | null)?.t === "vessel" && port) keeper.serve(port, { image: "c".repeat(64), floor: "f".repeat(64) });
});
