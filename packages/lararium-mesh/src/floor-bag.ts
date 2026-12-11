/**
 * floor-bag — ONE BAG OF THE FLOOR, READ BY ITS INDEX (floor-design §18 G3, G2). The index names every title with its envelope
 * CID and its fields less `text`, so a reader lists, filters and plans with no body opened; a full read opens the title's
 * envelope by CID, verifies it against that CID and against the index entry, and keeps the record whole from then on.
 *
 * A record no read has opened answers as a SKINNY HEADER: the index fields in their VM form, `$floor-cid` naming the envelope
 * and `_is_skinny` raising TiddlyWiki's own lazy event (`getTiddlerText` fires `lazyLoad` for a skinny record with no text). Both
 * markers live in the VM alone: an overlay write strips them (`floor-overlay`), and the island's lazy resolver splices the
 * envelope's text and drops them. An envelope the shore holds no bytes for keeps the header standing (PENDING), never absence.
 *
 * A record TiddlyWiki needs before it starts (a plugin, a module, a `$:/` system record, a record a system tag gathers, a data
 * tiddler its data reader parses with no lazy event) opens whole at the mount (`floorBootRequired`): a plugin never boots partial, and the boot set reads its own text synchronously.
 * Where the boot set needs a record its fields can't name (a body that declares a wire), the cut marks its index entry `boot`,
 * and `floorBootRequired` reads that mark beside the fields.
 */
import { canonText, floorPlainForm, openFloorEnvelope, FloorEnvelopeRefusal } from "./floor-envelope.js";
import { sha256HexBytesSync } from "./crypto.js";
import { readFields } from "./field-form.js";
import { hasOwnEntry, ownEntry } from "./stored-value.js";
import { AFFORDANCE_TAG } from "./lar-uris.js";
import { FRAGMENT_PARENT_FIELD } from "./family.js";
import type { FloorIndex, FloorIndexEntry } from "./floor-manifest.js";
import type { ChangeOrigin, LarTiddlerChange, LarTiddlerRecord, LarTiddlerStore, MemeProjection } from "./tiddler-store.js";

/** The VM-only field a skinny floor header names its envelope CID under. */
export const FLOOR_CID_FIELD = "$floor-cid" as const;
/** TiddlyWiki's lazy marker: a record carrying it and no `text` reads "loading" and raises `lazyLoad`. */
export const SKINNY_FIELD = "_is_skinny" as const;

/**
 * Does this body name a papalohe wire (a `papalohe` sigil carrying both `listenable` and `subscribable`)? A superset of what the
 * reaction router's parser binds: a marked record the parser binds nothing from costs one open, and an unmarked one never holds a wire.
 */
export function namesPapaloheWire(text: unknown): boolean {
  if (typeof text !== "string" || !text.includes("papalohe")) return false;
  for (const call of text.matchAll(/<<~?\s*papalohe\b[^>]*>>/g)) {
    if (/\blistenable=/.test(call[0]) && /\bsubscribable=/.test(call[0])) return true;
  }
  return false;
}

/**
 * Does the boot set need this record for what its body says, where no field can name it? A body that declares a wire opens at
 * boot, so the wire registers and fires with no render; the cut marks such an entry `boot`.
 */
export function bodyOpensAtBoot(text: unknown): boolean {
  return namesPapaloheWire(text);
}

const encoder = new TextEncoder();

/** One record's index entry: its envelope CID and its canonical plain fields less `text`. The cutter and an in-memory bag share it. */
export function floorIndexEntryOf(tiddler: LarTiddlerRecord): FloorIndexEntry & { readonly envelope: Uint8Array } {
  const plain = floorPlainForm(tiddler);
  const envelope = encoder.encode(canonText(plain));
  const { text: body, ...fields } = plain.tiddler as Record<string, unknown>;
  return { cid: sha256HexBytesSync(envelope), fields, ...(bodyOpensAtBoot(body) ? { boot: true as const } : {}), envelope };
}

/** Data tiddler types TiddlyWiki reads through `getTiddlerData`, which reads `text` directly and raises no lazy event. */
const DATA_TYPES: ReadonlySet<string> = new Set(["application/json", "application/x-tiddler-dictionary"]);

/**
 * Does TiddlyWiki need this record's text before it starts, or read it by a road that raises no lazy event? Plugins, modules,
 * `$:/` system records, system-tagged records, data tiddlers (a palette, a JSON map), and any entry the cut marks `boot`.
 */
export function floorBootRequired(title: string, fields: Readonly<Record<string, unknown>>, boot?: true): boolean {
  if (boot === true || title.startsWith("$:/")) return true;
  if (typeof fields["plugin-type"] === "string" || typeof fields["module-type"] === "string") return true;
  if (typeof fields["type"] === "string" && DATA_TYPES.has(fields["type"])) return true;
  const tags = fields["tags"];
  const list = Array.isArray(tags) ? tags : typeof tags === "string" ? [tags] : [];
  return list.some((tag) => typeof tag === "string" && tag.includes("$:/tags/"));
}

