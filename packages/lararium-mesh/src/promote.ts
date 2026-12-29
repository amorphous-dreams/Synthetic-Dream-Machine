/**
 * promote — classify what a loader on the island would execute or trust, and carry verified promotion bytes.
 */
import { canonicalJsonBytes, sha256HexBytesSync } from "./crypto.js";
import { PROMOTE_WARD_DOMAIN } from "./domains.js";
import { verifyEd25519 } from "./ed25519-door.js";
import { parseTitleList } from "./field-form.js";
import { isHermWiki } from "./wiki-recipe.js";

export type PromoteClass = "module-type" | "executable-type" | "startup-action" | "raw-markup" | "module-gate" | "plugin" | "wasm";
export interface Promotable { title: string; text: string; fields: Readonly<Record<string, string>> }
const EXECUTABLE_TYPES = new Set(["application/javascript", "text/javascript", "application/x-javascript", "application/ecmascript", "text/ecmascript", "module"]);
const normalizedMimeType = (value: string): string => value.split(";", 1)[0]!.trim().toLowerCase();
const MODULE_COMPONENT = "lar:///ha.ka.ba/lararium/tw5/tw5-module";
/** A members field as TW5's own field module reads it (`field-form.ts`): the store hands `tags` on as a list, a carrier as a string. */
const stringList = (value: unknown): string[] => [...(parseTitleList(value) ?? [])].map(String);

export function promoteClass(item: Promotable): PromoteClass[] {
  const f = item.fields, tags = stringList(f["tags"] ?? ""), stack = stringList(f["stack"] ?? "");
  const classes: PromoteClass[] = [];
  if (f["module-type"]) classes.push("module-type");
  if (EXECUTABLE_TYPES.has(normalizedMimeType(f["type"] ?? ""))) classes.push("executable-type");
  if (tags.some(t => /^\$:\/tags\/StartupAction(\/.*)?$/.test(t))) classes.push("startup-action");
  if (tags.some(t => /^\$:\/tags\/RawMarkup(Wikified)?(\/.*)?$/.test(t))) classes.push("raw-markup");
  if (Object.hasOwn(f, "source-sha256") || tags.includes(MODULE_COMPONENT) || stack.includes(MODULE_COMPONENT)) classes.push("module-gate");
  if (f["plugin-type"]) classes.push("plugin");
  if (normalizedMimeType(f["type"] ?? "") === "application/wasm") classes.push("wasm");
  return classes;
}
/** Whether a boot defines or runs this tiddler as code: a module, a plugin whose modules TiddlyWiki unpacks, or a StartupAction. */
export const promoteRuns = (item: Promotable): boolean => promoteClass(item).some((c) => c === "module-type" || c === "plugin" || c === "startup-action");
export const promotePreloadEntry = (item: Promotable): Record<string, string> => ({ ...item.fields, title: item.title, text: item.text });
export const promotePreloadBytes = (item: Promotable): Uint8Array => canonicalJsonBytes(promotePreloadEntry(item));
export const promoteDigest = (item: Promotable): string => sha256HexBytesSync(promotePreloadBytes(item));
export class PromoteRefused extends Error {
  override name = "PromoteRefused";
  constructor(public code: string, detail: string) { super(`${code}: ${detail}`); }
}
export const promoteEdgeKey = (wiki: string, digest: string): string => `${wiki}\n${digest}`;
/**
 * THE WARD BINDS THE HERM ALONE. The herm wiki stands the house's entry point, and only its startup guard holds code back (operator,
 * 2026-12-11: stability over security, for now); a promotion there carries the face root's signature (`wardSig`), made under a fresh
 * ward unlock. Every other wiki (each daemon-face wiki, its fleet-sync layer included; the forge; each cabal wiki) keeps raw native caps.
 */
