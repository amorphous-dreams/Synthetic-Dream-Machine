/**
 * floor-overlay — A LIVE CANON DOCUMENT HOLDS ONLY WHAT SOMEONE CHANGED (floor-design §5, §17 C0.4). Each write into a canon
 * bag's live document lands as an overlay entry over the floor: it carries `meta.floorBase`, the envelope CID
 * (`floor-envelope`) of the floor record it was written over, and a record born live carries none. A write whose record equals
 * its floor record clears the overlay entry (a hard retract, never a kāpae tombstone), so the floor answers beneath and no canon
 * byte rests twice. Equality reads the whole authored record, hot stamps included (floor-design §18 G7): the stamps merge
 * last-writer-wins and never raise a draft, yet a record whose stamps differ from the floor's stays an overlay entry.
 */
import { oneMerge } from "./one-merge.js";
import { canonText, floorEnvelopeCid, floorPlainForm } from "./floor-envelope.js";
import { floorEntryOf } from "./floor-manifest.js";
import type { FloorBag } from "./floor-bag.js";
import type { ChangeOrigin, LarTiddlerRecord, LarTiddlerStore, LarWriteOptions } from "./tiddler-store.js";
import { headsEqual } from "./wiki-recipe.js";
import { STAMP_FIELDS } from "./field-form.js";
import { parallelDraftTitle } from "./parallel-drafts.js";

/** The meta key an overlay entry names its floor base under. */
export const FLOOR_BASE_META = "floorBase" as const;
/** A record's floor-comparable CID: its floor tiddler (`floorEntryOf`: tiddler fields alone, residency stamps out), the whole authored record. */
function settledCid(title: string, record: LarTiddlerRecord): string | null {
  const tiddler = floorEntryOf(title, record);
  return tiddler ? floorEnvelopeCid(tiddler) : null;
}

/**
 * THE ONE COMPARISON a put-time clear and an adoption share (floor-design §18 G7): the entry's whole authored record (its floor
 * tiddler: tiddler fields alone, hot stamps counted, `meta` and residency stamps out) cuts to the floor's envelope CID under that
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
 * An overlay entry's captured base (floor-design §18 G6): `undefined` names a record born live (no floor tiddler stood when it was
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
 * (null where the floor carries none), so no envelope opens to decide. Equal whole to the floor now -> clear (G7). Otherwise the base: an entry already standing (`prior`)
 * keeps the base it captured, so a later floor never becomes its base merely by an edit (G6; adoption's merge rebases); a fresh
 * entry captures the floor's CID, or absence where the floor carries none. Pure.
 */
