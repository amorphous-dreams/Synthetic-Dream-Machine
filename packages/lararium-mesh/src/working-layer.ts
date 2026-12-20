/**
 * working-layer — EVERY WIKI'S WORKING LAYER RESTS IN A REALM (cabal-realm#/the-working-layer). The daemon wiki alone keeps
 * its face-private working document (the AI-memory ruling).
 *
 * THE RULINGS (operator, 2026-11-11): "the multitude of faces reads as a private cabal for 1 human. Pattern integrities!";
 * "Personal can absorb the new caps."; "Unpono, rip out old code, enact the full new design, early-alpha law holds." One path
 * stands: a wiki's first stand under a face founds a private cabal of one (a glamour-less, announce-less cabal realm under the
 * seed charter whose Keyhive Document, minted per vessel, seats the owning face's hive (its Keyhive individual on that vessel) alone), and the wiki's working slot
 * (`wikis/<slug>/working`) resolves to that realm's working layer. A share entry seats more faces in the same Document; it never
 * moves the address or the layer. A face's own overlay over the shared layer rests in `personal`.
 *
 * WHAT THIS MODULE HOLDS (platform-blind, no key, no Keyhive):
 *   · the working layer's ADDRESS (`realmWorkingLayerDocUrl`, deterministic-doc): a sibling of the realm's vouch board, derived
 *     from the realm id and the slug, so no member change moves it;
 *   · the vessel LEDGER entries that bind a slug to its realm, and the seats this vessel's own hand made there;
 *   · the REFUSALS: the daemon wiki stays face-private, a sourced slug's working layer names no workspace, a face that holds no
 *     seat founds no second realm for a slug the vessel's ledger already binds, and no face mounts one wiki under two realms;
 *   · the wire DECIDER the protected-document guard asks for a working layer document (`realm-working-layer`).
 *
 * WHY THE LEDGER, AND WHY NOT `noteRealm`. The vessel's own ledger (`edgeLedgerDocUrl`) keeps the relations this vessel
 * entered, where no other operator reads them. `noteRealm` stands a realm PLANE and reads its boards; a private cabal keeps
 * no vouch board, no announce entry and no registration, so its slug notes under a `working layer` entry of its own and the realm
 * planes never stand for it.
 *
 * NO GLOBAL NOW. Membership rides the realm Document's convergent add and revoke (Keyhive): no lease, no epoch, no counter.
 * A removal converges as its tombstone syncs; a hard cut forks the realm (a new realm id, so a new address).
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/cabal-realm#/the-working-layer
 */
import type { LarDoc } from "./base-doc.js";
import { landOn, type Landing } from "./land-on.js";
import { tiddlerText } from "./base-doc.js";
import { storedLarRecord } from "./stored-record.js";
import { ownEntry } from "./stored-value.js";
import { EDGE_LEDGER_PREFIX } from "./edge-ledger.js";
import { CABAL_REALM_RE } from "./realm-bag.js";
import { realmWorkingLayerDocUrl } from "./deterministic-doc.js";
import { documentIdOfUrl } from "./document-id.js";
import { DAEMON_WIKI_SLUG } from "./wiki-recipe.js";
import { PRIVATE_CABAL_REALM_DOMAIN } from "./domains.js";
import { sha256HexBytesSync, utf8Bytes } from "./crypto.js";

export { realmWorkingLayerDocUrl };

/**
 * THE PRIVATE CABAL OF ONE'S NAME: a realm id derived from the owning face (its PersonaGroup, which every device of the face
 * seats under) and the wiki's NFC slug, under `PRIVATE_CABAL_REALM_DOMAIN`. Two devices of one face that stand one wiki
 * offline derive one realm, so their ledgers merge on one entry and their working layers on one document: an island converges and
 * never stalls on a tie. A share seats more faces in that realm and never renames it; a hard cut forks to a fresh name.
 */
export function privateCabalRealmId(face: string, slug: string): string {
  const f = face.trim().toLowerCase().replace(/^0x/, "");
  if (f.length === 0) throw new WorkingLayerRefusal("working-layer-realm-malformed", "a private cabal names its owning face, and none was given");
  return sha256HexBytesSync(utf8Bytes(`${PRIVATE_CABAL_REALM_DOMAIN}\n${f}\n${slug.normalize("NFC")}`));
}