export const isWardBoundWiki = (wiki: string): boolean => isHermWiki(wiki);
/** The face root's signature over a bound promotion, under a fresh ward unlock: what boot reads before a herm entry runs. */
export interface PromotionWardSig { key: string; sig: string }
export interface PromotionEntry { wiki: string; digest: string; title: string; revision: string; hand: string; seq: number; bytes: string; kept?: true; wardSig?: PromotionWardSig }
/** The ledger a bound entry belongs to: its device's atom key. A ward signature names it, so an entry copied into another device's ledger voids. */
export interface PromotionOwner { readonly owner: string }
/**
 * The bytes a ward signature covers: its own domain, the wiki, the digest, the entry's sequence (an entry moved to another seq voids) and the
 * owner, the device whose ledger holds the entry (an entry moved to another device's ledger voids, and a drop names only its own device's entry).
 */
export const promotionWardBytes = (entry: Pick<PromotionEntry, "wiki" | "digest" | "seq"> & PromotionOwner): Uint8Array =>
  canonicalJsonBytes({ kind: PROMOTE_WARD_DOMAIN, wiki: entry.wiki, digest: entry.digest, seq: entry.seq, owner: entry.owner.toLowerCase() });
/** Sign a bound promotion as the face root (the signer opens under the ward for this one act). */
export async function signPromotionWard(entry: Pick<PromotionEntry, "wiki" | "digest" | "seq"> & PromotionOwner, signer: { readonly key: string; sign(bytes: Uint8Array): Promise<string> }): Promise<PromotionWardSig> {
  return { key: signer.key.toLowerCase(), sig: await signer.sign(promotionWardBytes(entry)) };
}
/** The face a boot reads ward signatures against: the root keys its signed log grants. */
export interface PromotionWardFace { readonly grant: (key: string) => boolean }
/** A bound entry that left the ledger (dropped, or replaced by a newer commit): its old ward signature never runs again. */
export interface PromotionTombstone { wiki: string; digest: string; seq: number }
export interface PromotionLedger { seq: number; entries: readonly PromotionEntry[]; dropped?: readonly PromotionTombstone[] }
/** Tombstone every bound entry of `gone`: a ward signature names its (wiki, digest, seq), so a replay of it reads dropped. */
const entomb = (l: PromotionLedger, gone: readonly PromotionEntry[]): readonly PromotionTombstone[] | undefined => {
  const bound = gone.filter((r) => isWardBoundWiki(r.wiki)).map((r) => ({ wiki: r.wiki, digest: r.digest, seq: r.seq }));
  return bound.length === 0 ? l.dropped : [...(l.dropped ?? []), ...bound];
};
const withDropped = (l: PromotionLedger, dropped: readonly PromotionTombstone[] | undefined): PromotionLedger => (dropped && dropped.length > 0 ? { ...l, dropped } : l);
export const EMPTY_LEDGER: PromotionLedger = { seq: 0, entries: [] };
export type PromoteWho = { kind: "hand" | "seat"; id: string };
const requireHand = (who: PromoteWho): void => { if (who.kind !== "hand") throw new PromoteRefused("promote-needs-hand", "a hand must decide"); };
export function ledgerCommit(l: PromotionLedger, input: { wiki: string; digest: string; item: Promotable; revision: string; wardSig?: PromotionWardSig }, who: PromoteWho): PromotionLedger {
  requireHand(who);
  if (input.digest !== promoteDigest(input.item)) throw new PromoteRefused("promote-digest-mismatch", "the digest does not name the preload");
  const seq = l.seq + 1;
  if (!Number.isSafeInteger(seq)) throw new PromoteRefused("promote-seq-exhausted", "the ledger's next seq leaves the safe integers");
  const entry: PromotionEntry = { wiki: input.wiki, digest: input.digest, title: input.item.title, revision: input.revision, hand: who.id, seq, bytes: new TextDecoder().decode(promotePreloadBytes(input.item)), ...(input.wardSig ? { wardSig: input.wardSig } : {}) };
  const replaced = l.entries.filter(r => r.wiki === entry.wiki && (r.title === entry.title || r.digest === entry.digest));
  return withDropped({ seq, entries: [...l.entries.filter(r => !replaced.includes(r)), entry] }, entomb(l, replaced));
}
export function ledgerUnpromote(l: PromotionLedger, edge: { wiki: string; digest: string }, who: PromoteWho): PromotionLedger {
  requireHand(who);
  if (!l.entries.some(r => r.wiki === edge.wiki && r.digest === edge.digest)) throw new PromoteRefused("promote-unknown", "no entry carries the edge");
  const gone = l.entries.filter(r => r.wiki === edge.wiki && r.digest === edge.digest);
  return withDropped({ ...l, entries: l.entries.filter(r => !gone.includes(r)) }, entomb(l, gone));
}
export function ledgerDecideOrphan(l: PromotionLedger, edge: { wiki: string; digest: string }, decision: "keep" | "drop", who: PromoteWho): PromotionLedger {
  requireHand(who);
  if (!l.entries.some(r => r.wiki === edge.wiki && r.digest === edge.digest)) throw new PromoteRefused("promote-unknown", "no entry carries the edge");
  const gone = decision === "drop" ? l.entries.filter(r => r.wiki === edge.wiki && r.digest === edge.digest) : [];
  return withDropped({ ...l, entries: decision === "drop" ? l.entries.filter(r => !gone.includes(r)) : l.entries.map(r => r.wiki === edge.wiki && r.digest === edge.digest ? { ...r, kept: true } : r) }, entomb(l, gone));
}
/** The codec refuses on the way in what it refuses on the way out: a ledger that would not read back never reaches its entry. */
export const encodeLedger = (l: PromotionLedger): Uint8Array => { const bytes = canonicalJsonBytes(l); decodeLedger(bytes); return bytes; };
const object = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const keys = (x: Record<string, unknown>, required: string[], optional: string[] = []): boolean => required.every(k => Object.hasOwn(x, k)) && Object.keys(x).every(k => required.includes(k) || optional.includes(k));
const hex64 = (x: unknown): x is string => typeof x === "string" && /^[0-9a-f]{64}$/.test(x);
const str = (x: unknown): x is string => typeof x === "string";
const integer = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x);
export function decodeLedger(bytes: Uint8Array): PromotionLedger {
 try {
  const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  if (!object(value) || !keys(value, ["seq", "entries"], ["dropped"]) || !integer(value.seq) || value.seq < 0 || !Array.isArray(value.entries)) throw 0;
  if (Object.hasOwn(value, "dropped") && !(Array.isArray(value.dropped) && value.dropped.every((t: unknown) => object(t) && keys(t, ["wiki", "digest", "seq"]) && str(t.wiki) && hex64(t.digest) && integer(t.seq)))) throw 0;
  if (!value.entries.every((r: unknown) => object(r) && keys(r, ["wiki", "digest", "title", "revision", "hand", "seq", "bytes"], ["kept", "wardSig"]) && str(r.wiki) && r.wiki.length > 0 && hex64(r.digest) && str(r.title) && str(r.revision) && str(r.hand) && integer(r.seq) && r.seq >= 0 && str(r.bytes) && (!Object.hasOwn(r, "kept") || r.kept === true)
    && (!Object.hasOwn(r, "wardSig") || (object(r.wardSig) && keys(r.wardSig, ["key", "sig"]) && hex64(r.wardSig.key) && str(r.wardSig.sig))))) throw 0;
  return value as unknown as PromotionLedger;
 } catch { throw new PromoteRefused("ledger-malformed", "the ledger has an invalid shape"); }
}
/** Whether a bound entry's ward signature stands: a key the face grants, over this entry's own (wiki, digest, seq) in this device's ledger. */
function wardSigStands(entry: PromotionEntry, face: PromotionWardFace | undefined, owner: string): boolean {
  if (!face || !entry.wardSig) return false;
  try { return face.grant(entry.wardSig.key) && verifyEd25519(entry.wardSig.sig, promotionWardBytes({ ...entry, owner }), entry.wardSig.key); } catch { return false; }
}
export type PromotionVoid = "digest-mismatch" | "bytes-malformed" | "ward-unsigned" | "ward-dropped" | "ward-floor-unread";
/**
 * THE DROP FLOOR (road `L23`): the bound entries this device (`owner`) dropped, as its own drops on the face-private board name them, keyed
 * `wiki\ndigest\nseq`. The ledger rests in a custody entry any writer of unlocked custody can rewrite; a custody write never reaches the
 * board, and the board's history keeps a drop a later change deleted, so a stripped tombstone strips no drop. A rollback of the board's
 * own storage on a face with no sibling device stays the named limit (seat-harness#/the-ward).
 */
