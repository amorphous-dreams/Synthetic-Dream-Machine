/**
 * floor-bag — ONE BAG OF THE FLOOR, HELD WHOLE. A mount opens every envelope the bag's index names, verifies each against its CID
 * and its index entry (`resolveFloor`), and the bag answers every record whole from then on, synchronously: no record stands in a
 * wiki without its text. A bag arrives whole, or its mount refuses by name, or (an island's mount alone) the bag stands with what
 * arrived and names what it still lacks (`FloorBag.arriving`). The index keeps each title's envelope CID, so a swap, a merge and an
 * overlay's base name a record by CID with nothing reopened.
 */
import { canonText, floorPlainForm, openFloorEnvelope, FloorEnvelopeRefusal } from "./floor-envelope.js";
import { sha256HexBytesSync } from "./crypto.js";
import { hasOwnEntry, ownEntry } from "./stored-value.js";
import type { FloorIndex, FloorIndexEntry } from "./floor-manifest.js";
import type { ChangeOrigin, LarTiddlerChange, LarTiddlerRecord, LarTiddlerStore, MemeProjection } from "./tiddler-store.js";

const encoder = new TextEncoder();

/** One record's index entry: its envelope CID and its canonical plain fields less `text`. The cutter and an in-memory bag share it. */
export function floorIndexEntryOf(tiddler: LarTiddlerRecord): FloorIndexEntry & { readonly envelope: Uint8Array } {
  const plain = floorPlainForm(tiddler);
  const envelope = encoder.encode(canonText(plain));
  const { text: _body, ...fields } = plain.tiddler as Record<string, unknown>;
  return { cid: sha256HexBytesSync(envelope), fields, envelope };
}

/** Where an island names a bag still travelling to it: this prefix, then the bag's address. */
export const ARRIVING_PREFIX = "$:/temp/lares/arriving/" as const;

/** What a bag still waits for: its index's CID, and the titles that stay out until their bytes come (none named: the whole bag travels). */
export interface FloorArriving {
  readonly version: string;
  readonly titles: readonly string[];
  /** Those of `titles` the house got asked for and does not hold: it answered to the end and left them out. It may gain them later. */
  readonly lacked?: readonly string[];
}

/** One bag of the floor: every record whole, beside the index that names each by CID. */
export interface FloorBag {
  readonly slug: string;
  readonly index: FloorIndex;
  /** Present while records of this bag still travel. `has` and `titles` name the records that stand; `cidOf` reads the index, so it names a travelling one too. */
  readonly arriving?: FloorArriving;
  has(title: string): boolean;
  /** The envelope CID the index names for `title`, or null where the bag carries no such title. */
  cidOf(title: string): string | null;
  titles(): readonly string[];
  /** The record, whole; null where the bag carries no such title. */
  read(title: string): LarTiddlerRecord | null;
  /**
   * The envelope a CID names, opened and verified through this bag's CAS, whichever floor cut it (a three-way merge reads an
   * overlay entry's base here); null where no CAS this shore reaches holds it.
   */
  openCid(cid: string): Promise<LarTiddlerRecord | null>;
}

/**
 * OPEN ONE ENVELOPE AGAINST ITS INDEX ENTRY: verify bytes by CID, then require the record's title and every field but `text`
 * to equal the entry's. Throws `FloorEnvelopeRefusal` naming the fault.
 */
export function openIndexedEnvelope(bytes: Uint8Array, title: string, entry: FloorIndexEntry): LarTiddlerRecord {
  const record = openFloorEnvelope(bytes, entry.cid);
  const { text: _body, ...fields } = floorPlainForm(record).tiddler as Record<string, unknown>;
  if (record.tiddler.title !== title || canonText(fields) !== canonText(entry.fields)) {
    throw new FloorEnvelopeRefusal("floor-envelope-malformed", `envelope ${entry.cid} holds other fields than its index entry for ${title}`);
  }
  return record;
}

/** A bag over its verified index and the records a mount opened whole; `fetch` reads an older floor's envelope for `openCid`. */
export function floorBag(slug: string, index: FloorIndex, records: Readonly<Record<string, LarTiddlerRecord>>, fetch: (cid: string) => Promise<Uint8Array | null>, arriving?: FloorArriving): FloorBag {
  const titles = Object.freeze(Object.keys(records));
  const read = (title: string): LarTiddlerRecord | null => (hasOwnEntry(records, title) ? ownEntry(records, title) ?? null : null);
  return {
    slug,
    index,
    ...(arriving ? { arriving } : {}),
    has: (title) => read(title) !== null,
    cidOf: (title) => (hasOwnEntry(index, title) ? ownEntry(index, title)?.cid ?? null : null),
    titles: () => titles,
    read,
    async openCid(cid) {
      const bytes = await fetch(cid).catch(() => null);
      return bytes ? openFloorEnvelope(bytes, cid) : null;
    },
  };
}