/**
 * THE CARRIER FAMILIES OF ONE INDEX: each root wearing `AFFORDANCE_TAG` and every slot whose `$fragment-parent` chain reaches one.
 * The call reader routes every verb off their text and reads it by a road that raises no lazy event (`callReaderOf` reads the
 * fields, never `getTiddlerText`), so a skinny carrier spells nothing there: the mount opens these whole beside the boot set.
 */
export function carrierFamilyTitles(index: FloorIndex): ReadonlySet<string> {
  const wears = (fields: Readonly<Record<string, unknown>> | undefined): boolean => {
    const tags = fields?.["tags"];
    return Array.isArray(tags) ? tags.includes(AFFORDANCE_TAG) : tags === AFFORDANCE_TAG;
  };
  const known = new Map<string, boolean>();
  const reaches = (title: string): boolean => {
    const held = known.get(title);
    if (held !== undefined) return held;
    known.set(title, false);   // a parent chain that loops reaches no carrier
    const fields = hasOwnEntry(index, title) ? index[title]!.fields : undefined;
    const parent = fields?.[FRAGMENT_PARENT_FIELD];
    const found = wears(fields) || (typeof parent === "string" && parent !== title && reaches(parent));
    known.set(title, found);
    return found;
  };
  return new Set(Object.keys(index).filter(reaches));
}

const KAHEA_URI_CALL = /<<~\s*kahea\s+uri=`([^`]+)`\s*>>/g;
const KAHEA_AHU_CALL = /<<~\s*kahea\s+ahu\s+slot=`([^`]+)`\s+to=`([^`]+)`\s*>>/g;

/** The shared slots a text calls by `kahea` (``<<~ kahea uri=`…#/takes/container`>>``, or the `ahu slot=… to=…` spelling). */
export function kaheaCalledTitles(text: string): string[] {
  return [...[...text.matchAll(KAHEA_URI_CALL)].map((m) => m[1]!), ...[...text.matchAll(KAHEA_AHU_CALL)].map((m) => `${m[2]!}${m[1]!}`)];
}

/**
 * THE CALLED FAMILIES OF ONE INDEX: each title a carrier calls by `kahea` and every slot whose `$fragment-parent` chain reaches
 * one. A carrier's `#/takes` reads those shared slots in place (the affordance law's `#/takes/container`), by the same field road
 * that raises no lazy event, so the mount opens them whole beside the carriers that call them.
 */
export function calledFamilyTitles(index: FloorIndex, called: ReadonlySet<string>): ReadonlySet<string> {
  const known = new Map<string, boolean>();
  const reaches = (title: string): boolean => {
    const held = known.get(title);
    if (held !== undefined) return held;
    known.set(title, false);   // a parent chain that loops reaches no call
    const parent = hasOwnEntry(index, title) ? index[title]!.fields[FRAGMENT_PARENT_FIELD] : undefined;
    const found = called.has(title) || (typeof parent === "string" && parent !== title && reaches(parent));
    known.set(title, found);
    return found;
  };
  return new Set(Object.keys(index).filter(reaches));
}

/** A header's or a hydrated record's VM-only floor markers, dropped: what an authored write keeps. */
export function withoutFloorMarkers(tiddler: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const { [FLOOR_CID_FIELD]: cid, ...rest } = tiddler as Record<string, unknown>;
  // The header's own lazy marker leaves with the CID; an authored pointer keeps its marker (it names its body by `textCid` or a uri).
  if (cid !== undefined && rest["textCid"] === undefined && rest["_canonical_uri"] === undefined) delete rest[SKINNY_FIELD];
  return rest;
}

/** One bag of the floor, read by its index. */
export interface FloorBag {
  readonly slug: string;
  readonly index: FloorIndex;
  has(title: string): boolean;
  /** The envelope CID the index names for `title`, or null where the bag carries no such title. No envelope opens. */
  cidOf(title: string): string | null;
  titles(): readonly string[];
  /** The record as this bag holds it now, synchronously: whole where a read opened it, else its skinny header. */
  peek(title: string): LarTiddlerRecord | null;
  /** The record whole: opened by CID and verified (cached after). PENDING answers the skinny header; corrupt bytes throw. */
  open(title: string): Promise<LarTiddlerRecord | null>;
  /** Open every title (a face engine that hands its records to readers which read text synchronously). PENDING throws by name. */
  openAll(): Promise<void>;
  /**
   * The envelope a CID names, opened and verified through this bag's CAS, whichever floor cut it (a three-way merge reads an
   * overlay entry's base here); null where no CAS this shore reaches holds it.
   */
  openCid(cid: string): Promise<LarTiddlerRecord | null>;
}

