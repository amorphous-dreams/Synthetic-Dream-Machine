/**
 * floor-overlay — A LIVE CANON DOCUMENT HOLDS ONLY WHAT SOMEONE CHANGED (floor-design §5, §17 C0.4). Each write into a canon
 * bag's live document lands as an overlay entry over the floor, whole, and covers it. A write whose record equals
 * its floor record clears the overlay entry (a hard retract, never a kāpae tombstone), so the floor answers beneath and no canon
 * byte rests twice. Equality reads the whole authored record, hot stamps included (floor-design §18 G7): the stamps merge
 * last-writer-wins and never raise a draft, yet a record whose stamps differ from the floor's stays an overlay entry.
 */
import { floorEnvelopeCid } from "./floor-envelope.js";
import { floorEntryOf } from "./floor-manifest.js";
import type { FloorBag } from "./floor-bag.js";
import type { ChangeOrigin, LarTiddlerRecord, LarTiddlerStore, LarWriteOptions } from "./tiddler-store.js";
import { headsEqual } from "./wiki-recipe.js";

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

/** What one overlay write does: clear the entry (the record equals its floor), or put the record. */
export type FloorOverlayWrite =
  | { readonly act: "clear"; readonly title: string }
  | { readonly act: "put"; readonly record: LarTiddlerRecord };

/**
 * THE ONE DECISION every live canon write passes: `floorCid` names the envelope CID the floor's index holds under the same title
 * (null where the floor carries none), so no envelope opens to decide. Equal whole to the floor now clears (G7); any other record stands. Pure.
 */
export function floorOverlayWrite(record: LarTiddlerRecord, floorCid: string | null): FloorOverlayWrite {
  return floorAdopts(record, floorCid) ? { act: "clear", title: record.tiddler.title } : { act: "put", record };
}

/**
 * A live canon slot's store, writing as an overlay over the floor: every put and family put passes `floorOverlayWrite` against
 * the floor bag holding the title (`bagFor`), a clear riding as a retract inside the same change where the store writes families
 * atomically. Every other door reads through to the store as it stands.
 */
export function floorOverlayStore<S extends LarTiddlerStore>(store: S, bagFor: (title: string) => FloorBag | null): S {
  const decide = (record: LarTiddlerRecord): FloorOverlayWrite => floorOverlayWrite(record, bagFor(record.tiddler.title)?.cidOf(record.tiddler.title) ?? null);
  const split = (puts: readonly LarTiddlerRecord[]): { kept: LarTiddlerRecord[]; cleared: string[] } => {
    const kept: LarTiddlerRecord[] = [];
    const cleared: string[] = [];
    for (const record of puts) {
      const write = decide(record);
      if (write.act === "clear") cleared.push(write.title);
      else kept.push(write.record);
    }
    return { kept, cleared };
  };
  const put = async (record: LarTiddlerRecord, origin: ChangeOrigin, options?: LarWriteOptions): Promise<void> => {
    const write = decide(record);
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

/** The origin every adoption retract rides: the floor took the record back, no hand wrote. */
export const FLOOR_ADOPT_ORIGIN: ChangeOrigin = { kind: "canon-hydrate", receipt: "floor-adopt" };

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