/** A bag over records already whole in memory (a packed edition, a test). Its index (and each envelope CID) computes on first ask. */
export function floorBagOfTiddlers(slug: string, records: Readonly<Record<string, LarTiddlerRecord>>): FloorBag {
  const titles = Object.freeze(Object.keys(records));
  const cids = new Map<string, string>();
  let index: FloorIndex | null = null;
  const tiddlerOf = (title: string): LarTiddlerRecord | null => (hasOwnEntry(records, title) ? ownEntry(records, title) ?? null : null);
  const cidOf = (title: string): string | null => {
    const tiddler = tiddlerOf(title);
    if (!tiddler) return null;
    let cid = cids.get(title);
    if (cid === undefined) { cid = floorIndexEntryOf(tiddler).cid; cids.set(title, cid); }
    return cid;
  };
  return {
    slug,
    get index(): FloorIndex {
      if (!index) {
        const built: Record<string, FloorIndexEntry> = {};
        for (const title of titles) { const { cid, fields } = floorIndexEntryOf(tiddlerOf(title)!); built[title] = { cid, fields }; }
        index = Object.freeze(built);
      }
      return index;
    },
    has: (title) => tiddlerOf(title) !== null,
    cidOf,
    titles: () => titles,
    read: tiddlerOf,
    // The records answer the CIDs they cut alone: an older floor's envelope rests in no CAS these records reach.
    openCid: async (cid) => titles.map(tiddlerOf).find((tiddler, i) => tiddler !== null && cidOf(titles[i]!) === cid) ?? null,
  };
}

export class FloorWriteRefusal extends Error {
  readonly code = "floor-write" as const;
  readonly title: string;
  constructor(title: string) {
    super(`The floor takes no write for "${title}"; the edit copies up into the wiki's own working layer.`);
    this.name = "FloorWriteRefusal";
    this.title = title;
  }
}

/**
 * THE FLOOR'S READ FACE: the bags stacked in order (the first bag holding a title answers) over an optional base store. `get`
 * and `readNow` answer the bag's record, whole. `listVisible` reads the indexes. Every write refuses: the floor takes none.
 */
export function floorReadFace(opts: {
  readonly bags: readonly FloorBag[] | FloorHold;
  readonly base?: LarTiddlerStore;
}): LarTiddlerStore & { markSyncComplete(): void } {
  const hold = Array.isArray(opts.bags) ? null : opts.bags as FloorHold;
  const bagsNow = (): readonly FloorBag[] => hold ? hold.bags() : opts.bags as readonly FloorBag[];
  const bagFor = (title: string): FloorBag | null => bagsNow().find((bag) => bag.has(title)) ?? null;
  const baseReader = opts.base as (LarTiddlerStore & { readNow?: (title: string) => { record: LarTiddlerRecord | null; heads?: readonly string[] } }) | undefined;
  const syncing = opts.base as (LarTiddlerStore & { markSyncComplete?: () => void }) | undefined;
  /**
   * A SWAPPED FLOOR SPEAKS ITS MOVED TITLES AS ONE FAMILY (floor-design §18 G7), read against ONE published floor generation:
   * the new floor's record where it carries the title, else whatever the base beneath holds, else a withdrawal (null). The base
   * reads start together; when the floor swaps again while they wait, the family reads afresh against the newer floor (no clock
   * decides), so no reader meets a family half of one floor and half of another. A swap the base never answers for speaks at once.
   */
  const speakSwap = async (moved: readonly string[], family: (changes: LarTiddlerChange[]) => void): Promise<void> => {
    for (;;) {
      const generation = hold!.generation();
      const beneath = moved.filter((title) => !bagFor(title));
      const read = beneath.length === 0 || !opts.base ? [] : await Promise.all(beneath.map((title) => Promise.resolve(opts.base!.get(title))));
      if (hold!.generation() !== generation) continue;
      const base = new Map(beneath.map((title, i) => [title, read[i] ?? null] as const));
      family(moved.map((title) => {
        const bag = bagFor(title);
        if (bag) return { title, record: bag.read(title), origin: FLOOR_SWAP_ORIGIN };
        const record = base.get(title) ?? null;
        return { title, record: record && !record.meta?.deleted ? record : null, origin: FLOOR_SWAP_ORIGIN };
      }));
      return;
    }
  };
  const hear = (one: (change: LarTiddlerChange) => void, family: (changes: LarTiddlerChange[]) => void): (() => void) => {
    const offBase = opts.base?.subscribe((change) => { if (!bagFor(change.title)) one(change); }) ?? (() => {});
    const offHold = hold?.subscribe((moved) => { void speakSwap(moved, family); }) ?? (() => {});
    return () => { offBase(); offHold(); };
  };
  return {
    async get(title) { const bag = bagFor(title); return bag ? bag.read(title) : (opts.base?.get(title) ?? null); },
    // lar:///engine.residency.resolves reads a floor with no base as synchronously as a mounted base can answer.
    ...(opts.base === undefined || typeof baseReader?.readNow === "function" ? {
      readNow(title: string) { const bag = bagFor(title); return bag ? { record: bag.read(title) } : baseReader?.readNow?.(title) ?? { record: null }; },
    } : {}),
    async listVisible() {
      const seen = new Set<string>();
      const visible: string[] = [];
      for (const bag of bagsNow()) for (const title of bag.titles()) {
        if (seen.has(title)) continue;
        seen.add(title);
        visible.push(title);
      }
      for (const title of await opts.base?.listVisible() ?? []) {
        if (seen.has(title)) continue;
        seen.add(title);
        const record = await opts.base!.get(title);
        if (record && !record.meta?.deleted) visible.push(title);
      }
      return visible;
    },
    async put(record) { throw new FloorWriteRefusal(record.tiddler.title); },
    async tombstone(title) { throw new FloorWriteRefusal(title); },
    async remove(title) { throw new FloorWriteRefusal(title); },
    subscribe(fn: (change: LarTiddlerChange) => void) {
      return hear((change) => fn(change), (family) => { for (const change of family) fn(change); });
    },
    // THE SWAP AS ONE FAMILY: a projection hears a swap's whole moved set through its changeset door, one grain the shore lands in
    // one slice; one with no changeset door hears the same family title by title, in one synchronous run.
    addProjection(p: MemeProjection) {
      return hear((change) => p.onUriChanged(change), (family) => {
        if (typeof p.onChangeset === "function") p.onChangeset(family);
        else for (const change of family) p.onUriChanged(change);
      });
    },
    markSyncComplete() { syncing?.markSyncComplete?.(); },
    async getHeads() { return null; },
  };
}

