/**
 * fenced-port — A PAGE'S PORT ON AN ISLAND WHOSE STORE HOLDS MORE THAN THE PAGE MAY READ (the daemon's own wiki, beside the secret home).
 *
 * The record port reads its island's whole store. Here it stands unchanged over that island with `CompositeStore.viewOver` in the
 * store's place, so its snapshot, its changes, its loads and its writes all meet the shown bags alone. The bags get read at the first
 * open and serve every page, since one face stands worn at a time. The moment the reach they were read under turns, the view ends and
 * each page hears `island-restarted`; the open it answers with reads the bags anew.
 */
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { onRepoReach } from "@lararium/mesh/repo-wear";
import { mkPortAnswer, mkPortReset, readPortVesselMsg, type PortMsg_Lease, type PortVesselToIslandMsg } from "@lararium/mesh/record-port";
import type { WikiGrant } from "@lararium/mesh/island-protocol";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { FLOOR_BAG, placedFloorOf, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import type { IslandCap } from "./island-caps.js";
import type { IslandContext } from "./island-context.js";
import { hasPortLease } from "./record-port-lease.js";

/** What a page may see here now, the layers of it a save may land in, the face it saves as, and whether that face's reach still stands. */
export interface PortShown { readonly bags: readonly string[]; readonly writes: readonly string[]; readonly face: string | null; readonly stands: () => boolean }

/** These asks run on the engine's own wiki, past any view of the store. The page's own engine answers them over what it holds. */
const ENGINE_ASKS: ReadonlySet<string> = new Set(["filter", "render", "invoke", "verb", "call"]);

/**
 * The bags a grant shows a page: each one the worn face itself reads, and the public canon, which every visitor carries already and
 * nobody has to grant. The place's own yes shows nothing, since no page reads as the place. The daemon document stays out even where
 * the face reads it: it holds the vessel's own state (its bag ledger among it) and no page of anyone's.
 */
export function pageBagsOf(grant: WikiGrant): string[] {
  const canon = new Set<string>([FLOOR_BAG, ...placedFloorOf(grant.wiki)]);
  return Object.keys(grant.place.bags).filter((bag) => bag !== DAEMON_BAG_ID && (canon.has(bag) || grant.face?.bags[bag]?.read.ok === true));
}

/** The layers a page's save may land in, each by the worn face's own yes: the wiki's drafts, the face's own view (its palette, its folds) and the working layer. */
export function pageWritesOf(grant: WikiGrant): string[] {
  return (["draft", "personal", "working"] as const).map((kind) => wikiSlotUri(grant.wiki, kind)).filter((bag) => grant.face?.bags[bag]?.edit.ok === true);
}

export function hasFencedPort(shownTo: (ctx: IslandContext) => Promise<PortShown>): IslandCap {
  type Seat = { readonly port: IslandCap; readonly ctx: IslandContext; readonly stands: () => boolean; readonly end: () => void };
  // The vessel sends a lease once and again only as it changes, so the leases outlive each view.
  const leases = new Map<string, PortMsg_Lease>(), pages = new Set<string>();
  let seat: Seat | null = null, turns: Promise<void> = Promise.resolve(), closed = false;

  /** Null where the reach turned during the read of the shown bags. */
  const stand = async (ctx: IslandContext): Promise<Seat | null> => {
    const shown = await shownTo(ctx);
    if (!shown.stands()) return null;
    const { view, end } = ctx.composite.viewOver(shown.bags);
    const fenced = Object.create(ctx, { composite: { value: view, enumerable: true } }) as IslandContext;
    const look = (): void => { if (!shown.stands()) throw new VerbRefusal("face-changed", "face-changed: the face this page saved under turned before its save landed"); };
    const port = hasPortLease({ mayLand: (bag) => {
      if (shown.face === null || !shown.writes.includes(bag)) throw new VerbRefusal("bag-not-granted", `bag-not-granted: a page saves nothing in ${bag} here`);
      return { face: shown.face, fence: { look, took: () => {} } };
    } }), leave = await port.onEa?.(fenced);
    for (const lease of leases.values()) port.onSignal!(lease.type, lease, fenced);
    return { port, ctx: fenced, stands: shown.stands, end: () => { void leave?.(); end(); } };
  };
  const reset = (ctx: IslandContext, portId: string, reason: "island-restarted" | "open-failed" = "island-restarted"): void => { ctx.post(mkPortReset({ portId, reason })); };
  const turned = (ctx: IslandContext): void => {
    if (!seat || seat.stands()) return;
    seat.end(); seat = null;
    for (const portId of [...pages]) { pages.delete(portId); reset(ctx, portId); }
  };
  const take = async (msg: PortVesselToIslandMsg, ctx: IslandContext): Promise<void> => {
    if (closed) return;
    turned(ctx);
    if (msg.type === "port:open") {
      try { seat ??= await stand(ctx); }
      catch (fault) { console.warn(`[fenced-port] no page opens here: ${fault instanceof Error ? fault.message : String(fault)}`); reset(ctx, msg.portId, "open-failed"); return; }
      if (closed || !seat?.stands()) { reset(ctx, msg.portId); turned(ctx); return; }
      pages.add(msg.portId);
    }
    if (msg.type === "port:close" || msg.type === "port:gone") pages.delete(msg.portId);
    if (msg.type === "port:ask" && ENGINE_ASKS.has(msg.kind)) {
      ctx.post(mkPortAnswer({ portId: msg.portId, askId: msg.askId, status: "refused", reason: "ask-runs-past-the-fence" }));
      return;
    }
    seat?.port.onSignal!(msg.type, msg, seat.ctx);
  };

  return {
    name: "fenced-port",
    onEa(ctx) {
      const unhear = ctx.repo ? onRepoReach(ctx.repo, () => { turned(ctx); }) : () => {};
      return () => { closed = true; unhear(); seat?.end(); seat = null; pages.clear(); };
    },
    onSignal(type, raw, ctx) {
      if (type === "cas:arrived") { if (seat?.stands()) seat.port.onSignal!(type, raw, seat.ctx); return false; }
      if (!type.startsWith("port:")) return false;
      const msg = readPortVesselMsg(raw);
      if (!msg || msg.type !== type || (msg.type === "port:open" && msg.wikiUri !== ctx.wikiUri)) return false;
      if (msg.type === "port:lease") leases.set(msg.portId, msg);
      if (msg.type === "port:close" || msg.type === "port:gone") leases.delete(msg.portId);
      // One line for every page's messages: an open waits on the bags, and what follows it waits behind it.
      turns = turns.then(() => take(msg, ctx)).catch((fault: unknown) => { console.error("[fenced-port] a page's message failed", fault); });
      return true;
    },
  };
}