export interface PromotionDropFloor extends PromotionOwner { readonly dropped: () => ReadonlySet<string> }
/**
 * The entries that may run, and the voided rest by reason. An entry of the ward-bound wiki (the herm) runs only with
 * a ward signature the face grants, whoever wrote it into the ledger (a write straight into custody included); with no `face` to
 * read against, a bound entry voids. It runs only where `floor` (the board's drops) could be read and neither the floor nor the
 * ledger's own tombstones name it; with no floor (an unread board, or none handed), a bound entry voids `ward-floor-unread`. A user's
 * own wiki carries none and stands as its digest and bytes do.
 */
export function verifyPromotionEntries(entries: readonly PromotionEntry[], face?: PromotionWardFace, ledger?: Pick<PromotionLedger, "dropped">, floor?: PromotionDropFloor | null): { verified: PromotionEntry[]; voided: { digest: string; reason: PromotionVoid }[] } {
  const verified: PromotionEntry[] = [], voided: { digest: string; reason: PromotionVoid }[] = [];
  const tomb = new Set([...(ledger?.dropped ?? []).map((t) => `${t.wiki}\n${t.digest}\n${t.seq}`), ...(floor?.dropped() ?? [])]);
  for (const entry of entries) {
    // A bound entry that left the ledger never runs again under its old ward signature: a replay reads dropped, the board's drop
    // standing where a custody write stripped the ledger's tombstone.
    if (isWardBoundWiki(entry.wiki) && !floor) { voided.push({ digest: entry.digest, reason: "ward-floor-unread" }); continue; }
    if (isWardBoundWiki(entry.wiki) && tomb.has(`${entry.wiki}\n${entry.digest}\n${entry.seq}`)) { voided.push({ digest: entry.digest, reason: "ward-dropped" }); continue; }
    if (isWardBoundWiki(entry.wiki) && !wardSigStands(entry, face, floor!.owner)) { voided.push({ digest: entry.digest, reason: "ward-unsigned" }); continue; }
    if (sha256HexBytesSync(new TextEncoder().encode(entry.bytes)) !== entry.digest) { voided.push({ digest: entry.digest, reason: "digest-mismatch" }); continue; }
    try {
      const parsed: unknown = JSON.parse(entry.bytes);
      if (!object(parsed) || parsed["title"] !== entry.title) throw 0;
      verified.push(entry);
    } catch { voided.push({ digest: entry.digest, reason: "bytes-malformed" }); }
  }
  return { verified, voided };
}
export type PromotionState = { entry: PromotionEntry; state: "standing" | "update-waits" | "orphaned" | "kept"; head?: string };
export function reconcilePromotions(entries: readonly PromotionEntry[], source: (wiki: string, title: string) => string | null): PromotionState[] {
 return entries.map(entry => { const current = source(entry.wiki, entry.title); return current === null ? { entry, state: entry.kept ? "kept" : "orphaned" } : current === entry.digest ? { entry, state: "standing" } : { entry, state: "update-waits", head: current }; });
}
export const promotedPreloads = (verified: readonly PromotionEntry[], wiki: string, shadowed?: ReadonlySet<string>): Record<string, unknown>[] => verified.filter(r => r.wiki === wiki && !shadowed?.has(promoteEdgeKey(r.wiki, r.digest))).map(r => JSON.parse(r.bytes) as Record<string, unknown>);
