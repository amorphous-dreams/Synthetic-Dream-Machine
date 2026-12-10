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
 */
import { canonText, floorPlainForm, openFloorEnvelope, FloorEnvelopeRefusal } from "./floor-envelope.js";
import { sha256HexBytesSync } from "./crypto.js";
import { readFields } from "./field-form.js";
import { hasOwnEntry, ownEntry } from "./stored-value.js";
import type { FloorIndex, FloorIndexEntry } from "./floor-manifest.js";
import type { LarTiddlerChange, LarTiddlerRecord, LarTiddlerStore } from "./tiddler-store.js";

/** The VM-only field a skinny floor header names its envelope CID under. */
export const FLOOR_CID_FIELD = "$floor-cid" as const;
/** TiddlyWiki's lazy marker: a record carrying it and no `text` reads "loading" and raises `lazyLoad`. */
export const SKINNY_FIELD = "_is_skinny" as const;

const encoder = new TextEncoder();

/** One record's index entry: its envelope CID and its canonical plain fields less `text`. The cutter and an in-memory bag share it. */
export function floorIndexEntryOf(row: LarTiddlerRecord): FloorIndexEntry & { readonly envelope: Uint8Array } {
  const plain = floorPlainForm(row);
  const envelope = encoder.encode(canonText(plain));
  const { text: _body, ...fields } = plain.tiddler as Record<string, unknown>;
  return { cid: sha256HexBytesSync(envelope), fields, envelope };
}

/** Data tiddler types TiddlyWiki reads through `getTiddlerData`, which reads `text` directly and raises no lazy event. */
const DATA_TYPES: ReadonlySet<string> = new Set(["application/json", "application/x-tiddler-dictionary"]);

/**
 * Does TiddlyWiki need this record's text before it starts, or read it by a road that raises no lazy event? Plugins, modules,
 * `$:/` system records, system-tagged records, and data tiddlers (a palette, a JSON map).
 */
export function floorBootRequired(title: string, fields: Readonly<Record<string, unknown>>): boolean {
  if (title.startsWith("$:/")) return true;
  if (typeof fields["plugin-type"] === "string" || typeof fields["module-type"] === "string") return true;
  if (typeof fields["type"] === "string" && DATA_TYPES.has(fields["type"])) return true;
  const tags = fields["tags"];
  const list = Array.isArray(tags) ? tags : typeof tags === "string" ? [tags] : [];
  return list.some((tag) => typeof tag === "string" && tag.includes("$:/tags/"));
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
  const openOne = async (title: string, pending: "header" | "throw"): Promise<LarTiddlerRecord | null> => {
    const entry = entryOf(title);
    if (!entry) return null;
    const held = whole.get(title);
    if (held) return held;
    const bytes = await fetch(entry.cid).catch(() => null);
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
  };
}

/** A bag over records already whole in memory (a packed edition, a test). Its index (and each envelope CID) computes on first ask. */
export function floorBagOfRows(slug: string, rows: Readonly<Record<string, LarTiddlerRecord>>): FloorBag {
  const titles = Object.freeze(Object.keys(rows));
  const cids = new Map<string, string>();
  let index: FloorIndex | null = null;
  const rowOf = (title: string): LarTiddlerRecord | null => (hasOwnEntry(rows, title) ? ownEntry(rows, title) ?? null : null);
  const cidOf = (title: string): string | null => {
    const row = rowOf(title);
    if (!row) return null;
    let cid = cids.get(title);
    if (cid === undefined) { cid = floorIndexEntryOf(row).cid; cids.set(title, cid); }
    return cid;
  };
  return {
    slug,
    get index(): FloorIndex {
      if (!index) {
        const built: Record<string, FloorIndexEntry> = {};
        for (const title of titles) { const { cid, fields } = floorIndexEntryOf(rowOf(title)!); built[title] = { cid, fields }; }
        index = Object.freeze(built);
      }
      return index;
    },
    has: (title) => rowOf(title) !== null,
    cidOf,
    titles: () => titles,
    peek: rowOf,
    open: async (title) => rowOf(title),
    async openAll() {},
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
  readonly bags: readonly FloorBag[];
  readonly base?: LarTiddlerStore;
}): LarTiddlerStore & { markSyncComplete(): void } {
  const bagFor = (title: string): FloorBag | null => opts.bags.find((bag) => bag.has(title)) ?? null;
  const baseReader = opts.base as (LarTiddlerStore & { readNow?: (title: string) => { record: LarTiddlerRecord | null; heads?: readonly string[] } }) | undefined;
  const syncing = opts.base as (LarTiddlerStore & { markSyncComplete?: () => void }) | undefined;
  return {
    async get(title) { const bag = bagFor(title); return bag ? bag.open(title) : (opts.base?.get(title) ?? null); },
    ...(typeof baseReader?.readNow === "function" ? {
      readNow(title: string) { const bag = bagFor(title); return bag ? { record: bag.peek(title) } : baseReader.readNow!(title); },
    } : {}),
    async listVisible() {
      const seen = new Set<string>();
      const visible: string[] = [];
      for (const bag of opts.bags) for (const title of bag.titles()) {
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
      return opts.base?.subscribe((change) => { if (!bagFor(change.title)) fn(change); }) ?? (() => {});
    },
    markSyncComplete() { syncing?.markSyncComplete?.(); },
    async getHeads() { return null; },
  };
}