/** A skinny header off one index entry: VM fields, the envelope CID, and TW5's lazy marker. */
function skinnyHeader(title: string, entry: FloorIndexEntry): LarTiddlerRecord {
  const fields = readFields({ ...entry.fields }) as Record<string, unknown>;
  return Object.freeze({ tiddler: Object.freeze({ ...fields, title, [FLOOR_CID_FIELD]: entry.cid, ...(fields[SKINNY_FIELD] === undefined ? { [SKINNY_FIELD]: "" } : {}) }) as LarTiddlerRecord["tiddler"] });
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

/** A bag read by its verified index, each envelope fetched through `fetch` on its first full read. `opened` seeds records already whole. */
export function floorBag(slug: string, index: FloorIndex, fetch: (cid: string) => Promise<Uint8Array | null>, opened?: Readonly<Record<string, LarTiddlerRecord>>): FloorBag {
  const whole = new Map<string, LarTiddlerRecord>(opened ? Object.entries(opened) : []);
  const headers = new Map<string, LarTiddlerRecord>();
  const titles = Object.freeze(Object.keys(index));
  const entryOf = (title: string): FloorIndexEntry | null => (hasOwnEntry(index, title) ? ownEntry(index, title) ?? null : null);
  const headerOf = (title: string, entry: FloorIndexEntry): LarTiddlerRecord => {
    let header = headers.get(title);
    if (!header) { header = skinnyHeader(title, entry); headers.set(title, header); }
    return header;
  };
  // ONE FETCH PER ENVELOPE IN FLIGHT: two walks that ask the same title before its first read lands (a port snapshot beside the
  // sense index, each over `entries()`) join one read, rather than each fetching every envelope the other already asked for.
  const fetching = new Map<string, Promise<Uint8Array | null>>();
  const fetchOnce = (cid: string): Promise<Uint8Array | null> => {
    let flight = fetching.get(cid);
    if (!flight) {
      flight = fetch(cid).catch(() => null).finally(() => fetching.delete(cid));
      fetching.set(cid, flight);
    }
    return flight;
  };
  const openOne = async (title: string, pending: "header" | "throw"): Promise<LarTiddlerRecord | null> => {
    const entry = entryOf(title);
    if (!entry) return null;
    const held = whole.get(title);
    if (held) return held;
    const bytes = await fetchOnce(entry.cid);
    const landed = whole.get(title);
    if (landed) return landed;
    if (!bytes) {
      if (pending === "throw") throw new FloorEnvelopeRefusal("floor-envelope-pending", `${slug}: envelope ${entry.cid} (${title}) rests in no CAS this shore reaches`);
      return headerOf(title, entry);
    }
    const record = openIndexedEnvelope(bytes, title, entry);
    whole.set(title, record);
    return record;
  };
  return {
    slug,
    index,
    has: (title) => entryOf(title) !== null,
    cidOf: (title) => entryOf(title)?.cid ?? null,
    titles: () => titles,
    peek(title) {
      const entry = entryOf(title);
      return entry ? (whole.get(title) ?? headerOf(title, entry)) : null;
    },
    open: (title) => openOne(title, "header"),
    async openAll() { for (const title of titles) await openOne(title, "throw"); },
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
        for (const title of titles) { const { cid, fields, boot } = floorIndexEntryOf(tiddlerOf(title)!); built[title] = boot ? { cid, fields, boot } : { cid, fields }; }
        index = Object.freeze(built);
      }
      return index;
    },
    has: (title) => tiddlerOf(title) !== null,
    cidOf,
    titles: () => titles,
    peek: tiddlerOf,
    open: async (title) => tiddlerOf(title),
    async openAll() {},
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
 * opens the envelope whole; `readNow` answers what the bag holds now (whole, or the skinny header), so a seed read lists every
 * floor title with no envelope opened. `listVisible` reads the indexes. Every write refuses: the floor takes none.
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
   * the new floor's header where it carries the title, else whatever the base beneath holds, else a withdrawal (null). The base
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
        if (bag) return { title, record: bag.peek(title), origin: FLOOR_SWAP_ORIGIN };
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
    async get(title) { const bag = bagFor(title); return bag ? bag.open(title) : (opts.base?.get(title) ?? null); },
    ...(typeof baseReader?.readNow === "function" ? {
      readNow(title: string) { const bag = bagFor(title); return bag ? { record: bag.peek(title) } : baseReader.readNow!(title); },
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
}

/** Hold `initial` as the island's floor; a swap names its moved and withdrawn titles. */
export function floorHold(initial: readonly FloorBag[]): FloorHold {
  let current = initial;
  let generation = 0;
  const listeners = new Set<(moved: readonly string[]) => void>();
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
      return { moved, withdrawn };
    },
    subscribe(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
  };
}
