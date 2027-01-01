// The keeper's serve loop, one body for both keeper entries (lar:///ha.ka.ba/lararium/browser/browser-custody):
// `keeper.worker.ts` (a dedicated worker, one page's keeper) and `keeper.shared-worker.ts` (a shared worker, one keeper for the
// origin's tabs). A SCOPE names one page's end: the dedicated worker's `self`, or one tab's connect port. One keeper
// (`@lararium/browser/keeper`) stands per thread however many scopes attach, so every page reaches the keys that thread holds.
// The page hands its scope one act door per vessel worker it builds (`vessel`). Doors that arrive while the keeper's chain
// evaluates wait in order; a chain that fails to evaluate says so on the error relay, and each waiting door closes.
// A ceremony's port the vessel hands on reaches this thread unread: the keeper sends the ask and decodes the answer here
// (`readCeremonyRoute`), so no route ever reaches a vessel thread.
// THE HAND DOOR: the page alone (never a vessel) posts `hand` with a reply port: `status` reads the keeper, `lock` closes faces in
// two phases or locks the whole place. A hand that arrives before the keeper stands waits in order with the doors.
import { readCeremonyRoute } from "./ceremony-door.js";
import type { CeremonyAsk } from "../ceremony-protocol.js";
import type { WardWorkerSpawn } from "@lararium/browser/page-ward";
import { readServedBundle, readServedFloor } from "@lararium/browser/bundle-closure";
import { readKeptBuild } from "../kept-build.js";

/** One page's end of the keeper's thread. */
export interface KeeperScope {
  postMessage(message: unknown): void;
  addEventListener(type: "message", listener: (event: MessageEvent) => void): void;
}

type Hand = (verb: string, args: unknown, reply: MessagePort) => void;
type Door = { readonly port: MessagePort; readonly mounted: string | null };

/** The floor's reader loads at the first ask, never beside this file's own imports: a scope must listen before any chain evaluates, or
 *  the door its page hands it early gets lost. */
const readFloorAtAsk = (manifest: string) => import("@lararium/browser/rested-floor").then(({ readRestedFloor }) => readRestedFloor(manifest));

/** Stand the thread's one keeper; answers the attach of one page's scope. `spawnWard` starts a ward act's worker where this scope offers none. */
export function standKeeperDoors({ spawnWard }: { readonly spawnWard?: WardWorkerSpawn } = {}): (scope: KeeperScope) => void {
  const standing = import("@lararium/browser/keeper").then(({ standBrowserKeeper }) =>
    standBrowserKeeper({ readBuild: readKeptBuild, readFloor: readFloorAtAsk, readRoute: (ask, port) => readCeremonyRoute(ask as CeremonyAsk, port), ...(spawnWard ? { spawnWard } : {}) }));
  standing.catch((e: unknown) => console.error("[keeper-worker] run-threw", e instanceof Error ? e.stack ?? e.message : String(e)));

  return (scope) => {
    // THE KEEPER READS THE BUNDLE ITSELF (pulama-browser K5): the closure record the build wrote, every file it names re-hashed on
    // this thread, before it serves any door of this scope. Each scope reads afresh, so each page's vessel worker loads from the
    // cache the bytes this read verified. The image it answers gates every hello (`@lararium/browser/keeper`); the page hears the
    // reading (`bundle`) and builds its vessel worker only after it. A closure that fails to verify names no image, and every
    // vessel stands at its floor.
    // THE FLOOR, admission's second root: the page names the floor its vessel MOUNTS beside each door (`mounted`), and that floor
    // binds. The floor the origin's seed names, read here beside the closure, counts as an offer; it binds only where the page
    // names none (a first arrival mounts the seed). The gate admits a hello only where the image and the bound floor both stand
    // admitted.
    const bundle = Promise.all([readServedBundle({ origin: self.location.origin }), readServedFloor({ origin: self.location.origin })]).then(([read, floor]) => {
      scope.postMessage({
        t: "bundle",
        ...(read.ok ? { image: read.image, files: read.files } : { image: null, reading: read.reading, why: read.why }),
        ...(floor.ok ? { floor: floor.floor } : { floor: null, floorReading: floor.reading, floorWhy: floor.why }),
      });
      return { image: read.ok ? read.image : null, floor: floor.ok ? floor.floor : null };
    });

    const waiting: Door[] = [];
    const waitingHands: Array<[string, unknown, MessagePort]> = [];
    let serve: ((door: Door) => void) | null = null;
    let hand: Hand | null = null;
    scope.addEventListener("message", (event: MessageEvent) => {
      const port = event.ports[0];
      const data = event.data as { t?: unknown; verb?: unknown; args?: unknown; mounted?: unknown } | null;
      // THE RESET ENDS THIS THREAD, and every key it holds with it: a page that loads afterwards builds another keeper.
      if (data?.t === "end") { self.close(); return; }
      if (!port) return;
      if (data?.t === "hand" && typeof data.verb === "string") { if (hand) hand(data.verb, data.args, port); else waitingHands.push([data.verb, data.args, port]); return; }
      if (data?.t !== "vessel") return;
      const door: Door = { port, mounted: typeof data.mounted === "string" ? data.mounted : null };
      if (serve) serve(door); else waiting.push(door);
    });

    void Promise.all([standing, bundle]).then(([keeper, served]) => {
      serve = ({ port, mounted }) => keeper.serve(port, { image: served.image, floor: mounted ?? served.floor });
      hand = (verb, args, reply) => {
        keeper.hand(verb as Parameters<typeof keeper.hand>[0], (args ?? {}) as Parameters<typeof keeper.hand>[1]).then(
          (v) => { reply.postMessage({ ok: true, v }); reply.close(); },
          (e: unknown) => { reply.postMessage({ ok: false, reading: (e as { reading?: unknown } | null)?.reading ?? "error", message: e instanceof Error ? e.message : String(e) }); reply.close(); });
      };
      for (const door of waiting.splice(0)) serve(door);
      for (const [verb, args, reply] of waitingHands.splice(0)) hand(verb, args, reply);
    }, () => {
      for (const { port } of waiting.splice(0)) port.close();
      for (const [, , reply] of waitingHands.splice(0)) { reply.postMessage({ ok: false, reading: "pulama-keeper-left", message: "the keeper's chain did not evaluate" }); reply.close(); }
    });
  };
}
