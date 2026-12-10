/**
 * floor-overlay — A LIVE CANON DOCUMENT HOLDS ONLY WHAT SOMEONE CHANGED (floor-design §5, §17 C0.4). Each write into a canon
 * bag's live document lands as an overlay entry over the floor: it carries `meta.floorBase`, the envelope CID
 * (`floor-envelope`) of the floor record it was written over, and a record born live carries none. A write whose record equals
 * its floor record clears the overlay entry (a hard retract, never a kāpae tombstone), so the floor answers beneath and no canon
 * byte rests twice. Equality reads the whole authored record, hot stamps included (floor-design §18 G7): the stamps merge
 * last-writer-wins and never raise a draft, yet a record whose stamps differ from the floor's stays an overlay entry.
 */
import { canonText, floorEnvelopeCid, floorPlainForm } from "./floor-envelope.js";
import { floorRowOf } from "./floor-manifest.js";
import { FLOOR_CID_FIELD, withoutFloorMarkers, type FloorBag } from "./floor-bag.js";
import type { ChangeOrigin, LarTiddlerRecord, LarTiddlerStore, LarWriteOptions } from "./tiddler-store.js";
import { headsEqual } from "./wiki-recipe.js";
import { canonicalJson, sha256HexSync } from "./crypto.js";
import { STAMP_FIELDS } from "./field-form.js";
import { parallelDraftTitle } from "./parallel-drafts.js";

/** The meta key an overlay entry names its floor base under. */
export const FLOOR_BASE_META = "floorBase" as const;
/** A record's floor-comparable CID: its floor row (`floorRowOf`: tiddler fields alone, residency stamps out), the whole authored record. */
function settledCid(title: string, record: LarTiddlerRecord): string | null {
  const row = floorRowOf(title, record);
  return row ? floorEnvelopeCid(row) : null;
}

/**
 * THE ONE COMPARISON a put-time clear and an adoption share (floor-design §18 G7): the entry's whole authored record (its floor
 * row: tiddler fields alone, hot stamps counted, `meta` and residency stamps out) cuts to the floor's envelope CID under that
 * title. A tombstone never adopts a live floor record.
 */
export function floorAdopts(record: LarTiddlerRecord, floorCid: string | null): boolean {
  return floorCid !== null && record.meta?.deleted !== true && settledCid(record.tiddler.title, record) === floorCid;
}

/** What one overlay write does: clear the entry (the record equals its floor), or put the record carrying its floor base. */
export type FloorOverlayWrite =
  | { readonly act: "clear"; readonly title: string }
  | { readonly act: "put"; readonly record: LarTiddlerRecord };

/**
 * An overlay entry's captured base (floor-design §18 G6): `undefined` names a record born live (no floor row stood when it was
 * first written), `null` a later rebase to absence, a string the envelope CID it was written over. Both absences compare as absent.
 */
export type FloorBase = string | null | undefined;

/** The base an entry captured, off its stored meta: a string, an explicit null, or absent. */
export function floorBaseOf(record: LarTiddlerRecord | null | undefined): FloorBase {
  const meta = record?.meta as Record<string, unknown> | undefined;
  if (!meta || !Object.hasOwn(meta, FLOOR_BASE_META)) return undefined;
  const base = meta[FLOOR_BASE_META];
  return typeof base === "string" ? base : base === null ? null : undefined;
}

/**
 * THE ONE DECISION every live canon write passes: `floorCid` names the envelope CID the floor's index holds under the same title
 * (null where the floor carries none), so no envelope opens to decide. The record's VM-only floor markers leave first
 * (`withoutFloorMarkers`). Equal whole to the floor now -> clear (G7). Otherwise the base: an entry already standing (`prior`)
 * keeps the base it captured, so a later floor never becomes its base merely by an edit (G6; a person's keep rebases); a fresh
 * entry captures the floor's CID, or absence where the floor carries none. Pure.
 */
