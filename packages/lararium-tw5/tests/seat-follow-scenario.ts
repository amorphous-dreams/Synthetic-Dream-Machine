/**
 * seat-follow-scenario — one scenario both vessels run over their own pool class: a seat moves under a standing wiki, a read
 * wakes another without a mint, the herm stands past the cap with nobody asking, an open page keeps its wiki awake past the cap, and a rotated face stands a pool that keeps nothing the old face worked out.
 */
import { deterministicDocUrl } from "@lararium/mesh/deterministic-doc";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { wikiBagUri } from "@lararium/mesh/wiki-recipe";
import type { VesselIslandPoolCore } from "@lararium/mesh/vessel-island-pool-core-door";
import type { PortPolicy } from "@lararium/mesh/port-lease";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { makeVesselResidency } from "../src/vessel-residency-wiring.js";

const url = (name: string): string => deterministicDocUrl(`seat-follow-${name}`);

/** The island body: it wakes, answers each verb with the grants it stands on (a layer that joins widens them), and acks its teardown. `say` posts to the vessel. */
export const ISLAND_BODY = `(say) => { let grants = {}; return (m) => {
  if (m.type === "manifest") { grants = m.grants; say({ type: "ea", wikiUri: m.wikiUri }); }
  else if (m.type === "teardown") say({ type: "teardown:ack" });
  else if (m.type === "wiki:stand-again") { grants = { ...grants, ...m.gained }; say({ type: "wiki:verb-result", requestId: m.requestId, result: {} }); }
  else if (m.type === "wiki:place-verb") say({ type: "wiki:verb-result", requestId: m.requestId, result: { writeSlot: grants.writeSlot ?? "working", draft: grants.draftUrl ?? null } });
}; }`;

const portPolicy: PortPolicy = (binding) => ({ faceId: "face", actor: binding, edits: false, bags: [], admin: false });

export async function seatFollowScenario(makePool: (portPolicy: PortPolicy) => VesselIslandPoolCore) {
  const minted: string[] = [];
  /** One composition of the vessel under one worn face: a fresh pool, collector and cap, as a wear stands them. */
  const compose = (face: string, seat: { writeSlot?: "personal" }) => {
    const pool = makePool(portPolicy);
    let moved!: (slugs: readonly string[], left: readonly string[]) => void;
    const daemon = {
      resolveBinding: async (_f: string, _t: unknown, slug: string, opts?: { mint?: boolean }) => {
        const layer = `${face}/${slug}`;
        if (opts?.mint !== false && !minted.includes(layer)) minted.push(layer);
        const stands = minted.includes(layer);
        return { personalUrl: stands ? url(`${layer}/personal`) : null, draftUrl: stands ? url(`${layer}/draft`) : null, workingUrl: url("shared"), ...seat };
      },
      onEvictRequest: () => {}, onResidencyOp: () => {}, onWikiAlert: () => {}, onGrantedVerb: () => {}, daemonHandle: {}, onWikiSeatsMoved: (fn: typeof moved) => { moved = fn; },
    };
    const catalog = { tiddlers: Object.fromEntries(["garden", "notes", "orchard"].map((s) => [wikiBagUri(s), storedLarRecord(wikiBagUri(s), { text: url(s) }, "lararium-seed")])) } as unknown as LarDoc;
    const { wireToPool, residency } = makeVesselResidency(() => pool as never, { wikiActivationCap: 2, wikiHoldBudget: 1 }, { onUndeliverableAlert: () => {} });
    const cap = wireToPool({ daemon: daemon as never, pool: pool as never, coreHash: "c0", islandUrl: url("island"), catalogHandle: { doc: () => catalog, url: url("catalog") } as never });
    const ask = async (slug: string, need: "open" | "read" = "open") => {
      const live = await cap.ensureActive(slug, need);
      if (!live.ok) throw new Error(`${live.cause}: ${live.detail}`);
      return pool.placeWikiVerb(slug, { verb: "where", args: {}, requestedBy: "scenario" });
    };
    return { pool, residency, ask, seatMoves: () => { delete seat.writeSlot; moved(["garden"], []); } };
  };
  const first = compose("ada", { writeSlot: "personal" });
  const before = await first.ask("garden");
  first.seatMoves();
  const after = await first.ask("garden");
  const read = await first.ask("notes", "read");
  const mintedByRead = minted.includes("ada/notes");
  const opened = await first.ask("notes");
  // The cap holds two: a third wiki sends off the oldest, unless a page has it open.
  first.pool.placePort("garden", "page", { type: "port:open", portId: "p", wikiUri: "garden", actor: "page", width: "full", maxRecordBytes: 4096, maxBatchBytes: 8192 });
  await first.ask("orchard");
  // Which wikis stand, sorted: they wake side by side, so the pool's own order names no winner.
  const underAPage = first.pool.keptWikis().filter((id) => first.pool.has(id)).sort();
  first.pool.closePortBinding("page");
  await first.residency.sweepsSettled();
  const pageGone = first.pool.keptWikis().filter((id) => first.pool.has(id)).sort();
  await first.pool.disposeAll();
  const second = compose("bo", { writeSlot: "personal" });
  const keptAtRotation = second.pool.keptWikis();
  const rotated = await second.ask("garden");
  await second.pool.disposeAll();
  return { before, after, read, mintedByRead, opened, underAPage, pageGone, keptAtRotation, rotated };
}

export const SEAT_FOLLOW_ANSWERS = {
  before: { writeSlot: "personal", draft: url("ada/garden/draft") }, after: { writeSlot: "working", draft: url("ada/garden/draft") },
  read: { writeSlot: "working", draft: null }, mintedByRead: false, opened: { writeSlot: "working", draft: url("ada/notes/draft") },
  underAPage: ["garden", "herm", "notes", "orchard"], pageGone: ["herm", "notes", "orchard"], keptAtRotation: [], rotated: { writeSlot: "personal", draft: url("bo/garden/draft") },
};