/** Why a share of a wiki through a working layer refuses, by name. */
export type WorkingLayerRefusalReason =
  /** The daemon wiki (and each face's `daemon-<F>` folder) holds one face's memory: it never shares. */
  | "working-layer-face-private"
  /** A face that holds a seat in two realms for one wiki: no realm mounts for it until a person settles which. */
  | "working-layer-two-realms"
  /** A slug whose canon stands in the canon source rests its ONE workspace folder beside that source: it takes no workspace. */
  | "working-layer-checkout-sourced"
  /** The vessel's ledger already binds the slug to another face's realm: ONE working layer stands for a wiki on a vessel. */
  | "working-layer-slug-bound"
  /** A realm id that reads as no cabal realm's (64 lower-case hex). */
  | "working-layer-realm-malformed"
  /** A face the realm's Document does not hold writes nothing to its working layer. */
  | "working-layer-not-a-member"
  /** A workspace name outside the name grammar. */
  | "working-layer-workspace-malformed"
  /** A face the landing would seat needs the working layer's key handed over, and no holder of that key stands lit to hand it. */
  | "seat-needs-keyholder";

export class WorkingLayerRefusal extends Error {
  override readonly name = "WorkingLayerRefusal";
  constructor(readonly reason: WorkingLayerRefusalReason, detail: string) { super(`${reason}: ${detail}`); }
}

/** Whether a slug names a face-private wiki: the daemon wiki, or one face's daemon folder. These never share. */
export function isFacePrivateSlug(slug: string): boolean {
  return slug === DAEMON_WIKI_SLUG || slug.startsWith(`${DAEMON_WIKI_SLUG}-`);
}

/** A workspace name: what the host shim binds under `/lar/workspaces/<name>` and a share entry names. */
export const WORKSPACE_NAME_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/;

/**
 * THE SHARE'S GATE, before any realm founds: the daemon slug refuses `working-layer-face-private`, a slug whose canon stands in
 * the canon source refuses a WORKSPACE `working-layer-checkout-sourced` (its one folder rests beside that source, where source
 * control tracks it; the share itself lands), and a workspace name outside the grammar refuses by name.
 */
export function requireWorkingLayerShareable(input: { readonly slug: string; readonly checkoutSourced?: boolean; readonly workspace?: string | undefined }): void {
  if (isFacePrivateSlug(input.slug)) {
    throw new WorkingLayerRefusal("working-layer-face-private", `"${input.slug}" holds one face's memory (the daemon wiki): a named exception, it never shares`);
  }
  if (input.checkoutSourced === true && input.workspace !== undefined && input.workspace !== "") {
    throw new WorkingLayerRefusal("working-layer-checkout-sourced", `"${input.slug}" takes its canon from the canon source, and its one workspace folder rests beside that source: it takes no workspace`);
  }
  if (input.workspace !== undefined && input.workspace !== "" && !WORKSPACE_NAME_RE.test(input.workspace)) {
    throw new WorkingLayerRefusal("working-layer-workspace-malformed", `"${input.workspace}" names no workspace (lower-case letters, digits, '.', '_' and '-')`);
  }
}

// ── THE LEDGER ENTRIES ─────────────────────────────────────────────────────────────────────────────

const realmScope = (realmId: string): string => {
  const id = realmId.trim().toLowerCase();
  if (!CABAL_REALM_RE.test(id)) throw new WorkingLayerRefusal("working-layer-realm-malformed", `"${realmId}" names no cabal realm (64 lower-case hex)`);
  return id;
};
const slugKey = (slug: string): string => encodeURIComponent(slug.normalize("NFC"));

// THE STORED BYTES. These spellings rest in every ledger a founding writes and syncs: they spell stored data, so a rename
// of any of them orphans those entries and lands only through a re-founding.
const STORED_ENTRY = "working";
const STORED_KEY_ENTRY = "working-key";
const STORED_SEAT_ENTRY = "working-seat";
const STORED_REMOVAL_ENTRY = "working-removal";
const STORED_AUTHORITY = "working";
const workingLayerKey = (realm: string, slug: string): string => `${EDGE_LEDGER_PREFIX}${realm}/${STORED_ENTRY}/${slugKey(slug)}`;
const WORKING_LAYER_ENTRY = new RegExp(`^([0-9a-f]{64})/${STORED_ENTRY}/([^/]+)$`);

/** One slug the ledger binds to one realm's working layer. */
export interface WorkingLayerBinding { readonly slug: string; readonly realmId: string; readonly docUrl: string }