export function floorOverlayWrite(record: LarTiddlerRecord, floorCid: string | null, prior?: { readonly base: FloorBase }): FloorOverlayWrite {
  const title = record.tiddler.title;
  const tiddler = withoutFloorMarkers(record.tiddler as Record<string, unknown>) as LarTiddlerRecord["tiddler"];
  const { [FLOOR_BASE_META]: _stale, ...rest } = (record.meta ?? {}) as Record<string, unknown>;
  void _stale;
  if (floorAdopts({ tiddler, ...(record.meta ? { meta: record.meta } : {}) }, floorCid)) return { act: "clear", title };
  const base: FloorBase = prior ? prior.base : (floorCid ?? undefined);
  if (base === undefined) return { act: "put", record: Object.keys(rest).length > 0 || record.meta ? { tiddler, meta: rest } : { tiddler } };
  return { act: "put", record: { tiddler, meta: { ...rest, [FLOOR_BASE_META]: base } } };
}

/**
 * A write the VM made over a skinny floor header (`$floor-cid`, no text): its body still rests in the envelope, so the floor
 * record's text joins it before the decision, and the write never lands a canon record stripped of its body.
 */
async function withFloorBody(record: LarTiddlerRecord, bag: FloorBag | null): Promise<LarTiddlerRecord> {
  const fields = record.tiddler as Record<string, unknown>;
  if (!bag || fields[FLOOR_CID_FIELD] === undefined || fields["text"] !== undefined) return record;
  const whole = await bag.open(record.tiddler.title);
  const text = whole?.tiddler.text;
  return typeof text === "string" ? { ...record, tiddler: { ...record.tiddler, text } } : record;
}

/** The key under which an overlay store hands out the slot store it wraps (`rawFloorStore`). */
const FLOOR_RAW_STORE = Symbol("floor-raw-store");

/** The slot store beneath an overlay store, or the store itself: a shore answer writes its base here, past the capture. */
export function rawFloorStore(store: LarTiddlerStore): LarTiddlerStore {
  return (store as { [FLOOR_RAW_STORE]?: LarTiddlerStore })[FLOOR_RAW_STORE] ?? store;
}

/**
 * A live canon slot's store, writing as an overlay over the floor: every put and family put passes `floorOverlayWrite` against
 * the floor bag holding the title (`bagFor`), a clear riding as a retract inside the same change where the store writes families
 * atomically. Every other door reads through to the store as it stands.
 */
