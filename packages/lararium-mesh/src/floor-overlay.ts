/**
 * floor-overlay — A LIVE CANON DOCUMENT HOLDS ONLY WHAT SOMEONE CHANGED (floor-design §5, §17 C0.4). Each write into a canon
 * bag's live document lands as an overlay entry over the floor: it carries `meta.floorBase`, the envelope CID
 * (`floor-envelope`) of the floor record it was written over, and a record born live carries none. A write whose record equals
 * its floor record clears the overlay entry (a hard retract, never a kāpae tombstone), so the floor answers beneath and no canon
 * byte rests twice. Equality reads the whole authored record, hot stamps included (floor-design §18 G7): the stamps merge
 * last-writer-wins and never raise a draft, yet a record whose stamps differ from the floor's stays an overlay entry.
 */
import { floorEnvelopeCid } from "./floor-envelope.js";
import { floorRowOf } from "./floor-manifest.js";
import { FLOOR_CID_FIELD, withoutFloorMarkers, type FloorBag } from "./floor-bag.js";
import type { ChangeOrigin, LarTiddlerRecord, LarTiddlerStore, LarWriteOptions } from "./tiddler-store.js";

/** The meta key an overlay entry names its floor base under. */
export const FLOOR_BASE_META = "floorBase" as const;
/** A record's floor-comparable CID: its floor row (`floorRowOf`: tiddler fields alone, residency stamps out), the whole authored record. */
function settledCid(title: string, record: LarTiddlerRecord): string | null {
  const row = floorRowOf(title, record);
  return row ? floorEnvelopeCid(row) : null;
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
  if (floorCid !== null && record.meta?.deleted !== true && settledCid(title, { tiddler }) === floorCid) return { act: "clear", title };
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
      if (prop === "put") return put;
      if (prop === "writeFamily" && writeFamily) return writeFamily;
      const value = Reflect.get(target, prop, receiver);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

/** One overlay entry canon moved under: its bag, its title, the floor CID it was written over (null: written over absence, born live or rebased), and the floor's CID now (null: the floor carries the title no more). */
export interface FloorMovedUnder {
  readonly bag: string;
  readonly title: string;
  readonly base: string | null;
  readonly floor: string | null;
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
    if (floor !== base) out.push({ bag, title, base, floor });
  }
  return out;
}