/** Every working layer entry the ledger holds, sorted by slug then realm: one per slug on a vessel (two only where two ledgers merged). */
export function ledgerWorkingLayers(ledger: LarDoc | undefined | null): WorkingLayerBinding[] {
  const out: WorkingLayerBinding[] = [];
  for (const [key, record] of Object.entries(ledger?.tiddlers ?? {})) {
    if (!key.startsWith(EDGE_LEDGER_PREFIX)) continue;
    const m = WORKING_LAYER_ENTRY.exec(key.slice(EDGE_LEDGER_PREFIX.length));
    if (!m) continue;
    const slug = decodeURIComponent(m[2]!);
    // An entry reads only where its key and its text name the same slug: a stray write under the prefix binds nothing.
    if (tiddlerText(record) !== slug) continue;
    out.push({ slug, realmId: m[1]!, docUrl: realmWorkingLayerDocUrl(m[1]!, slug) });
  }
  return out.sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : a.realmId < b.realmId ? -1 : a.realmId > b.realmId ? 1 : 0));
}

/**
 * Every realm the ledger binds a slug under, sorted: none or ONE on a vessel (the first face that stood the wiki founded it,
 * and a share seats the others there). Two read only where two ledgers merged; a face MOUNTS by its seat in a realm's key
 * Document (keyhive `seatedWorkingLayers`), never by the entry count.
 */
export function ledgerWorkingLayerRealms(ledger: LarDoc | undefined | null, slug: string): string[] {
  const want = slug.normalize("NFC");
  return ledgerWorkingLayers(ledger).filter((b) => b.slug === want).map((b) => b.realmId);
}

/**
 * Note that `slug`'s working layer stands in `realmId`. Call INSIDE a `handle.change()` callback. The same binding again writes
 * nothing. The stand decides whether a realm may found (`standWorkingLayer` refuses `working-layer-slug-bound` for a second face).
 */
export function noteWorkingLayer(draft: LarDoc, realmId: string, slug: string): void {
  const key = workingLayerKey(realmScope(realmId), slug);
  if (ownEntry(draft.tiddlers, key) === undefined) draft.tiddlers[key] = storedLarRecord(key, { text: slug.normalize("NFC") }, STORED_AUTHORITY);
}

// ── THE KEY DOCUMENT ON THIS VESSEL ─────────────────────────────────────────────────────────────

const keyDocKey = (realm: string, slug: string, docIdHex: string): string =>
  `${EDGE_LEDGER_PREFIX}${realm}/${STORED_KEY_ENTRY}/${slugKey(slug)}/${docIdHex.trim().toLowerCase().replace(/^0x/, "")}`;

/**
 * Note the Keyhive Document that keys a realm's working layer on THIS vessel. Keyhive mints a Document's identity from a fresh key
 * (no derivation reaches it), so each device of a face mints its own sentinel for the one derived realm; the realm's name and
 * the working layer's address converge, and each vessel's ledger names the Document its own hive keys the layer with. Call INSIDE
 * `handle.change()`. Writes once.
 */
export function noteWorkingLayerKey(draft: LarDoc, realmId: string, slug: string, docIdHex: string): void {
  const key = keyDocKey(realmScope(realmId), slug, docIdHex);
  if (ownEntry(draft.tiddlers, key) === undefined) draft.tiddlers[key] = storedLarRecord(key, { text: docIdHex.trim().toLowerCase().replace(/^0x/, "") }, STORED_AUTHORITY);
}

/** The Keyhive Documents this vessel's ledger names for a realm's working layer, sorted (one, on a vessel that founded once). */
export function workingLayerKeyDocs(ledger: LarDoc | undefined | null, realmId: string, slug: string): string[] {
  const prefix = `${EDGE_LEDGER_PREFIX}${realmScope(realmId)}/${STORED_KEY_ENTRY}/${slugKey(slug)}/`;
  const out: string[] = [];
  for (const [key, record] of Object.entries(ledger?.tiddlers ?? {})) {
    if (!key.startsWith(prefix)) continue;
    const id = key.slice(prefix.length);
    if (/^[0-9a-f]{64}$/.test(id) && tiddlerText(record as never) === id) out.push(id);
  }
  return out.sort();
}

// ── THE SEATS THIS VESSEL'S HAND MADE ───────────────────────────────────────────────────────────

const seatKey = (realm: string, slug: string, face: string): string =>
  `${EDGE_LEDGER_PREFIX}${realm}/${STORED_SEAT_ENTRY}/${slugKey(slug)}/${encodeURIComponent(face)}`;

