/**
 * cabal-realm-verbs — FEED a realm, and READ who feeds it, over the sovereign daemon doc.
 *
 * A cabal-realm lives by being fed. Members roll a per-realm LEASE EPOCH — one slot per writer under the
 * daemon bag — and the realm's liveness reads off that max-register. `realm-feed` rolls this writer's own
 * slot (the offering); `realm-clock` reads every slot back and reports who feeds and how deep.
 *
 * ONE WRITER, ONE SLOT. A writer touches only the slot it owns, so two members feeding concurrently never
 * clobber each other and the effective epoch never moves backward. That is the whole reason the lease rides a
 * slot-map rather than a scalar: a bare counter would let a concurrent write DROP a higher value, un-staling
 * grants the roll was meant to stale.
 *
 * THE CLOCK SURFACES, IT NEVER JUDGES. `realm-clock` hands back per-maintainer standing, the spread, and the
 * leading-set size as raw numbers, and emits no "captured" verdict — what spread counts as capture stays the
 * operator's calibration, and mechanizing it here would recreate the root the realm exists without. It also
 * reports a LOCAL SIGHTING: a maintainer whose roll has not synced reads as absent, and a realm nobody here
 * has synced reads as unfed. Under no-global-now those two generate identically.
 *
 * WHOSE HAND FEEDS. The writer rides as the face's leaf key at the realm's Nexus — a FACE feeds a realm, not a
 * device, so adding vessels never inflates a standing. The feed binds that writer to the presenter through the
 * face→leaf bond (`face-leaf-bond`): the presenting face's atom and the leaf both signed one image naming this realm,
 * so a face feeds as its own leaf and no other. Only an ask that arrived local (a session, the vessel's own channel)
 * presents a face here; a synced summons names a presenter it cannot back, so it feeds nothing. A human running
 * several of their own faces at one realm reads as the Sybil-of-one the plane already prices socially, never in crypto.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/cabal-realm
 */

