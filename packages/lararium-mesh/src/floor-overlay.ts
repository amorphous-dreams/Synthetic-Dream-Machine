/**
 * floor-overlay — A LIVE CANON DOCUMENT HOLDS ONLY WHAT SOMEONE CHANGED (floor-design §5, §17 C0.4). Each write into a canon
 * bag's live document lands as an overlay entry over the floor: it carries `meta.floorBase`, the envelope CID
 * (`floor-envelope`) of the floor record it was written over, and a record born live carries none. A write whose record equals
 * its floor record clears the overlay entry (a hard retract, never a kāpae tombstone), so the floor answers beneath and no canon
 * byte rests twice. The hot stamps (created, creator, modified, modifier) never decide equality: they merge last-writer-wins.
 */
import { floorEnvelopeCid } from "./floor-envelope.js";
import { floorRowOf } from "./floor-manifest.js";
import type { ChangeOrigin, LarTiddlerRecord, LarTiddlerStore, LarWriteOptions } from "./tiddler-store.js";

/** The meta key an overlay entry names its floor base under. */
export const FLOOR_BASE_META = "floorBase" as const;
/** The stamps that merge last-writer-wins and never make a record differ from its floor. */
const HOT_STAMPS: ReadonlySet<string> = new Set(["created", "creator", "modified", "modifier"]);

/** A record's floor-comparable CID: its floor row (`floorRowOf`: tiddler fields alone, residency stamps out) with the hot stamps out. */
function settledCid(title: string, record: LarTiddlerRecord): string | null {
  const row = floorRowOf(title, record);
  if (!row) return null;
  const tiddler: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row.tiddler as Record<string, unknown>)) if (!HOT_STAMPS.has(key)) tiddler[key] = value;
  return floorEnvelopeCid({ tiddler: tiddler as LarTiddlerRecord["tiddler"] });
}

/** What one overlay write does: clear the entry (the record equals its floor), or put the record carrying its floor base. */
export type FloorOverlayWrite =
  | { readonly act: "clear"; readonly title: string }
  | { readonly act: "put"; readonly record: LarTiddlerRecord };

/**
 * THE ONE DECISION every live canon write passes: `floor` names the record the floor holds under the same title (null where the
 * title stands born live). Equal past the hot stamps -> clear; else the record with `meta.floorBase` set to the floor record's
 * envelope CID (born live: the record as it came, any stale base dropped). Pure.
 */
export function floorOverlayWrite(record: LarTiddlerRecord, floor: LarTiddlerRecord | null): FloorOverlayWrite {
  const title = record.tiddler.title;
  const { [FLOOR_BASE_META]: _stale, ...rest } = (record.meta ?? {}) as Record<string, unknown>;
  void _stale;
  const floorRow = floor ? floorRowOf(title, floor) : null;
  if (!floorRow || record.meta?.deleted === true) {
    return { act: "put", record: Object.keys(rest).length > 0 || record.meta ? { tiddler: record.tiddler, meta: rest } : { tiddler: record.tiddler } };
  }
  if (settledCid(title, record) === settledCid(title, floorRow)) return { act: "clear", title };
  return { act: "put", record: { tiddler: record.tiddler, meta: { ...rest, [FLOOR_BASE_META]: floorEnvelopeCid(floorRow) } } };
}

/**
 * A live canon slot's store, writing as an overlay over the floor: every put and family put passes `floorOverlayWrite`, a clear
 * riding as a retract inside the same change where the store writes families atomically. Every other door reads through to
 * the store as it stands.
 */
export function floorOverlayStore<S extends LarTiddlerStore>(store: S, floorRowFor: (title: string) => LarTiddlerRecord | null): S {
  const split = (puts: readonly LarTiddlerRecord[]): { kept: LarTiddlerRecord[]; cleared: string[] } => {
    const kept: LarTiddlerRecord[] = [];
    const cleared: string[] = [];
    for (const record of puts) {
      const write = floorOverlayWrite(record, floorRowFor(record.tiddler.title));
      if (write.act === "clear") cleared.push(write.title);
      else kept.push(write.record);
    }
    return { kept, cleared };
  };
  const put = async (record: LarTiddlerRecord, origin: ChangeOrigin, options?: LarWriteOptions): Promise<void> => {
    const write = floorOverlayWrite(record, floorRowFor(record.tiddler.title));
    if (write.act === "put") return store.put(write.record, origin, options);
    if (await store.get(write.title) === null) return;
    return store.remove(write.title, origin);
  };
  const writeFamily = typeof store.writeFamily === "function"
    ? async (puts: readonly LarTiddlerRecord[], tombstones: readonly string[], origin: ChangeOrigin, options?: LarWriteOptions): Promise<void> => {
      const { kept, cleared } = split(puts);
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

/** One overlay entry canon moved under: its bag, its title, the floor CID it was written over, and the floor's CID now (null: the floor carries the title no more). */
export interface FloorMovedUnder {
  readonly bag: string;
  readonly title: string;
  readonly base: string;
  readonly floor: string | null;
}

/**
 * MOVED-UNDER (floor-design §6, §14 Q1): an overlay entry whose `meta.floorBase` names another CID than the floor's record under
 * that title holds now. The record still resolves (the overlay over the new floor); the reading only names the set, and a person
 * answers each (keep and rebase, drop so the floor shows through, or fold into canon). Never blocks a wear. A record born live
 * (no base) never reads moved-under.
 */
export async function floorMovedUnder(bag: string, store: LarTiddlerStore, floorRowFor: (title: string) => LarTiddlerRecord | null): Promise<FloorMovedUnder[]> {
  const out: FloorMovedUnder[] = [];
  for (const title of await store.listVisible()) {
    const record = await store.get(title);
    const base = record?.meta?.[FLOOR_BASE_META];
    if (typeof base !== "string") continue;
    const floorRecord = floorRowFor(title);
    const floorRow = floorRecord ? floorRowOf(title, floorRecord) : null;
    const floor = floorRow ? floorEnvelopeCid(floorRow) : null;
    if (floor !== base) out.push({ bag, title, base, floor });
  }
  return out;
}