export function floorOverlayStore<S extends LarTiddlerStore>(store: S, bagFor: (title: string) => FloorBag | null): S {
  const decide = async (record: LarTiddlerRecord): Promise<FloorOverlayWrite> => {
    const title = record.tiddler.title;
    const bag = bagFor(title);
    // The entry standing now keeps its captured base; a tombstone or no entry captures afresh.
    const standing = await store.get(title);
    const prior = standing && standing.meta?.deleted !== true ? { base: floorBaseOf(standing) } : undefined;
    return floorOverlayWrite(await withFloorBody(record, bag), bag?.cidOf(title) ?? null, prior);
  };
  const split = async (puts: readonly LarTiddlerRecord[]): Promise<{ kept: LarTiddlerRecord[]; cleared: string[] }> => {
    const kept: LarTiddlerRecord[] = [];
    const cleared: string[] = [];
    for (const record of puts) {
      const write = await decide(record);
      if (write.act === "clear") cleared.push(write.title);
      else kept.push(write.record);
    }
    return { kept, cleared };
  };
  const put = async (record: LarTiddlerRecord, origin: ChangeOrigin, options?: LarWriteOptions): Promise<void> => {
    const write = await decide(record);
    if (write.act === "put") return store.put(write.record, origin, options);
    if (await store.get(write.title) === null) return;
    return store.remove(write.title, origin);
  };
  const writeFamily = typeof store.writeFamily === "function"
    ? async (puts: readonly LarTiddlerRecord[], tombstones: readonly string[], origin: ChangeOrigin, options?: LarWriteOptions): Promise<void> => {
      const { kept, cleared } = await split(puts);
      const retracts = [...(options?.retracts ?? []), ...cleared];
      return store.writeFamily!(kept, tombstones, origin, { ...(options ?? {}), ...(retracts.length > 0 ? { retracts } : {}) });
    }
    : undefined;
  return new Proxy(store, {
    get(target, prop, receiver) {
      if (prop === FLOOR_RAW_STORE) return store;
      if (prop === "put") return put;
      if (prop === "writeFamily" && writeFamily) return writeFamily;
      const value = Reflect.get(target, prop, receiver);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

/**
 * One overlay entry canon moved under: its bag, its title, the floor CID it was written over (null: written over absence, born
 * live or rebased), the floor's CID now (null: the floor carries the title no more), and the row's digest, which an answer names.
 */
export interface FloorMovedUnder {
  readonly bag: string;
  readonly title: string;
  readonly base: string | null;
  readonly floor: string | null;
  readonly digest: string;
}

/**
 * THE ROW DIGEST (floor-design §18 G5): the bag, the title, both CIDs and the entry's authored fields, hashed. An answer names
 * the digest it read, so an edit to the entry or a floor move between the reading and the answer reads as a changed basis.
 */
export function floorMovedDigest(row: { readonly bag: string; readonly title: string; readonly base: string | null; readonly floor: string | null }, record: LarTiddlerRecord): string {
  return sha256HexSync(canonicalJson([row.bag, row.title, row.base, row.floor, record.tiddler]));
}

/**
 * MOVED-UNDER (floor-design §6, §14 Q1): an overlay entry whose `meta.floorBase` names another CID than the floor's record under
 * that title holds now. The record still resolves (the overlay over the new floor); the reading only names the set, and a person
 * answers each (keep and rebase, drop so the floor shows through, or fold into canon). Never blocks a wear. A record written over
 * absence (born live, or rebased to absence) reads moved-under once the floor gains its title, and reads none while the floor
 * still carries none (G6). The floor answers by its index CID (`floorCidFor`).
 */
export async function floorMovedUnder(bag: string, store: LarTiddlerStore, floorCidFor: (title: string) => string | null): Promise<FloorMovedUnder[]> {
  const out: FloorMovedUnder[] = [];
  for (const title of await store.listVisible()) {
    const record = await store.get(title);
    if (!record || record.meta?.deleted === true) continue;
    // Both absences compare as absent (G6): a born-live entry reads moved-under once the floor gains its title.
    const base = floorBaseOf(record) ?? null;
    // The index names the floor's CID now: no envelope opens to read a move.
    const floor = floorCidFor(title);
    if (floor !== base) out.push({ bag, title, base, floor, digest: floorMovedDigest({ bag, title, base, floor }, record) });
  }
  return out;
}

/**
 * What a person answers a moved-under row with: `keep` rebases the entry onto the floor now, `drop` retracts it, `fold` writes
 * it into canon (the house's checkout carrier), after which the re-cut floor carries it and adoption retracts the entry.
 */
export type FloorMovedAct = "keep" | "drop" | "fold";

/** The fold's own road, bound by the host that projects canon: the carrier written, or why this house folds nothing. */
export type FloorFoldPort = (bag: string, title: string) => Promise<{ readonly ok: true; readonly path: string } | { readonly ok: false; readonly why: string }>;

/** One shore answer's outcome: the act landed, or a named refusal that wrote nothing. */
export type FloorMovedAnswer =
  | { readonly ok: true; readonly act: FloorMovedAct; readonly bag: string; readonly title: string; readonly base: string | null; readonly floor: string | null; readonly path?: string }
  | { readonly ok: false; readonly refusal: "floor-moved-none" | "floor-moved-basis" | "floor-fold-unavailable"; readonly why: string };

/**
 * A PERSON ANSWERS ONE MOVED-UNDER ROW (floor-design §18 G5). `keep` keeps the entry's words and advances its base to the
 * floor's CID now (or to absence), so the row leaves the set; `drop` retracts the entry, so the floor (or a lower layer)
 * answers beneath. The answer names the digest it read: where the entry or the floor moved since, it refuses
 * `floor-moved-basis` and writes nothing, and the change itself rides the heads it read (the adoption's guard), so a
 * concurrent edit never falls to an answer decided on its older value. Writes the slot store beneath the overlay, whose own
 * put keeps a standing base by design. `fold` reads the same basis, then hands the title to the host's fold road and writes no
 * overlay change: the entry clears only when the re-cut floor carries its bytes (adoption); a host with no fold road refuses
 * `floor-fold-unavailable` and keeps the edit.
 */
export async function answerFloorMoved(
  store: LarTiddlerStore, act: FloorMovedAct, row: { readonly bag: string; readonly title: string; readonly digest: string },
  floorCidFor: (title: string) => string | null, origin: ChangeOrigin, fold?: FloorFoldPort,
): Promise<FloorMovedAnswer> {
  const raw = rawFloorStore(store);
  const heads = raw.headsNow?.() ?? null;
  const record = await raw.get(row.title);
  if (!record || record.meta?.deleted === true) return { ok: false, refusal: "floor-moved-none", why: `${row.title} holds no overlay entry in ${row.bag}` };
  const base = floorBaseOf(record) ?? null;
  const floor = floorCidFor(row.title);
  if (floor === base) return { ok: false, refusal: "floor-moved-none", why: `canon has not moved under ${row.title} in ${row.bag}` };
  if (floorMovedDigest({ bag: row.bag, title: row.title, base, floor }, record) !== row.digest) {
    return { ok: false, refusal: "floor-moved-basis", why: `${row.title} or the floor beneath it moved since the row was read; read the shore again` };
  }
  if (act === "fold") {
    if (!fold) return { ok: false, refusal: "floor-fold-unavailable", why: `this house holds no checkout canon to fold ${row.title} into; the edit stays as its overlay` };
    const folded = await fold(row.bag, row.title);
    return folded.ok ? { ok: true, act, bag: row.bag, title: row.title, base, floor, path: folded.path } : { ok: false, refusal: "floor-fold-unavailable", why: folded.why };
  }
  const guard = (): void => {
    if (heads !== null && !headsEqual(raw.headsNow?.() ?? [], heads)) throw new FloorAdoptionMoved();
  };
  const rebased: LarTiddlerRecord = { ...record, meta: { ...(record.meta ?? {}), [FLOOR_BASE_META]: floor } };
  try {
    if (raw.writeFamily) await raw.writeFamily(act === "keep" ? [rebased] : [], [], origin, { ...(act === "drop" ? { retracts: [row.title] } : {}), guard });
    else {
      guard();
      if (act === "keep") await raw.put(rebased, origin);
      else await raw.remove(row.title, origin);
    }
  } catch (error) {
    if (!(error instanceof FloorAdoptionMoved)) throw error;
    return { ok: false, refusal: "floor-moved-basis", why: `${row.bag} moved while the answer landed; read the shore again` };
  }
  return { ok: true, act, bag: row.bag, title: row.title, base, floor };
}

/** The origin every adoption retract rides: the floor took the record back, no hand wrote. */
export const FLOOR_ADOPT_ORIGIN: ChangeOrigin = { kind: "canon-hydrate", receipt: "floor-adopt" };

/** The origin a floor conflict's draft rides into the bag's main wiki working layer. */
export const FLOOR_DRAFT_ORIGIN: ChangeOrigin = { kind: "canon-hydrate", receipt: "floor-draft" };

/** The draft a floor collision stands beside its title: one per title, updated in place, its words the live edit's own. */
export const floorDraftTitle = (title: string): string => parallelDraftTitle(title, "live");

/** One field's comparable spelling: its plain floor form (an instant as its TW5 string), absent as undefined. */
function fieldText(value: unknown, title: string, key: string): string | undefined {
  if (value === undefined || value === null) return undefined;
  const plain = floorPlainForm({ tiddler: { title, [key]: value } as LarTiddlerRecord["tiddler"] }).tiddler as Record<string, unknown>;
  return canonText(plain[key]);
}

/** What a floor merge answers: the merged fields with THEIRS at each conflict, the conflicting fields, and the human's record. */
export interface FloorMerge {
  /** The merged record, canon's value at each conflicting field: what the title answers once the entry rebases. */
  readonly merged: Record<string, unknown>;
  /** The non-stamp fields both sides moved to different values (two-way: every differing non-stamp field). */
  readonly conflicts: readonly string[];
  /** The merged record with the live edit's value at each conflicting field: the draft's words. */
  readonly ours: Record<string, unknown>;
  /** No field kept the live edit's value: the merged record equals the new floor's, and the entry retracts. */
  readonly settlesToTheirs: boolean;
}

/**
 * THE FLOOR'S THREE-WAY MERGE (road step-5b §A), the law CRDT fields already follow: base = the envelope the entry was written
 * over, ours = the overlay entry, theirs = the new floor record. Per field: only ours moved → ours; only theirs moved → theirs;
 * both to one value → that; both to different values → a conflict, canon's value standing on the title and the live edit's in
 * the draft. Base absent (no CAS holds it, or the entry was born live): two-way, every differing field conflicts. Hot stamps
 * (created, creator, modified, modifier) never conflict and no clock picks them: they follow THEIRS where no field kept the
 * live edit's value (the merge settles to the floor, so the entry retracts), else OURS (the live edit wrote last). Pure.
 */
export function floorMerge(title: string, base: LarTiddlerRecord | null, ours: LarTiddlerRecord, theirs: LarTiddlerRecord): FloorMerge {
  const fieldsOf = (record: LarTiddlerRecord | null): Record<string, unknown> => (record ? (floorRowOf(title, record)?.tiddler ?? {}) as Record<string, unknown> : {});
  const b = fieldsOf(base), o = fieldsOf(ours), t = fieldsOf(theirs);
  const merged: Record<string, unknown> = { title };
  const mine: Record<string, unknown> = { title };
  const conflicts: string[] = [];
  let settles = true;
  const keys = [...new Set([...Object.keys(b), ...Object.keys(o), ...Object.keys(t)])].filter((key) => key !== "title" && !STAMP_FIELDS.has(key)).sort();
  for (const key of keys) {
    const bt = fieldText(b[key], title, key), ot = fieldText(o[key], title, key), tt = fieldText(t[key], title, key);
    let take: "ours" | "theirs" | "conflict";
    if (ot === tt) take = "theirs";
    else if (base === null) take = "conflict";
    else if (ot === bt) take = "theirs";
    else if (tt === bt) take = "ours";
    else take = "conflict";
    if (take === "ours") settles = false;
    if (take === "conflict") conflicts.push(key);
    const canon = take === "ours" ? o[key] : t[key];
    if (canon !== undefined && canon !== null) merged[key] = canon;
    const human = take === "theirs" ? t[key] : o[key];
    if (human !== undefined && human !== null) mine[key] = human;
  }
  const stampsOf = settles ? t : o;
  for (const key of STAMP_FIELDS) {
    if (stampsOf[key] !== undefined && stampsOf[key] !== null) merged[key] = stampsOf[key];
    if (o[key] !== undefined && o[key] !== null) mine[key] = o[key];
  }
  return { merged, conflicts, ours: mine, settlesToTheirs: settles };
}

/** The heads moved between an adoption's reading and its change: the pass reads afresh. */
class FloorAdoptionMoved extends Error {}

/** A pass rereads this many times while the document keeps moving under it; the next change event runs it again. */
const ADOPTION_REREADS = 8;

/** What an adoption pass reads beside the overlay store. */
export interface FloorAdoptionPorts {
  /** The floor bag holding a title now (null: the floor carries none), by index alone. */
  readonly bagFor: (title: string) => FloorBag | null;
  /**
   * True where a layer beneath this overlay would answer the title once a tombstone leaves (or stands unread). Absent: every
   * tombstone keeps its hide.
   */
  readonly exposedBelow?: (title: string) => boolean;
  /** The island's floor swaps (`FloorHold.subscribe`): each names the titles whose floor CID moved, and a pass reads them. */
  readonly floorMoved?: (fn: (titles: readonly string[]) => void) => () => void;
  /** The envelope an entry's `floorBase` names, from the CAS (`FloorBag.openCid`); absent or null: the merge runs two-way. */
  readonly baseAt?: (cid: string) => Promise<LarTiddlerRecord | null>;
  /**
   * Stand one conflict draft in the bag's main wiki WORKING layer; false where this island reaches no such layer, and the
   * entry then waits untouched for an island that does. Absent: every conflicting entry waits.
   */
  readonly standDraft?: (draft: LarTiddlerRecord) => Promise<boolean>;
}

/** The draft record a collision stands: the merged record with the live edit's words at each conflict, in TW5's draft shape. */
function floorDraftOf(title: string, merge: FloorMerge): LarTiddlerRecord {
  const removed = merge.conflicts.filter((key) => merge.ours[key] === undefined);
  return {
    tiddler: {
      ...merge.ours,
      title: floorDraftTitle(title),
      "draft.of": title,
      "draft.title": title,
      "lar-conflict-actor": "live",
      "lar-conflict-fields": merge.conflicts.join(" "),
      "lar-conflict-live": "",
      ...(removed.length > 0 ? { "lar-conflict-removed": removed.join(" ") } : {}),
    } as LarTiddlerRecord["tiddler"],
  };
}

/**
 * THE ADOPTION RECONCILER (floor-design §18 G7; road step-5b §A): the floor takes back what it carries, and an entry canon
 * moved under merges three ways and never waits for a verb.
 *
 *   - A live entry whose whole authored record cuts to the floor's envelope CID retracts (`floorAdopts`).
 *   - An entry whose base differs from the floor's CID now merges (`floorMerge`) against the base envelope (`baseAt`): no
 *     conflict → it retracts where the merge settles to the floor, else rebases (`floorBase` = the new CID) carrying the merged
 *     fields. Conflicts → the human's values stand as one draft in the bag's main wiki working layer (`standDraft`), and the
 *     entry rebases carrying canon at each conflicting field (or retracts, where that equals the floor). An entry whose new
 *     floor record still rests unopened (PENDING) waits for the next pass.
 *   - The floor drops a title an entry was written over: the entry clears its base and stands born-live, the human's work
 *     kept as a live record. A later floor re-adding the title meets it with no base and merges two-way.
 *   - A tombstone retracts only where the floor carries the title no more and no layer beneath would surface it.
 *
 * `titles` narrows the pass to the titles a change named; absent, every entry the document holds (tombstones too). Drafts
 * stand before the change (a crash between leaves a draft and the entry unmoved, and the rerun stands the same draft); the
 * change rides on the heads it read, one family change whose final synchronous check (`guard`) refuses if the heads moved,
 * and the pass then reads afresh. Idempotent. Returns the titles it retracted or rebased.
 */
export async function adoptFloorUnder(store: LarTiddlerStore, ports: FloorAdoptionPorts, titles?: readonly string[]): Promise<string[]> {
  for (let attempt = 0; attempt < ADOPTION_REREADS; attempt++) {
    const heads = store.headsNow?.() ?? null;
    const named = titles ?? [
      ...new Set([...await store.listVisible(), ...((store as { listTombstoned?: () => readonly string[] }).listTombstoned?.() ?? [])]),
    ];
    const retracts: string[] = [];
    const rebases: LarTiddlerRecord[] = [];
    const rebase = (record: LarTiddlerRecord, tiddler: Record<string, unknown>, floorCid: string | null): void => {
      rebases.push({ tiddler: tiddler as LarTiddlerRecord["tiddler"], meta: { ...(record.meta ?? {}), [FLOOR_BASE_META]: floorCid } });
    };
    for (const title of named) {
      const record = await store.get(title);
      if (!record) continue;
      const bag = ports.bagFor(title);
      if (record.meta?.deleted === true) {
        if (bag === null && ports.exposedBelow && !ports.exposedBelow(title)) retracts.push(title);
        continue;
      }
      const floorCid = bag?.cidOf(title) ?? null;
      if (floorAdopts(record, floorCid)) { retracts.push(title); continue; }
      const base = floorBaseOf(record) ?? null;
      if (floorCid === base) continue;
      if (floorCid === null) { rebase(record, record.tiddler as Record<string, unknown>, null); continue; }
      const theirs = await bag!.open(title);
      if (!theirs || (theirs.tiddler as Record<string, unknown>)[FLOOR_CID_FIELD] !== undefined) continue;
      const baseRecord = base !== null ? (await ports.baseAt?.(base)) ?? null : null;
      const merge = floorMerge(title, baseRecord, record, theirs);
      if (merge.conflicts.length > 0 && !(await ports.standDraft?.(floorDraftOf(title, merge)))) continue;
      if (merge.settlesToTheirs) { retracts.push(title); continue; }
      rebase(record, merge.merged, floorCid);
    }
    if (retracts.length === 0 && rebases.length === 0) return [];
    const guard = (): void => {
      if (heads !== null && !headsEqual(store.headsNow?.() ?? [], heads)) throw new FloorAdoptionMoved();
    };
    try {
      if (store.writeFamily) await store.writeFamily(rebases, [], FLOOR_ADOPT_ORIGIN, { ...(retracts.length > 0 ? { retracts } : {}), guard });
      else {
        guard();
        for (const record of rebases) await store.put(record, FLOOR_ADOPT_ORIGIN);
        for (const title of retracts) await store.remove(title, FLOOR_ADOPT_ORIGIN);
      }
      return [...retracts, ...rebases.map((record) => record.tiddler.title)];
    } catch (error) {
      if (!(error instanceof FloorAdoptionMoved)) throw error;
    }
  }
  return [];
}

/**
 * Arm adoption on one overlay slot an island holds write reach into: a whole pass now (the attach, a restart, a release
 * remount: each mounts the manifest it selects), then the titles each later change names, and the titles each live floor
 * swap moved (`floorMoved`). Passes run one at a time; titles heard meanwhile gather for the next. Returns the disarm.
 */
export function armFloorAdoption(store: LarTiddlerStore, ports: FloorAdoptionPorts, onFault?: (error: unknown) => void): () => void {
  let running = false;
  let whole = true;
  const pending = new Set<string>();
  const drain = async (): Promise<void> => {
    if (running) return;
    running = true;
    try {
      while (whole || pending.size > 0) {
        const titles = whole ? undefined : [...pending];
        whole = false;
        pending.clear();
        await adoptFloorUnder(store, ports, titles);
      }
    } catch (error) {
      onFault?.(error);
    } finally {
      running = false;
    }
  };
  const unsubscribe = store.subscribe((change) => {
    if (change.record === null) return;
    pending.add(change.title);
    void drain();
  });
  const unfloor = ports.floorMoved?.((titles) => {
    for (const title of titles) pending.add(title);
    void drain();
  }) ?? (() => {});
  void drain();
  return () => { unsubscribe(); unfloor(); };
}