export function floorOverlayWrite(record: LarTiddlerRecord, floorCid: string | null, prior?: { readonly base: FloorBase }): FloorOverlayWrite {
  const title = record.tiddler.title;
  const tiddler = record.tiddler;
  const { [FLOOR_BASE_META]: _stale, ...rest } = (record.meta ?? {}) as Record<string, unknown>;
  void _stale;
  if (floorAdopts({ tiddler, ...(record.meta ? { meta: record.meta } : {}) }, floorCid)) return { act: "clear", title };
  const base: FloorBase = prior ? prior.base : (floorCid ?? undefined);
  if (base === undefined) return { act: "put", record: Object.keys(rest).length > 0 || record.meta ? { tiddler, meta: rest } : { tiddler } };
  return { act: "put", record: { tiddler, meta: { ...rest, [FLOOR_BASE_META]: base } } };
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
    return floorOverlayWrite(record, bag?.cidOf(title) ?? null, prior);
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
      if (prop === "put") return put;
      if (prop === "writeFamily" && writeFamily) return writeFamily;
      const value = Reflect.get(target, prop, receiver);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

/** The origin every adoption retract rides: the floor took the record back, no hand wrote. */
export const FLOOR_ADOPT_ORIGIN: ChangeOrigin = { kind: "canon-hydrate", receipt: "floor-adopt" };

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
 * AN EDIT MEETS A NEW CANON BY AUTOMERGE'S OWN RULES (`one-merge.ts`; lar:///ha.ka.ba/course/one-merge-stands-behind-the-shore): base = the
 * envelope the entry was written over, ours = the overlay entry, theirs = the new floor record. Edits of other fields, other lines or other tags
 * weave; where both claim one line or one short field, canon's stands on the title and the live edit's in the draft. Base absent (no CAS holds it,
 * or the entry was born live): every field both sides write differently clashes. A field one side alone holds stays on purpose: nobody can tell a field the person
 * added from one canon dropped, and words kept cost less than words lost. Hot stamps (created, creator, modified, modifier) never clash and
 * no clock picks them: they follow THEIRS where the merge settles to the floor, so the entry retracts, else OURS. Pure.
 */
export function floorMerge(title: string, base: LarTiddlerRecord | null, ours: LarTiddlerRecord, theirs: LarTiddlerRecord): FloorMerge {
  const fieldsOf = (record: LarTiddlerRecord | null): Record<string, unknown> => (record ? (floorEntryOf(title, record)?.tiddler ?? {}) as Record<string, unknown> : {});
  const b = fieldsOf(base), o = fieldsOf(ours), t = fieldsOf(theirs);
  const { merged, conflicts, ours: mine } = oneMerge(title, b, o, t);
  const settles = [...new Set([...Object.keys(merged), ...Object.keys(t)])].every((key) => key === "title" || STAMP_FIELDS.has(key) || fieldText(merged[key], title, key) === fieldText(t[key], title, key));
  const stampsOf = settles ? t : o;
  for (const key of STAMP_FIELDS) {
    delete merged[key]; delete mine[key];
    if (stampsOf[key] !== undefined && stampsOf[key] !== null) merged[key] = stampsOf[key];
    if (o[key] !== undefined && o[key] !== null) mine[key] = o[key];
  }
  return { merged, conflicts, ours: mine, settlesToTheirs: settles };
}

/** The heads moved between an adoption's reading and its change: the pass lands nothing and its drain reads afresh. */
class FloorAdoptionMoved extends Error {}

/** What a pass returns when the heads moved under it: nothing landed, and the caller re-queues the pass's titles. */
export const FLOOR_ADOPTION_MOVED = "moved" as const;

/** What an adoption pass reads beside the overlay store. */
export interface FloorAdoptionPorts {
  /** The floor bag whose index names a title now, whether or not its bytes have arrived, or one whose index still travels; null: the floor carries none. */
  readonly bagFor: (title: string) => FloorBag | null;
  /**
   * True where a layer beneath this overlay would answer the title once a tombstone leaves (or stands unread). Absent: every
   * tombstone keeps its hide.
   */
  readonly exposedBelow?: (title: string) => boolean;
  /** The island's floor swaps (`FloorHold.subscribe`): each names the titles whose floor CID moved, and a pass reads them. */
  readonly floorMoved?: (fn: (titles: readonly string[]) => void) => () => void;
}

/** The draft record a collision stands: the merged record with the live edit's words at each conflict, in TW5's draft shape. */
export function floorDraftOf(title: string, merge: FloorMerge): LarTiddlerRecord {
  const removed = merge.conflicts.filter((key) => merge.ours[key] === undefined);
  return {
    tiddler: {
      ...merge.ours,
      title: floorDraftTitle(title),
      "draft.of": title,
      "draft.title": title,
      "lar-conflict-actor": "an edit made before canon changed",
      "lar-conflict-fields": merge.conflicts.join(" "),
      "lar-conflict-live": "",
      ...(removed.length > 0 ? { "lar-conflict-removed": removed.join(" ") } : {}),
    } as LarTiddlerRecord["tiddler"],
  };
}

/**
 * THE FLOOR TAKES BACK WHAT IT CARRIES. A layer holds whole tiddlers and the recipe says which shows, so an entry that says other words
 * than the floor covers it, whatever the floor says next: nothing weaves the two and no draft stands
 * (lar:///ha.ka.ba/memory/rulings/three-layers-one-merge). An entry whose whole authored record cuts to the floor's envelope CID adds
 * nothing and retracts (`floorAdopts`). A tombstone retracts only where the floor carries the title no more and no layer beneath
 * would surface it.
 *
 * `titles` narrows the pass to the titles a change named; absent, every entry the document holds (tombstones too). The
 * change rides on the heads it read, one family change whose final synchronous check (`guard`) refuses if the heads moved;
 * the pass then returns `FLOOR_ADOPTION_MOVED` and its drain re-queues it (no reread loop here). Idempotent. Returns the
 * titles it retracted.
 */
export async function adoptFloorUnder(
  store: LarTiddlerStore,
  ports: FloorAdoptionPorts,
  titles?: readonly string[],
): Promise<string[] | typeof FLOOR_ADOPTION_MOVED> {
  const heads = store.headsNow?.() ?? null;
  const named = titles ?? [
    ...new Set([...await store.listVisible(), ...((store as { listTombstoned?: () => readonly string[] }).listTombstoned?.() ?? [])]),
  ];
  const retracts: string[] = [];
  for (const title of named) {
    const record = await store.get(title);
    if (!record) continue;
    const bag = ports.bagFor(title);
    // A PAGE STILL TRAVELLING DECIDES NOTHING: its arrival names the title again, and that pass reads.
    if (bag !== null && !bag.has(title)) continue;
    if (record.meta?.deleted === true) {
      if (bag === null && ports.exposedBelow && !ports.exposedBelow(title)) retracts.push(title);
      continue;
    }
    if (floorAdopts(record, bag?.cidOf(title) ?? null)) retracts.push(title);
  }
  if (retracts.length === 0) return [];
  const guard = (): void => {
    if (heads !== null && !headsEqual(store.headsNow?.() ?? [], heads)) throw new FloorAdoptionMoved();
  };
  try {
    if (store.writeFamily) await store.writeFamily([], [], FLOOR_ADOPT_ORIGIN, { retracts, guard });
    else {
      guard();
      for (const title of retracts) await store.remove(title, FLOOR_ADOPT_ORIGIN);
    }
    return retracts;
  } catch (error) {
    if (!(error instanceof FloorAdoptionMoved)) throw error;
    return FLOOR_ADOPTION_MOVED;
  }
}

/**
 * Arm adoption on one overlay slot an island holds write reach into: a whole pass now (the attach, a restart, a release
 * remount: each mounts the manifest it selects), then the titles each later change names, and the titles each live floor
 * swap moved (`floorMoved`). Passes run one at a time; titles heard meanwhile gather for the next, and a pass the heads moved
 * under re-queues its own titles (a whole pass stays whole), since a removal-only race raises no change this drain hears.
 * Returns the disarm.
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
        if ((await adoptFloorUnder(store, ports, titles)) !== FLOOR_ADOPTION_MOVED) continue;
        if (titles === undefined) whole = true;
        else for (const title of titles) pending.add(title);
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