/**
 * THE ROSTER'S PROJECTION, ONE OWNER. A seat entry names a face (its PersonaGroup) and the Keyhive agent seated for it, and only
 * the roster projection (`projectWorkingLayerRoster`, keyhive) writes or drops one, from what the realm's Keyhive Document answers
 * on this vessel's replica: Keyhive owns membership, and the entry mirrors it for a thread that holds no hive (the wire guard).
 * Each act that reads the roster re-projects, so a revoke a replica has ingested drops the entry; an entry that reads absent
 * withholds (fail closed). It never crosses: the ledger reaches no other operator. Call INSIDE `handle.change()`.
 */
export function noteWorkingLayerSeat(draft: LarDoc, realmId: string, slug: string, face: string, agentHex: string): void {
  const key = seatKey(realmScope(realmId), slug, face);
  if (tiddlerText(ownEntry(draft.tiddlers, key) as never) !== agentHex) draft.tiddlers[key] = storedLarRecord(key, { text: agentHex }, STORED_AUTHORITY);
}

/** Drop a seat note (the face left the entry; its revoke ran). Call INSIDE `handle.change()`. */
export function dropWorkingLayerSeat(draft: LarDoc, realmId: string, slug: string, face: string): void {
  delete draft.tiddlers[seatKey(realmScope(realmId), slug, face)];
}

/** Every seat this vessel noted for a slug's working layer: face → the agent its owner's hive seated. */
export function workingLayerSeats(ledger: LarDoc | undefined | null, realmId: string, slug: string): ReadonlyMap<string, string> {
  const prefix = `${EDGE_LEDGER_PREFIX}${realmScope(realmId)}/${STORED_SEAT_ENTRY}/${slugKey(slug)}/`;
  const out = new Map<string, string>();
  for (const [key, record] of Object.entries(ledger?.tiddlers ?? {})) {
    if (!key.startsWith(prefix)) continue;
    const agent = tiddlerText(record as never);
    if (agent) out.set(decodeURIComponent(key.slice(prefix.length)), agent);
  }
  return out;
}

/**
 * WHAT AN UNBIND DROPS from one realm (`lares wiki retire`, the owner face's hand): the binding entry, every key-Document entry
 * and every seat entry this vessel noted for the realm and the slug, sorted. They leave the ledger through `landRecords`, so the
 * ledger binds the slug under no realm of that face and another face's first stand founds its own. Entries of any other realm
 * or slug stay out of the answer; it reads alone.
 */
export function workingLayerTitles(ledger: LarDoc | undefined | null, realmId: string, slug: string): string[] {
  const realm = realmScope(realmId);
  const key = slugKey(slug);
  const binding = workingLayerKey(realm, slug);
  const under = [STORED_KEY_ENTRY, STORED_SEAT_ENTRY, STORED_REMOVAL_ENTRY].map((entry) => `${EDGE_LEDGER_PREFIX}${realm}/${entry}/${key}/`);
  return Object.keys(ledger?.tiddlers ?? {}).filter((title) => title === binding || under.some((prefix) => title.startsWith(prefix))).sort();
}

// ── THE REMOVALS THE ROSTER'S PROJECTION READ ──────────────────────────────────────────────────

const removalPrefix = (realm: string, slug: string): string => `${EDGE_LEDGER_PREFIX}${realm}/${STORED_REMOVAL_ENTRY}/${slugKey(slug)}/`;

/** One removal the projection read: the face, the agent its seat named, and the act a content-key roll answers. */
export interface WorkingLayerRemoval { readonly face: string; readonly agent: string; readonly act: string }

/**
 * NOTE A REMOVAL (the rest seals for the roster): the roster's projection drops a seat entry the realm's key Document
 * holds nowhere now, and notes ONE removal entry beside it, naming the act a content-key roll of the working layer's bag answers (a digest of
 * the realm, the slug, the agent and how many removals of that agent this ledger already holds, so a face seated again and
 * removed again owes a roll of its own). The vessel's own ledger counts it: it carries the evidence a removal version counts by.
 * Call INSIDE `handle.change()`. Answers the act.
 */
function noteWorkingLayerRemoval(draft: LarDoc, realmId: string, slug: string, face: string, agentHex: string): string {
  const realm = realmScope(realmId);
  const agent = agentHex.trim().toLowerCase().replace(/^0x/, "");
  const prior = workingLayerRemovals(draft, realm, slug).filter((r) => r.agent === agent).length;
  const act = `${STORED_REMOVAL_ENTRY}:${sha256HexBytesSync(utf8Bytes(`${realm}\n${slug.normalize("NFC")}\n${agent}\n${prior}`))}`;
  const key = `${removalPrefix(realm, slug)}${agent}/${prior}`;
  if (ownEntry(draft.tiddlers, key) === undefined) draft.tiddlers[key] = storedLarRecord(key, { text: `${act}\n${face}` }, STORED_AUTHORITY);
  return act;
}