/** The origin a swapped floor's re-read rides: the floor moved, no hand wrote. */
export const FLOOR_SWAP_ORIGIN: ChangeOrigin = { kind: "canon-hydrate", receipt: "floor-swap" };

/** What one swap moved: every title whose envelope CID differs between the floors, and those the new floor carries no more. */
export interface FloorSwapped {
  readonly moved: readonly string[];
  readonly withdrawn: readonly string[];
}

/**
 * THE FLOOR AN ISLAND HOLDS, SWAPPABLE LIVE (floor-design §4, §14 Q2, §18 G7): every read face, overlay and adoption pass
 * asks it for the bags now. `swap` publishes the new floor first, then tells each listener the titles that moved, so a
 * record never disappears between the two floors. No clock: the house's hint (a re-cut that moved) drives each swap.
 */
export interface FloorHold {
  bags(): readonly FloorBag[];
  /** The published floor's generation: it moves at each swap that moves a title, so a reader names the floor it read. */
  generation(): number;
  swap(next: readonly FloorBag[]): FloorSwapped;
  subscribe(fn: (moved: readonly string[]) => void): () => void;
  /** The bags still travelling to this island: those of the floor it holds, or of the next one it waits for (`awaits`). */
  arriving(): readonly FloorBag[];
  /** Name the floor this island waits for while the one it holds keeps answering; an empty list waits for none. */
  awaits(next: readonly FloorBag[]): void;
  /** Hear each move of `arriving`. */
  onArriving(fn: () => void): () => void;
}

/** Hold `initial` as the island's floor; a swap names its moved and withdrawn titles. */
export function floorHold(initial: readonly FloorBag[]): FloorHold {
  let current = initial;
  let generation = 0;
  const listeners = new Set<(moved: readonly string[]) => void>();
  const waiting = new Set<() => void>();
  const travelling = (bags: readonly FloorBag[]): readonly FloorBag[] => bags.filter((bag) => bag.arriving !== undefined);
  let arriving = travelling(initial);
  const awaits = (next: readonly FloorBag[]): void => {
    const now = travelling(next);
    if (now.length === 0 && arriving.length === 0) return;
    arriving = now;
    for (const fn of [...waiting]) fn();
  };
  const cidIn = (bags: readonly FloorBag[], title: string): string | null => {
    for (const bag of bags) if (bag.has(title)) return bag.cidOf(title);
    return null;
  };
  return {
    bags: () => current,
    generation: () => generation,
    swap(next) {
      const prior = current;
      const titles = new Set<string>([...prior.flatMap((b) => b.titles()), ...next.flatMap((b) => b.titles())]);
      const moved = [...titles].filter((title) => cidIn(prior, title) !== cidIn(next, title)).sort();
      const withdrawn = moved.filter((title) => cidIn(next, title) === null);
      current = next;
      if (moved.length > 0) generation++;
      if (moved.length > 0) for (const fn of [...listeners]) fn(moved);
      awaits(next);
      return { moved, withdrawn };
    },
    subscribe(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    arriving: () => arriving,
    awaits,
    onArriving(fn) { waiting.add(fn); return () => { waiting.delete(fn); }; },
  };
}