import {
  realmLeaseSlotsFromBoard,
  realmFeedWrite,
  realmFeedSlotValue,
  cabalRealmMaintenanceProvenance,
} from "@lararium/mesh/cabal-realm-clock";
import { readFaceLeafBond, readRealmFeedAsk } from "@lararium/mesh/face-leaf-bond";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { CONTROL_HOME_ID } from "@lararium/mesh/lar-uris";
import { defaultCryptoProvider, sha256Hex } from "@lararium/mesh/crypto";
import { type LarTiddlerStore, type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { storedRecord } from "@lararium/mesh/stored-record";
import { type StoredTiddlers } from "@lararium/mesh/stored-value";
import type { VerbReactor } from "./verb-dispatcher.js";

/** Resolve a read+write store over the daemon doc — where the per-writer lease slots live. */
export type ResolveDaemonStore = () => Promise<LarTiddlerStore>;

export interface CabalRealmVerbOptions {
  readonly resolveStore: ResolveDaemonStore;
}

/**
 * THE FEED'S DEVICE-LOCAL RECEIPTS (K20): `<control home>/ledger/realm-feed/<requestId>`, in the vessel's control document,
 * which no peer syncs and no mirror names. Each names the realm, the epoch its roll reached and the sha-256 of the slot it
 * rolled, and never the leaf or the presenting face: the owner who holds the leaf proves the tie by recomputing the digest.
 */
export const REALM_FEED_RECEIPT_PREFIX = `${CONTROL_HOME_ID}/ledger/realm-feed/`;

/** A 64-hex realm doc id — a stray value never becomes a lease prefix. */
const REALM_RE = /^[0-9a-f]{64}$/;

function realmArg(args: Record<string, unknown>, verb: string): string {
  const raw = typeof args["realm"] === "string" ? (args["realm"] as string).trim().toLowerCase() : "";
  if (!REALM_RE.test(raw)) {
    throw new Error(`${verb}: \`realm\` must read as a 64-hex cabal-realm doc id`);
  }
  return raw;
}

/**
 * Gather the realm's lease slots by scanning the store for its prefix.
 *
 * The clock's own board read takes a whole LarDoc; a tiddler store hands titles one at a time, so this walks
 * the visible titles and rebuilds the same map. Reading through the store keeps the daemon's ONE access path
 * (access≠load) rather than reaching for a document the registry never named.
 */
async function leaseSlotsOf(store: LarTiddlerStore, realm: string): Promise<Map<string, string>> {
  const tiddlers: StoredTiddlers = {};
  for (const title of await store.listVisible()) {
    const record = await store.get(title);
    if (record) tiddlers[title] = storedRecord(record);
  }
  const doc: LarDoc = { tiddlers };
  return realmLeaseSlotsFromBoard(doc, realm);
}

/**
 * realm-feed — the OFFERING: roll this writer's own lease slot for a realm, warming it.
 *
 * Idempotent in effect rather than in value: feeding twice rolls twice, and that reads as the point — the
 * clock measures how hard each hand feeds, so a repeated offering SHOULD register. Nothing here judges whether
 * enough hands fed. The feed rides the vessel's main thread alone, which holds the face's keys: the bond and an ask
 * the atom signed over this request.
 */
export function makeRealmFeedReactor(opts: CabalRealmVerbOptions): VerbReactor {
  return async (args, context) => {
    const realm  = realmArg(args, "realm-feed");
    const writer = typeof args["writer"] === "string" ? (args["writer"] as string).trim().toLowerCase() : "";
    if (!writer) throw new Error("realm-feed: name `writer`, the face that feeds the realm; a named face feeds it, never an anonymous one");
    if (context?.local !== true) throw new VerbRefusal("realm-feed-not-local", "realm-feed-not-local: a synced summons presents no face here, so it feeds no realm");
    // THE WRITER RIDES THE BOND: the presenter's atom and the writer's leaf both signed it for this realm.
    const bond = context.presenter === undefined ? { ok: false as const, reason: "bond-not-presenter" as const }
      : readFaceLeafBond(args["bond"], { presenter: context.presenter, writer, realm });
    if (!bond.ok) throw new VerbRefusal("writer-not-presenter", `writer-not-presenter: realm-feed's writer is bound to the presenter by its face→leaf bond (${bond.reason})`);
    // THE PRESENT HAND: the bond's atom signed this very request, so no bond replays as a feed.
    const requestId = context.invocation?.requestId ?? "";
    if (!readRealmFeedAsk(args["askSig"], bond.bond, requestId)) {
      throw new VerbRefusal("feed-ask-unsigned", "feed-ask-unsigned: a feed carries its face's signature over its own request; a bond alone proves no present hand");
    }
    // The slot lands under the bond's own spelling of the leaf: one leaf, one slot.
    const leaf = bond.bond.leaf;

    const store = await opts.resolveStore();
    const slots = await leaseSlotsOf(store, realm);
    const feed  = realmFeedWrite(realm, leaf, slots);

    const next: LarTiddlerRecord = {
      tiddler: { title: feed.slotUri, text: realmFeedSlotValue({ epoch: feed.epoch }) } as LarTiddlerRecord["tiddler"],
      meta: { authority: "lares-verb" },
    };
    await store.put(next, { kind: "lares-verb", requestId: `realm-feed-${realm.slice(0, 8)}-${feed.epoch}` });

    // THE RECEIPT LANDS RIGHT AFTER THE SLOT, under this feed's own request id, so a receipt that stands says its slot
    // landed. It rests on this device alone (the control document), and names the roll by the slot's digest, not its leaf.
    const slotDigest = await sha256Hex(new TextEncoder().encode(feed.slotUri), defaultCryptoProvider);
    const receipt: LarTiddlerRecord = {
      tiddler: { title: `${REALM_FEED_RECEIPT_PREFIX}${requestId}`, realm, epoch: String(feed.epoch), "slot-digest": slotDigest } as LarTiddlerRecord["tiddler"],
      meta: { authority: "lares-verb" },
    };
    await store.put(receipt, { kind: "lares-verb", requestId });

    // THE ANSWER PAIRS NOTHING: an outcome names its presenter, so it carries neither the leaf nor the epoch the slot
    // carries; the clock reads the slots.
    return { verb: "realm-feed", realm, fed: true, federated: false };
  };
}

/**
 * realm-clock — the CAPTURE-CLOCK read: who feeds this realm, and how deep each has rolled.
 *
 * Verdict-free by construction. It reports the numbers a human reads to SEE a minority out-feeding a realm
 * while exit still costs little — the sight half of an answer whose other half is fork-as-exit, never a gate.
 */
export function makeRealmClockReactor(opts: CabalRealmVerbOptions): VerbReactor {
  return async (args) => {
    const realm = realmArg(args, "realm-clock");
    const store = await opts.resolveStore();
    const provenance = cabalRealmMaintenanceProvenance(realm, await leaseSlotsOf(store, realm));
    return { verb: "realm-clock", realm, ...provenance, federated: false };
  };
}

/** The two cabal-realm reactors over one daemon store resolver — the bundle the daemon registers. */
export function makeCabalRealmReactors(opts: CabalRealmVerbOptions): { feed: VerbReactor; clock: VerbReactor } {
  return { feed: makeRealmFeedReactor(opts), clock: makeRealmClockReactor(opts) };
}