/** Every removal the ledger noted for a slug's working layer, in key order. */
export function workingLayerRemovals(ledger: LarDoc | undefined | null, realmId: string, slug: string): WorkingLayerRemoval[] {
  const prefix = removalPrefix(realmScope(realmId), slug);
  const out: WorkingLayerRemoval[] = [];
  for (const [key, record] of Object.entries(ledger?.tiddlers ?? {}).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    if (!key.startsWith(prefix)) continue;
    const agent = key.slice(prefix.length).split("/")[0] ?? "";
    const [act, face] = (tiddlerText(record as never) ?? "").split("\n");
    if (/^[0-9a-f]+$/.test(agent) && act !== undefined && act.startsWith(`${STORED_REMOVAL_ENTRY}:`) && face !== undefined) out.push({ face, agent, act });
  }
  return out;
}

/** Whether a face holds a noted seat in any working layer of a realm: the wire guard's reading on a thread with no hive. */
export function workingLayerSeatHolds(ledger: LarDoc | undefined | null, realmId: string, face: string): boolean {
  const realm = realmScope(realmId);
  const tail = `/${encodeURIComponent(face)}`;
  return Object.keys(ledger?.tiddlers ?? {}).some((k) => k.startsWith(`${EDGE_LEDGER_PREFIX}${realm}/${STORED_SEAT_ENTRY}/`) && k.endsWith(tail));
}

/** Whether the face holds the seat for this particular working document. */
export function workingLayerDocumentSeatHolds(ledger: LarDoc | undefined | null, realmId: string, documentId: string, face: string): boolean {
  return ledgerWorkingLayers(ledger).some((binding) => binding.realmId === realmId &&
    documentIdOfUrl(binding.docUrl) === documentId && workingLayerSeats(ledger, realmId, binding.slug).has(face));
}

/** The working layer documents the ledger names, by document id → realm id: the id map the protected-document guard classes. */
export function workingLayerDocIds(ledger: LarDoc | undefined | null): ReadonlyMap<string, string> {
  const out = new Map<string, string>();
  for (const b of ledgerWorkingLayers(ledger)) {
    const id = documentIdOfUrl(b.docUrl);
    if (id) out.set(id, b.realmId);
  }
  return out;
}

// ── THE WIRE DECIDER ────────────────────────────────────────────────────────────────────────────

/**
 * THE `realm-working-layer` DECIDER the protected-document guard asks: a working layer document crosses to a peer only where the face
 * that peer proved stands a member of that working layer's realm NOW (the realm Document's roster, read live). A peer that proved
 * no face, a document no ledger entry names, and a roster read that throws all withhold (fail closed).
 */
export function workingLayerDecider(opts: {
  readonly realmOfDoc: (documentId: string) => string | null | undefined;
  readonly faceOfPeer: (peerId: string) => string | null | undefined;
  readonly holds: (realmId: string, face: string, documentId: string) => boolean | Promise<boolean>;
}): (peerId: string, documentId: string) => Promise<boolean> {
  return async (peerId, documentId) => {
    const realm = opts.realmOfDoc(documentId);
    const face = opts.faceOfPeer(peerId);
    if (!realm || !face) return false;
    try { return (await opts.holds(realm, face, documentId)) === true; } catch { return false; }
  };
}

/** A seat lands on the ledger; a `founded` key Document names the binding and that Document in the same change (the founder's stand). */
export async function landWorkingLayerSeat(ledger: Landing<LarDoc>, realmId: string, slug: string, face: string, agentHex: string, founded?: string): Promise<void> {
  await landOn(ledger, (d) => { if (founded !== undefined) { noteWorkingLayer(d, realmId, slug); noteWorkingLayerKey(d, realmId, slug, founded); } noteWorkingLayerSeat(d, realmId, slug, face, agentHex); });
}
/** A seat leaves the ledger: its entry drops, and a `was` agent names the removal entry in the same change. */
export async function landWorkingLayerLeft(ledger: Landing<LarDoc>, realmId: string, slug: string, face: string, was?: string): Promise<void> {
  await landOn(ledger, (d) => { dropWorkingLayerSeat(d, realmId, slug, face); if (was !== undefined) noteWorkingLayerRemoval(d, realmId, slug, face, was); });
}
