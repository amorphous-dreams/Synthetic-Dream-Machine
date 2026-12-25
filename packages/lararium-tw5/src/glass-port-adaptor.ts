import type { RefusedWrite } from "./refused-words.js";
import { SKINNY_CARRIER_THRESHOLD } from "@lararium/mesh/content-handle";
import { readPortVesselMsg } from "@lararium/mesh/record-port";
import type { PortIslandToVesselMsg, PortLeaveMode, PortWireRecord, PortWidthName } from "@lararium/mesh/record-port";
import type { LarTiddlerChange } from "@lararium/mesh/tiddler-store";
import { naluFieldsOf } from "./nalu-form.js";

export interface GlassWiki {
  /** `change` hands the changed titles; `lazyLoad` hands one title. */
  addEventListener(type: "change" | "lazyLoad", listener: (event: any) => void): void;
  removeEventListener(type: "change" | "lazyLoad", listener: (event: any) => void): void;
  getTiddler(title: string): { fields: Record<string, unknown>; getFieldStrings?(): Record<string, string> } | undefined;
  /** TiddlyWiki's own test for a REAL tiddler: `getTiddler` also answers a title that only a plugin's shadow holds. */
  tiddlerExists?(title: string): boolean;
  addTiddler(tiddler: unknown): void;
  deleteTiddler(title: string): void;
}
export interface GlassTransport {
  send(message: Record<string, unknown>): unknown;
  onMessage(listener: (message: PortIslandToVesselMsg) => void): () => void;
}
export interface GlassPortOptions {
  wiki: GlassWiki;
  Tiddler: new (fields: Record<string, unknown>) => unknown;
  transport: GlassTransport;
  portId: string;
  wikiUri: string;
  actor: string;
  width: Extract<PortWidthName, "full" | "skinny" | "story">;
  fields?: string[];
  localFilter?: string[];
  mintTx: () => string;
  /** The pauses between opens while the island answers each with a reset; past the last, `onRefused` hears `shut`. */
  reopenDelays?: readonly number[];
  /**
   * WHICH STORE TITLES THIS PORT OWNS. Several adaptors may share one store (the face's engine holds a pinned wiki's pages by
   * full address), and each hears every change of it: an adaptor sends, lands and sweeps only the titles this predicate admits, so
   * no port writes another wiki's record. Absent, the adaptor owns every title, as a single-port page does.
   */
  owns?: (storeTitle: string) => boolean;
  /**
   * THE TITLE MAP between the store and the wire. The store may hold a wiki's record under a fuller name than the wiki gives it
   * (`lar://camp/#Room%204` in the store, `Room 4` on that wiki's port): `toStore` turns each record the port hands over, `toWire`
   * each write and each body ask. Every map the adaptor keeps speaks store titles. Absent, both sides speak one title.
   */
  titles?: { toStore(wireTitle: string): string; toWire(storeTitle: string): string };
  /**
   * Writes a closed predecessor left unsettled. They wait for this port's first whole snapshot, and each goes again under its own txId.
   */
  adopt?: ReadonlyArray<PendingWrite>;
  /** Landed images a closed predecessor tagged whose wiki change has not fired yet; the successor must not read them as local edits. */
  inheritTags?: ReadonlyMap<string, readonly string[]>;
  /** Titles whose later edits waited behind a write the predecessor sent; the successor sends them once that write answers. */
  inheritDeferred?: readonly string[];
  /** Titles a closed predecessor held landed: the first whole snapshot clears each one it lacks. */
  inheritLanded?: readonly string[];
  inheritUnkept?: readonly string[];   // the drafts an earlier port left with no home but this page
  /**
   * The port already stands open and its first whole snapshot already landed: the mirror's boot read it (`glass-handoff.ts`).
   * `preloaded` names the records the engine booted with, which this adaptor holds as landed and never lands again; `held` names
   * the records the boot census kept out of the engine's boot, which land now as ordinary records (after boot TW5 evaluates no
   * module from a record, so a held plugin stands as data). The adaptor sends no `port:open` of its own.
   */
  opened?: { preloaded: readonly PortWireRecord[]; held: readonly PortWireRecord[] };
  /**
   * THE ENGINE'S CREST DOOR (`$tw.lares.applyNaluCrest`): every record a port message lands crosses it, through the crest's own
   * land hand, so a glass landing meets the wiki through the same door, the same nalu form and the same crest law as an island
   * shore's slice. Absent (an engine whose applier carries no door), each message lands bare in one synchronous run.
   */
  crest?: <T>(run: (land: (change: LarTiddlerChange) => void) => T) => T;
}
/** The most writes this page lets travel at once: half the island's own queue (`maxQueuedWrites`), so an import never fills it. */
const WRITES_IN_FLIGHT = 8;
/** The pause before each open that answers an island's reset, in turn, as the transport's road paces its own (`port-reopen.ts`). */
const REOPEN_DELAYS: readonly number[] = [0, 500, 2000, 5000];
/** The most one written tiddler weighs on the wire. The house's one size wall reads each field (`SKINNY_CARRIER_THRESHOLD`, a whole
 *  book of text), so this leaves room for the wire's own escapes and the other fields, and refuses nothing the wall admits in prose. */
const GLASS_RECORD_BYTES = 4 * SKINNY_CARRIER_THRESHOLD;
/** The most several saves weigh together in one write. */
const GLASS_BATCH_BYTES = 262144;
const pastWall = (fields: Readonly<Record<string, string>>): boolean =>
  Object.values(fields).some((value) => value.length * 3 > SKINNY_CARRIER_THRESHOLD && new TextEncoder().encode(value).length > SKINNY_CARRIER_THRESHOLD);
/** Why the port would read no message at all in this write, judged by the port's own reader; null where it reads one. */
const unreadable = (message: Record<string, unknown>, records: ReadonlyArray<{ readonly title: string; readonly fields: Readonly<Record<string, string>> }>): string | null =>
  records.some(({ fields }) => pastWall(fields)) ? "record-too-large" : readPortVesselMsg(message) ? null
    : records.some(({ title }) => title.length > 1024) ? "title-too-long" : records.some(({ fields }) => Object.keys(fields).length > 256) ? "too-many-fields" : "port-malformed";
/** The one `port:open` a mirror sends, whoever sends it: the boot's handoff (with `boot`) or the adaptor's own open after a reset. */
export function glassPortOpen(opts: Pick<GlassPortOptions, "portId" | "wikiUri" | "actor" | "width" | "fields" | "localFilter">, boot = false): Record<string, unknown> {
  return { type: "port:open", portId: opts.portId, wikiUri: opts.wikiUri, actor: opts.actor,
    width: opts.width, edits: true, presence: true, maxRecordBytes: GLASS_RECORD_BYTES, maxBatchBytes: GLASS_BATCH_BYTES,
    ...(opts.fields ? { fields: opts.fields } : {}), ...(opts.localFilter ? { localFilter: opts.localFilter } : {}), ...(boot ? { boot: true } : {}) };
}
/** True for a title the glass keeps to itself: its own story and history, and the tier-local prefixes. */
export function glassLocalTitle(title: string, localFilter: readonly string[] = []): boolean {
  return title === "$:/StoryList" || title === "$:/HistoryList" ||
    LOCAL.some(prefix => title === prefix || title.startsWith(`${prefix}/`)) || localFilter.some(prefix => title.startsWith(prefix));
}
/** What this page writes: a record's fields, or its leave under the mode the act named. */
export type PageWrite = Omit<PortWireRecord, "deleted"> & ({ deleted: true; mode: PortLeaveMode; from?: string } | { deleted?: never; mode?: never });
export interface PendingWrite { txId: string; title: string; record: PageWrite; unseen?: readonly string[] }

/** Whether the copy that came to rest reads otherwise than the words sent: another device's fields merged in. */
const movedPast = ({ fields, omitted = [] }: PortWireRecord, sent: Readonly<Record<string, string>>): boolean =>
  [...new Set([...Object.keys(fields), ...Object.keys(sent)])].some((key) => key !== "title" && !omitted.includes(key) && fields[key] !== sent[key]);

type Change = { title: string; fields: Record<string, string>; deleted?: true };
/** One title of a write, and the layer its echo named. */
type Part = { title: string; record: PageWrite; unseen: readonly string[]; bag?: string; heard?: true };
type Pending = { parts: readonly Part[]; echoed?: true };
// `$:/info/*` is what this page knows of itself (its URL, its browser, its mode): a session fact, never a record the port carries.
// `lar:///lararium.local.vm/glass` holds the glass's own verbs (the wait board's end), which the page answers and the island never hears.
const LOCAL = ["$:/state", "$:/temp", "$:/status", "$:/info", "lar:///lararium.local.vm/glass"];
/** TW5's own date string (`YYYYMMDDHHMMSSmmm`, UTC), as `$tw.utils.stringifyDate` writes it. */
const tw5Date = (date: Date): string => {
  const pad = (n: number, width = 2) => String(n).padStart(width, "0");
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}${pad(date.getUTCMilliseconds(), 3)}`;
};
/** TW5's own list string, as `$tw.utils.stringifyList` writes it: a member holding a space rides in brackets. */
const tw5List = (list: readonly unknown[]): string =>
  list.map(item => { const s = String(item); return /\s/.test(s) ? `[[${s}]]` : s; }).join(" ");
/**
 * A record's fields as TW5's own strings, the form every engine and store reads back. `String(date)` once wrote the host's locale
 * form ("Wed Nov 11 2026 …"), which no engine parses: the worker read a mirror-written `modified` as an invalid date, and its Recent
 * timeline painted an empty day where the new tiddler stood. A real TW5 tiddler answers through its own `getFieldStrings`.
 */
/** Whether the store holds a REAL tiddler at this title. A wiki that offers no `tiddlerExists` (a test's plain store) holds no shadows. */
const standsReal = (wiki: GlassWiki, title: string): boolean =>
  typeof wiki.tiddlerExists === "function" ? wiki.tiddlerExists(title) : wiki.getTiddler(title) !== undefined;
/**
 * A SHADOW NEVER SPEAKS FOR THE WIKI. `getTiddler` answers a title a plugin's shadow still holds after the real tiddler left, so a
 * deleted override once crossed the port as a write of the shadow's own text. Only a real tiddler's fields count as the wiki's own.
 */
const ownFields = (wiki: GlassWiki, title: string): Record<string, string> | null => {
  if (!standsReal(wiki, title)) return null;
  const tiddler = wiki.getTiddler(title);
  if (!tiddler) return null;
  const own = typeof tiddler.getFieldStrings === "function" ? tiddler.getFieldStrings() : null;
  // A copy of an unfetched tiddler may carry TiddlyWiki's own empty text beside the mark: nobody typed it.
  const bodiless = unfetched(tiddler.fields["_is_skinny"]) && !tiddler.fields["text"];
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(own ?? tiddler.fields)) {
    if (key === "title" || value === undefined || (key === "_is_skinny" && unfetched(value)) || (key === "text" && bodiless)) continue;
    fields[key] = typeof value === "string" ? value : value instanceof Date ? tw5Date(value) : Array.isArray(value) ? tw5List(value) : String(value);
  }
  return fields;
};
/**
 * TiddlyWiki's own mark for a tiddler whose text waits elsewhere, in the page's own value: a reader's call for the text fires `lazyLoad`,
 * the page fetches the body, and the mark goes. The value names the title the body rests under, so a copy TiddlyWiki makes of the
 * tiddler (a rename, a clone, a draft) still says where its words wait. It never crosses the port.
 */
const UNFETCHED = "port";
const unfetched = (mark: unknown): mark is string => typeof mark === "string" && (mark === UNFETCHED || mark.startsWith(`${UNFETCHED}:`));
export const shownFields = (fields: Readonly<Record<string, string>>, missing: readonly string[] = [], title?: string): Record<string, string> =>
  ({ ...fields, ...(missing.includes("text") && fields["_is_skinny"] === undefined ? { _is_skinny: title === undefined ? UNFETCHED : `${UNFETCHED}:${title}` } : {}) });
const imageOf = (fields: Record<string, string> | null) => JSON.stringify(fields);

/** A glass wiki mirrors port records while its local edits remain optimistic. */
/** A call's reply on the glass: the island's answer carrier, or the refusal code its door named. */
export type GlassCallAnswer =
  | { readonly status: "answered"; readonly answer: Record<string, unknown> }
  | { readonly status: "refused"; readonly reason: string; readonly detail?: string; readonly cure?: string };

export function makeGlassPortAdaptor(opts: GlassPortOptions) {
  const { wiki, Tiddler, transport, portId } = opts;
  const owns = opts.owns ?? (() => true);
  const toWire = (title: string): string => (opts.titles ? opts.titles.toWire(title) : title);
  /** A record as the port handed it, under the title the store gives it. */
  const inStore = <R extends { title: string }>(record: R): R => (opts.titles ? { ...record, title: opts.titles.toStore(record.title) } : record);
  const landed = new Map<string, PortWireRecord | null>();
  const omitted = new Map<string, string[]>();
  const tagged = new Map<string, string[]>([...(opts.inheritTags ?? [])].map(([title, images]) => [title, [...images]]));
  const pending = new Map<string, Pending>();
  // A PAGE NEVER OUTRUNS ITS ISLAND: an import or a relink moves many titles in one tick, and the island's queue holds only so many. Each
  // write waits in `outbox` until one of the travelling few gets its answer; `pending` counts it from the start.
  let outbox: string[] = [];
  const flying = new Set<string>();
  let retry: ReturnType<typeof setTimeout> | undefined;
  const place = (txId: string): void => { outbox.push(txId); pump(); };
  const pump = (): void => {
    while (!closed && !resetting && outbox.length && flying.size < WRITES_IN_FLIGHT) {
      const txId = outbox.shift()!, tx = pending.get(txId);
      if (!tx) continue;
      dispatch(txId, tx);
    }
  };
  const refuseOwn = (txId: string, titles: string[], reason: string): void =>
    queueMicrotask(() => onMessage({ type: "port:written", portId, txId, status: "refused", applied: [], failed: titles, reason }));
  const dispatch = (txId: string, { parts }: Pending): void => {
    const records = parts.map(({ record, unseen }) => ({ title: toWire(record.title), fields: record.fields,
      ...(record.deleted ? { tombstone: true, mode: record.mode, ...(record.from === undefined ? {} : { from: record.from }) } : {}), ...(unseen.length ? { unseen: [...unseen] } : {}) }));
    const message = { type: "port:write", portId, txId, records };
    // A WRITE THE PORT CANNOT READ GETS NO ANSWER, and the road would close and open over it for ever: the page answers it, as refused.
    const reason = unreadable(message, records);
    if (reason !== null) { refuseOwn(txId, parts.map(({ title }) => title), reason); return; }
    flying.add(txId);
    transport.send(message);
  };
  /** The fields this page never fetched: its write marks them, and the island completes the tiddler from its own store. */
  const unseenOf = (record: PageWrite): string[] =>
    record.deleted ? [] : (omitted.get(record.title) ?? []).filter((key) => !Object.hasOwn(record.fields, key));
  const settled = new Set<string>();
  const loading = new Map<string, { title: string; generation: number; resolve: (text: string | undefined) => void }>();
  const unasked: Array<{ title: string; generation: number; resolve: (text: string | undefined) => void }> = [];
  /** THE ONE CALL ON THE PORT (comms-ux 12): each `call` ask in flight, answered by its askId; the island's record-port handler runs it. */
  const calling = new Map<string, (answer: GlassCallAnswer) => void>();
  const generations = new Map<string, number>();
  const tombstones = new Map<string, number>();
  const snapshots = new Map<string, { n: number; held: string[]; chunks: Map<number, PortWireRecord[]> }>();
  const resetTitles = new Set<string>(opts.inheritLanded ?? []);
  /** From a reset (or from birth over adopted writes) until the next whole snapshot no write leaves: an edit waits in `deferred`. */
  let resetting = false;
  /** Opens this page made since a whole snapshot last landed, each answered by an island's reset. */
  let reopens = 0;
  let reopening: ReturnType<typeof setTimeout> | undefined;
  /** Each `raiseKapae` this page still waits on, by title; `hideNext` names the titles whose hide waits behind a write in flight. */
  const hiding = new Map<string, Array<(answer: GlassCallAnswer) => void>>();
  const hideNext = new Set<string>();
  const settleHide = (title: string, answer: GlassCallAnswer): void => {
    const waiting = hiding.get(title) ?? [];
    hiding.delete(title);
    for (const settle of waiting) settle(answer);
  };
  const deferred = new Set<string>(opts.inheritDeferred ?? []);
  const landedListeners = new Set<(change: Change) => void>();
  const peerListeners = new Set<(change: Change) => void>();
  const presenceListeners = new Set<(presence: Extract<PortIslandToVesselMsg, { type: "port:presence" }>) => void>();
  /** Titles whose words the island refused and this page still shows: they rest nowhere else. */
  const unkept = new Set<string>(opts.inheritUnkept ?? []);
  const refusedListeners = new Set<(result: RefusedWrite) => void>();
  const opened = new Set<string>();
  // The last few txIds this port sent per title: an entry naming one is the port's own echo however many times the island repeats it.
  const ownTxs = new Map<string, string[]>();
  const OWN_TXS_PER_TITLE = 16;
  const rememberOwn = (title: string, txId: string) => {
    const held = [...(ownTxs.get(title) ?? []), txId];
    ownTxs.set(title, held.slice(-OWN_TXS_PER_TITLE));
  };
  // A peer entry held while a write stood in flight, and the newest seq of the port's own echo per title: the settle lands the held entry when it postdates the echo.
  const heldPeer = new Map<string, PortWireRecord>();
  const echoSeq = new Map<string, number>();
  let writesSent = 0;
  let askNumber = 0;
  let closed = false;
  // A title another port owns reads as local here: this adaptor neither sends it, lands it nor sweeps it.
  const local = (title: string) => glassLocalTitle(title, opts.localFilter) || !owns(title);
  const tag = (title: string, image: string) => tagged.set(title, [...(tagged.get(title) ?? []), image]);
  const optimistic = (title: string) => [...pending.values()].some(tx => tx.parts.some(part => part.title === title));
  /** Each copy of an unfetched tiddler, by its title, and the title whose body it waits for. */
  const borrowing = new Map<string, string>();
  /** Titles whose changes leave in one write, while they wait (`bond`). */
  const bonds: Array<Set<string>> = [];
  const lent = (title: string): boolean => [...borrowing.values()].includes(title);
  /** Words of this page's own stand here that the island has not taken, so nothing it says shows over them. */
  const holds = (title: string): boolean => optimistic(title) || deferred.has(title) || (unkept.has(title) && standsReal(wiki, title));
  // THE ONE DOOR: the crest's land hand while a message lands inside the engine's crest, or the form written bare where no door stands.
  const origin = { kind: "crdt-remote", edgeIsland: portId } as const;
  const bareLand = (change: LarTiddlerChange): void => {
    if (change.record === null) wiki.deleteTiddler(change.title);
    else wiki.addTiddler(new Tiddler(naluFieldsOf(change)));
  };
  const door = opts.crest ?? (<T,>(run: (land: (change: LarTiddlerChange) => void) => T): T => run(bareLand));
  let hand: ((change: LarTiddlerChange) => void) | null = null;
  /** Run `work` inside ONE crest: every record it lands crosses the door through that crest's hand. A crest already open carries it. */
  const crested = <T,>(work: () => T): T => {
    if (hand) return work();
    return door((land) => {
      hand = land;
      try { return work(); } finally { hand = null; }
    });
  };
  const write = (change: LarTiddlerChange): void => {
    if (hand) hand(change);
    else crested(() => hand!(change));
  };
  const land = (record: PortWireRecord, peer = false) => {
    if (local(record.title)) return;
    const { title } = record;
    // A FIELD IN NEITHER `fields` NOR `omitted` STANDS DELETED: a record speaks for its whole tiddler, so a tag a peer took off leaves here.
    const fields = record.deleted ? null : { ...record.fields };
    if (fields) delete fields["title"];
    if (record.deleted) {
      omitted.delete(title);
      write({ title, record: null, origin });
      tag(title, imageOf(null));
      landed.set(title, null);
      if (record.seq !== undefined) tombstones.set(title, record.seq);
    } else {
      const missing = record.omitted ?? [];
      for (const key of missing) delete fields![key];
      omitted.set(title, missing);
      // Two images tag the landing: the wire fields (a wiki that notifies inside addTiddler matches this one) and the tiddler as TW5
      // reads it back after rewriting tags, lists and dates (TW5 notifies later and matches that one).
      const wire = imageOf(fields);
      tag(title, wire);
      // THE NALU FORM below, as the page's boot store took it above (`page-stand.ts`). The merge with the prior landing and the
      // width's omitted fields stay here: a port record carries a field set cut to the port's width, which no CRDT envelope does.
      write({ title, record: { tiddler: { ...shownFields(fields!, missing, title), title } }, origin });
      const readBack = imageOf(ownFields(wiki, title));
      if (readBack !== wire) tag(title, readBack);
      landed.set(title, { ...record, fields: { ...fields! }, omitted: [...missing] });
      tombstones.delete(title);
    }
    const change: Change = { title, fields: fields ?? {}, ...(record.deleted ? { deleted: true } : {}) };
    for (const listener of landedListeners) listener(change);
    if (peer) for (const listener of peerListeners) listener(change);
  };
  const onChange = (changes: Record<string, unknown>) => {
    if (closed) return;
    // SAVES LEAVE BEFORE DELETIONS: TiddlyWiki lets a draft go before it writes the page, and the island reads from the standing draft where
    // the page's edit began.
    // A CHANGE OF SHADOWS ALONE CROSSES NO PORT. TiddlyWiki marks each change `shadow` or `normal`; a plugin that lands, changes or
    // leaves after boot raises one `shadow` change per title it packs, and none of those titles holds a record of this wiki.
    const moved = Object.keys(changes).filter((title) => {
      const mark = changes[title] as { shadow?: boolean; normal?: boolean } | null | undefined;
      return !(mark && typeof mark === "object" && mark.shadow && !mark.normal);
    });
    const gone = (title: string): boolean => !standsReal(wiki, title);
    const sending: string[] = [];
    for (const title of [...moved.filter((title) => !gone(title)), ...moved.filter(gone)]) {
      if (local(title)) continue;
      const fields = ownFields(wiki, title);
      const image = imageOf(fields);
      const tags = tagged.get(title) ?? [];
      const taggedIndex = tags.indexOf(image);
      if (taggedIndex >= 0) {
        tags.splice(0, taggedIndex + 1);
        if (!tags.length) tagged.delete(title);
        continue;
      }
      if (tags.length) tagged.delete(title);
      generations.set(title, (generations.get(title) ?? 0) + 1);
      if (fields !== null) borrow(title);
      deferred.add(title); sending.push(title);
    }
    bond(sending);
    for (const title of sending) flushDeferred(title);
  };
  /**
   * A RENAME LANDS WHOLE OR NOT AT ALL. TiddlyWiki renames with a save of the new title and a delete of the old in one tick, and saves a
   * draft with a save of its page and a delete of the draft. A tick that takes a title away sends all it changed in one write, so where
   * the island refuses the words, the title they came from stands. Past one write's room only the titles the tick made travel with the
   * leave, and past that too each goes alone.
   */
  const bond = (titles: readonly string[]): void => {
    const leaving = titles.filter((title) => !standsReal(wiki, title));
    const saves = titles.filter((title) => standsReal(wiki, title));
    const weight = (title: string): number => new TextEncoder().encode(imageOf(ownFields(wiki, title))).length;
    const fits = (some: string[]): boolean => some.length === 1 || some.reduce((sum, title) => sum + weight(title), 0) * 2 <= GLASS_BATCH_BYTES;
    const together = [saves, saves.filter((title) => !landed.get(title))].find((some) => some.length > 0 && fits(some));
    if (!leaving.length || !together) return;
    const whole = new Set([...together, ...leaving]);
    for (let i = bonds.length; i--;) if ([...bonds[i]!].some((title) => whole.has(title))) for (const title of bonds.splice(i, 1)[0]!) whole.add(title);
    bonds.push(whole);
  };
  /**
   * A COPY OF AN UNFETCHED TIDDLER WAITS FOR ITS BODY, then leaves whole: TiddlyWiki renames and clones by copying fields, and the body
   * rests under another title. The title that lends it leaves the island only after.
   */
  function borrow(title: string): boolean {
    if (borrowing.has(title)) return true;
    const { _is_skinny: mark, text, "draft.of": of } = wiki.getTiddler(title)!.fields;
    if (!unfetched(mark) || text) return false;
    const source = mark === UNFETCHED ? String(of ?? "") : mark.slice(UNFETCHED.length + 1);
    if (!source || source === title) return false;
    borrowing.set(title, source);
    void loadBody(source).then((body) => {
      borrowing.delete(title);
      if (closed) return;
      const held = standsReal(wiki, title) ? wiki.getTiddler(title) : undefined;
      if (held && unfetched(held.fields["_is_skinny"])) {
        // The island holds a body it did not hand over: the copy and its source wait on, shown as waiting, and ask at the next edit or open.
        if (body === undefined && !held.fields["text"] && landed.get(source)) return;
        const { _is_skinny: _mark, ...fields } = held.fields;
        wiki.addTiddler(new Tiddler({ ...fields, text: held.fields["text"] || (body ?? "") }));
        tag(title, imageOf(ownFields(wiki, title)));   // this very write carries it
      }
      flushDeferred(title); flushDeferred(source);
    });
    return true;
  }
  /** A page's own delete reveals, as TiddlyWiki's does, and names the layer of the copy it takes; only a named act passes `kapae`. */
  const writeOf = (title: string, fields: Record<string, string> | null, mode: PortLeaveMode = "reveal"): PageWrite => {
    if (fields) return { title, fields };
    const from = mode === "reveal" ? landed.get(title)?.bag : undefined;
    return { title, fields: {}, deleted: true, mode, ...(from === undefined ? {} : { from }) };
  };
  function sendLocal(titles: readonly string[], mode?: PortLeaveMode): void {
    const txId = opts.mintTx();
    pending.set(txId, { parts: titles.map((title) => { const record = writeOf(title, mode ? null : ownFields(wiki, title), mode); return { title, record, unseen: unseenOf(record) }; }) });
    for (const title of titles) rememberOwn(title, txId);
    writesSent++;
    place(txId);
  }
  /**
   * The edits that waited go out as one write of each title's current state. One write per title stands in flight: later keystrokes wait
   * behind it, and what leaves together waits together.
   */
  const flushDeferred = (title: string): void => {
    const waits = (one: string): boolean => optimistic(one) || borrowing.has(one) || lent(one);
    if (closed || resetting || waits(title)) return;
    if (hideNext.delete(title)) { deferred.delete(title); for (const bonded of bonds) bonded.delete(title); sendHide(title); return; }
    if (!deferred.has(title)) return;
    const at = bonds.findIndex((bonded) => bonded.has(title)), titles = at < 0 ? [title] : [...bonds[at]!].filter((one) => deferred.has(one));
    if (titles.some((one) => waits(one) || standsReal(wiki, one) && borrow(one))) return;
    if (at >= 0) bonds.splice(at, 1);
    for (const one of titles) deferred.delete(one);
    sendLocal(titles);
  };
  const refuse = (refused: Omit<RefusedWrite, "txId">, txId = opts.mintTx()): void => {
    for (const listener of refusedListeners) listener({ ...refused, txId });
  };
  /** Take the title off this page and send its leave as a kāpae. */
  const sendHide = (title: string): void => {
    generations.set(title, (generations.get(title) ?? 0) + 1);
    // The tag names this deletion as already sent, so `onChange` sends no second leave for it.
    if (standsReal(wiki, title)) { tag(title, imageOf(null)); wiki.deleteTiddler(title); }
    sendLocal([title], "kapae");
  };
  wiki.addEventListener("change", onChange);
  // THE BODY COMES WHEN SOMEONE READS IT, by TiddlyWiki's own `lazyLoad`: a few asks at a time, one per title.
  const wanted = new Set<string>();
  const fetching = new Set<string>();
  const fetchWanted = (): void => {
    for (const title of wanted) {
      if (closed || fetching.size >= 8) return;
      wanted.delete(title); fetching.add(title); opened.add(title);
      void loadBody(title).then((text) => { fetching.delete(title); fillDrafts(title, text); fetchWanted(); });
    }
  };
  const onLazyLoad = (title: string): void => {
    // A draft made before its page's body arrived asks for that page's.
    const source = omitted.get(title)?.includes("text") ? title : String(wiki.getTiddler(title)?.fields["draft.of"] ?? "");
    if (!omitted.get(source)?.includes("text") || fetching.has(source)) return;
    wanted.add(source); fetchWanted();
  };
  /** The body lands in a draft that opened without it, where the person has typed none. */
  const fillDrafts = (title: string, text: string | undefined): void => {
    const draft = text === undefined ? undefined : (wiki as unknown as { findDraft?(title: string): string | undefined }).findDraft?.(title);
    const held = draft ? wiki.getTiddler(draft) : undefined;
    if (held && unfetched(held.fields["_is_skinny"]) && !held.fields["text"]) {
      const { _is_skinny: _mark, ...fields } = held.fields;
      wiki.addTiddler(new opts.Tiddler({ ...fields, text }));
    }
  };
  wiki.addEventListener("lazyLoad", onLazyLoad);
  // ONE PORT MESSAGE, ONE CREST: a snapshot's records, a changes batch, a refusal's rollback or a held peer entry land together
  // through the engine's door, in the message's own order, so the wiki dispatches the message once.
  /** A port message with every record's title turned to the store's own. */
  const turned = (msg: PortIslandToVesselMsg): PortIslandToVesselMsg => {
    if (!opts.titles) return msg;
    if (msg.type === "port:snapshot") return { ...msg, records: msg.records.map(inStore), ...(msg.held ? { held: msg.held.map(opts.titles.toStore) } : {}) };
    if (msg.type === "port:changes") return { ...msg, entries: msg.entries.map(inStore) };
    if (msg.type === "port:answer" && Array.isArray(msg.result)) return { ...msg, result: (msg.result as PortWireRecord[]).map(inStore) };
    return msg;
  };
  const onMessage = (msg: PortIslandToVesselMsg) => {
    if (closed || msg.portId !== portId) return;
    crested(() => hear(turned(msg)));
  };
  const hear = (msg: PortIslandToVesselMsg) => {
    if (msg.type === "port:snapshot") {
      const snapshot = snapshots.get(msg.snapshotId) ?? { n: msg.n, held: [], chunks: new Map<number, PortWireRecord[]>() };
      if (snapshot.n !== msg.n || msg.i < 1 || msg.i > msg.n) return;
      snapshots.set(msg.snapshotId, snapshot);
      snapshot.chunks.set(msg.i, msg.records);
      snapshot.held.push(...(msg.held ?? []));
      if (snapshot.chunks.size === snapshot.n) {
        snapshots.delete(msg.snapshotId);
        reopens = 0;
        // A TITLE THE SNAPSHOT NAMES AS MOVING SAYS NOTHING BY ITS ABSENCE: it stands as this page read it until its own entry follows.
        const heldBack = new Set(snapshot.held);
        const records = Array.from({ length: snapshot.n }, (_, i) => snapshot.chunks.get(i + 1) ?? []).flat();
        const titles = new Set(records.map(record => record.title));
        for (const title of new Set([...landed.keys(), ...resetTitles])) if (!local(title) && !titles.has(title) && !heldBack.has(title)) {
          if (holds(title)) { landed.set(title, null); heldPeer.set(title, { title, fields: {}, deleted: true, seq: 0 }); } else land({ title, fields: {}, deleted: true });
        }
        resetTitles.clear();
        for (const record of records) {
          if (!holds(record.title)) { land(record); continue; }
          // The island may have taken the write before its answer got lost, and another page moved the title since: its copy shows once the
          // write settles, unless the write's own echo follows.
          landed.set(record.title, { ...record, fields: { ...record.fields } });
          omitted.set(record.title, [...(record.omitted ?? [])]);
          heldPeer.set(record.title, record);
        }
        // WHAT WAITED GOES AGAIN: each unanswered write under its own txId, then whatever was typed behind it.
        const reopened = resetting;
        resetting = false;
        if (reopened) { outbox = [...pending.keys()]; pump(); askAgain(); }
        for (const title of [...hideNext, ...deferred]) flushDeferred(title);
      }
    } else if (msg.type === "port:changes") {
      // An entry of the port that went, heard before the fresh snapshot: that snapshot holds it.
      if (resetting) return;
      for (const entry of msg.entries) {
        const own = entry.causedBy.filter(txId => pending.has(txId) || settled.has(txId));
        const repeated = !own.length && entry.causedBy.some(txId => ownTxs.get(entry.title)?.includes(txId));
        if (own.length) {
          echoSeq.set(entry.title, Math.max(echoSeq.get(entry.title) ?? 0, entry.seq ?? 0));
          if ((heldPeer.get(entry.title)?.seq ?? -1) < (entry.seq ?? 0)) heldPeer.delete(entry.title);
          const partOf = (txId: string): Part | undefined => pending.get(txId)?.parts.find(part => part.title === entry.title);
          const wrote = own.map(txId => partOf(txId)?.record).find(record => record !== undefined);
          for (const txId of own) {
            settled.delete(txId);
            const tx = pending.get(txId);
            if (tx) { tx.echoed = true; const part = partOf(txId); if (part) { part.heard = true; if (entry.bag !== undefined) part.bag = entry.bag; } }
          }
          // A REVEAL SHOWS WHAT LAY BENEATH, once the write settles: its own echo names the copy that surfaced.
          // THE HOUSE MERGED ANOTHER HAND'S WORDS INTO THIS SAVE: the page shows what came to rest once the write settles, as a peer's entry.
          if (wrote && !entry.deleted && (wrote.deleted || movedPast(entry, wrote.fields))) {
            // The body a narrow port leaves out stands as this page sent it.
            const sent = (entry.omitted ?? []).filter(key => Object.hasOwn(wrote.fields, key));
            heldPeer.set(entry.title, !sent.length ? entry : { ...entry, fields: { ...Object.fromEntries(sent.map(key => [key, wrote.fields[key]!])), ...entry.fields },
              omitted: entry.omitted!.filter(key => !sent.includes(key)) });
            echoSeq.set(entry.title, (entry.seq ?? 1) - 1);
          }
          continue;
        }
        if (repeated) continue;                                                 // a second echo of a write already settled
        if (holds(entry.title)) {
          // Words the island refused stay on screen. The person's later typing waits behind a write in flight, or the write stands in flight itself: the entry updates what the port holds, never the tiddler on screen, and the write carries the person's text.
          landed.set(entry.title, entry.deleted ? null : { ...entry, fields: { ...entry.fields } });
          heldPeer.set(entry.title, entry);
          continue;
        }
        land(entry, true);
        // A peer record arrives without the body fields a skinny port omits; an opened body loads again so the editor never loses its text.
        if (entry.deleted) opened.delete(entry.title);
        else if (opened.has(entry.title) && omitted.get(entry.title)?.includes("text")) void loadBody(entry.title);
      }
      transport.send({ type: "port:ack", portId, cursor: msg.cursor });
    } else if (msg.type === "port:reset") {
      resetting = true;
      outbox = []; flying.clear();
      clearTimeout(retry); retry = undefined;
      // What this page asked of the port that went gets no answer: a body goes on waiting and asks again once the port stands, and a call
      // hears so, since it may have run.
      for (const [askId, ask] of loading) { loading.delete(askId); unasked.push(ask); }
      for (const [askId, settle] of calling) { calling.delete(askId); settle({ status: "refused", reason: "port-reopened", detail: "the road to the house closed before an answer came, so the call may have run" }); }
      heldPeer.clear(); echoSeq.clear(); snapshots.clear(); tombstones.clear();
      // `tagged` STAYS: TiddlyWiki tells of a landing on its next tick, and a reset between the two once read the landing as typing.
      //
      // THE ISLAND'S OWN RESET CARRIES ITS SEQ; the transport's road mints one without, after its own pause (`port-reopen.ts`). An island
      // that answers each open with a reset gets asked at each pause in turn, and then the person hears that the road stays shut.
      if ((msg as { headSeq?: number }).headSeq === undefined) { reopens = 0; clearTimeout(reopening); reopening = undefined; transport.send(glassPortOpen(opts)); return; }
      if (reopening !== undefined) return;
      const pause = (opts.reopenDelays ?? REOPEN_DELAYS)[reopens++];
      if (pause === undefined) { refuse({ title: opts.wikiUri, reason: msg.reason, shut: true }); return; }
      if (pause === 0) { transport.send(glassPortOpen(opts)); return; }
      reopening = setTimeout(() => { reopening = undefined; if (!closed) transport.send(glassPortOpen(opts)); }, pause);
    } else if (msg.type === "port:written") {
      const tx = pending.get(msg.txId);
      flying.delete(msg.txId);
      if (!tx) { pump(); return; }
      // THE ISLAND'S QUEUE STOOD FULL, which says nothing of the words: the same write goes again behind the next answer, or after a pause.
      if (msg.status === "refused" && msg.reason === "write-queue-full") {
        outbox.unshift(msg.txId);
        if (!flying.size) retry ??= setTimeout(() => { retry = undefined; pump(); }, 250);
        return;
      }
      pending.delete(msg.txId);
      if (!tx.echoed) {
        settled.add(msg.txId);
        if (settled.size > 8192) settled.delete(settled.values().next().value!);
      }
      const refused = msg.status !== "applied";
      const saving = tx.parts.some(({ record }) => !record.deleted);
      for (const { title, record, bag: rests, heard } of tx.parts) {
        if (record.mode === "kapae") settleHide(title, refused ? { status: "refused", reason: msg.reason ?? msg.status } : { status: "answered", answer: { title, mode: "kapae" } });
        if (refused) {
          // A REFUSED SAVE STAYS AS TYPED, marked unsent, and the next edit of the title sends it anew. A refused leave stands back.
          if (deferred.has(title) || hideNext.has(title)) continue;
          const now = landed.get(title), reason = msg.reason ?? msg.status;
          if (!record.deleted) unkept.add(title); else if (now) land(now);
          // One refusal speaks once: beside a save turned down for its own words, the title that stands back needs no alert.
          if (!record.deleted || !saving)
            refuse({ title, reason, ...(record.deleted ? { left: record.mode } : {}) }, msg.txId);
        } else if (record.mode === "reveal" && !heard && landed.get(title) && !deferred.has(title) && !hideNext.has(title)) {
          // THE LEAVE FOUND NOTHING TO TAKE, as TiddlyWiki's own delete of a shadow: the copy beneath stands, and shows again.
          land(landed.get(title)!);
        } else {
          // A write that moved nothing echoes nothing, and its copy rests where it rested.
          const bag = rests ?? landed.get(title)?.bag;
          landed.set(title, record.deleted ? null : { ...record, ...(bag === undefined ? {} : { bag }) });
          if (unkept.delete(title)) for (const listener of refusedListeners) listener({ title, txId: msg.txId, reason: "", kept: true });
        }
      }
      for (const { title } of tx.parts) {
        flushDeferred(title);
        // The write settled and nothing waits behind it: a peer entry that postdates the write's echo shows now; the write never overwrites it.
        const held = heldPeer.get(title);
        if (!held || holds(title)) continue;
        heldPeer.delete(title);
        if ((held.seq ?? 0) <= (echoSeq.get(title) ?? -1)) continue;
        land(held, true);
        if (held.deleted) opened.delete(title);
        else if (opened.has(title) && omitted.get(title)?.includes("text")) void loadBody(title);
      }
      pump();
    } else if (msg.type === "port:answer" && calling.has(msg.askId)) {
      const settle = calling.get(msg.askId)!;
      calling.delete(msg.askId);
      settle(msg.status === "answered"
        ? { status: "answered", answer: (msg.result ?? {}) as Record<string, unknown> }
        : { status: "refused", reason: msg.reason ?? "call-refused", ...(msg.detail === undefined ? {} : { detail: msg.detail }), ...(msg.cure === undefined ? {} : { cure: msg.cure }) });
    } else if (msg.type === "port:answer") {
      const ask = loading.get(msg.askId);
      if (!ask) return;
      loading.delete(msg.askId);
      if (msg.status === "answered" && Array.isArray(msg.result)) {
        const record = (msg.result as PortWireRecord[]).find(record => record.title === ask.title);
        if (record && (tombstones.get(ask.title) ?? -1) > (record.seq ?? -1)) {
          ask.resolve(undefined);
          return;
        }
        if (record) {
          const held = landed.get(ask.title);
          if (ask.generation === (generations.get(ask.title) ?? 0) && !deferred.has(ask.title) &&
            (!held || (held.seq ?? 0) <= (record.seq ?? 0)) && !tombstones.has(ask.title)) {
            const fields = { ...(held && !held.deleted ? held.fields : {}), ...record.fields };
            const bag = record.bag ?? (held && !held.deleted ? held.bag : undefined);
            land({ title: ask.title, ...(bag === undefined ? {} : { bag }), ...(record.seq === undefined ? {} : { seq: record.seq }), fields,
              omitted: (omitted.get(ask.title) ?? []).filter(key => !Object.hasOwn(record.fields, key)) });
          }
          ask.resolve(record.fields.text);
          return;
        }
      }
      ask.resolve(tombstones.has(ask.title) ? undefined : ownFields(wiki, ask.title)?.text);
    } else if (msg.type === "port:presence" && msg.actorKey !== opts.actor) {
      for (const listener of presenceListeners) listener(msg);
    }
  };
  // What the engine booted with stands as landed before the port's next message can arrive: a change that follows merges over it.
  for (const record of (opts.opened?.preloaded ?? []).map(inStore)) {
    if (local(record.title) || record.deleted) continue;
    const fields = { ...record.fields };
    delete fields["title"];
    for (const key of record.omitted ?? []) delete fields[key];
    omitted.set(record.title, [...(record.omitted ?? [])]);
    landed.set(record.title, { ...record, fields, omitted: [...(record.omitted ?? [])] });
  }
  crested(() => { for (const record of opts.opened?.held ?? []) land(inStore(record)); });
  const unsubscribe = transport.onMessage(onMessage);
  if (!opts.opened) transport.send(glassPortOpen(opts));
  transport.send({ type: "port:presence", portId, actorKey: opts.actor, beat: 0 });
  // The road hands messages over from its first listener on, so an adopted write stands before the snapshot that answers it.
  for (const write of opts.adopt ?? []) {
    pending.set(write.txId, { parts: [...(pending.get(write.txId)?.parts ?? []), { title: write.title, record: write.record, unseen: write.unseen ?? [] }] });
    rememberOwn(write.title, write.txId);
    resetting = true;
  }
  const loadBody = (title: string): Promise<string | undefined> => {
    if (resetting) return new Promise(resolve => { unasked.push({ title, generation: 0, resolve }); });
    if (!omitted.get(title)?.includes("text")) return Promise.resolve(ownFields(wiki, title)?.text ?? landed.get(title)?.fields["text"]);
    return new Promise(resolve => askBody(title, resolve));
  };
  const askBody = (title: string, resolve: (text: string | undefined) => void): void => {
    const askId = `${portId}:load:${++askNumber}`;
    loading.set(askId, { title, generation: generations.get(title) ?? 0, resolve });
    transport.send({ type: "port:ask", portId, askId, kind: "load", subject: toWire(title), fields: ["text"] });
  };
  /** Bodies asked of a port that went, asked again of the one that stands. */
  const askAgain = (): void => {
    for (const ask of unasked.splice(0)) if (omitted.get(ask.title)?.includes("text")) askBody(ask.title, ask.resolve); else ask.resolve(ownFields(wiki, ask.title)?.text);
  };
  /** One call through the island's door: `subject` names the verb word, an address or a whole call sigil; `params` its named values. */
  const call = (subject: string, params: Readonly<Record<string, unknown>> = {}): Promise<GlassCallAnswer> => {
    if (closed) return Promise.resolve({ status: "refused", reason: "port-closed" });
    const askId = `${portId}:call:${++askNumber}`;
    const args: Record<string, string> = {};
    for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null) args[key] = typeof value === "string" ? value : JSON.stringify(value);
    return new Promise(resolve => { calling.set(askId, resolve);
      transport.send({ type: "port:ask", portId, askId, kind: "call", subject, args }); });
  };
  /**
   * THE SECOND MEANING OF DELETE (`lar:///ha.ka.ba/lares/api/pono/kapae` #/core-cut, recipe-layer-model
   * #/delete-reveals-or-shadows). The engine's own delete leaves through `onChange` as a `reveal`: the record retracts and whatever
   * stands beneath surfaces. This act hides instead: the title leaves the page and a kāpae rises over every lower copy. It waits
   * behind a write of the same title still in flight, and answers what the island answered; a refusal stands the tiddler back.
   */
  const raiseKapae = (storeTitle: string): Promise<GlassCallAnswer> => {
    if (closed) return Promise.resolve({ status: "refused", reason: "port-closed" });
    if (local(storeTitle)) return Promise.resolve({ status: "refused", reason: "local-title" });
    return new Promise(resolve => {
      hiding.set(storeTitle, [...(hiding.get(storeTitle) ?? []), resolve]);
      if (resetting || optimistic(storeTitle)) hideNext.add(storeTitle); else sendHide(storeTitle);
    });
  };
  return {
    call,
    raiseKapae,
    /** The records the island landed here and still holds, by title. */
    landedTitles(): string[] { return [...landed].filter(([, record]) => record !== null).map(([title]) => title); },
    deferredTitles(): string[] { return [...deferred]; },
    /** No write stands in flight and no edit waits behind one: the port holds nothing the island has yet to answer. */
    /** How many local writes this port has sent: it only grows, so a test can wait for an edit's write to go out before it waits for quiet. */
    writesSent(): number { return writesSent; },
    /** The titles whose words the island refused: they rest in this page alone, as it shows them now. */
    unkeptDrafts(): string[] { return [...unkept].filter((title) => standsReal(wiki, title)); },
    quiescent(): boolean { return this.waitingTitles().length === 0; },
    /** Every title with a change no island has answered: in flight, waiting behind a write, or waiting to go again after a reset. */
    waitingTitles(): string[] { return [...new Set([...[...pending.values()].flatMap(tx => tx.parts.map(part => part.title)), ...deferred, ...hideNext])]; },
    tagImages(): ReadonlyMap<string, readonly string[]> { return new Map(tagged); },
    pendingWrites(): PendingWrite[] { return [...pending].flatMap(([txId, { parts }]) => parts.map(({ title, record, unseen }) => ({ txId, title, record, ...(unseen.length ? { unseen } : {}) }))); },
    resendPending() {
      for (const [txId, tx] of pending) if (flying.has(txId)) dispatch(txId, tx);
    },
    onLanded(listener: (change: Change) => void) { landedListeners.add(listener); return () => landedListeners.delete(listener); },
    onPeerEdit(listener: (change: Change) => void) { peerListeners.add(listener); return () => peerListeners.delete(listener); },
    onPresence(listener: (presence: Extract<PortIslandToVesselMsg, { type: "port:presence" }>) => void) {
      presenceListeners.add(listener); return () => presenceListeners.delete(listener);
    },
    onRefused(listener: (result: RefusedWrite) => void) {
      refusedListeners.add(listener); return () => refusedListeners.delete(listener);
    },
    omittedFields(title: string) { return [...(omitted.get(title) ?? [])]; },
    openBody(title: string): Promise<string | undefined> { opened.add(title); return loadBody(title); },
    closeBody(title: string) { opened.delete(title); },
    openDraft(title: string) { return this.openBody(title); },
    postPresence(beat: number, state?: unknown) { transport.send({ type: "port:presence", portId, actorKey: opts.actor, beat, state }); },
    close() { if (closed) return; closed = true; clearTimeout(retry); clearTimeout(reopening); wiki.removeEventListener("change", onChange); wiki.removeEventListener("lazyLoad", onLazyLoad); unsubscribe();
      for (const settle of calling.values()) settle({ status: "refused", reason: "port-closed" });
      calling.clear();
      for (const title of [...hiding.keys()]) settleHide(title, { status: "refused", reason: "port-closed" });
      transport.send({ type: "port:close", portId }); },
  };
}

/** The host lends both the TW5 instance and its port transport when startup runs. */
export function makeGlassPortStartup(opts: Omit<GlassPortOptions, "wiki" | "Tiddler"> & {
  tw: { wiki: GlassWiki; Tiddler: GlassPortOptions["Tiddler"] };
}) {
  return { name: "glass-port-adaptor", platforms: ["browser"] as ["browser"], after: ["startup"] as ["startup"],
    startup() { return makeGlassPortAdaptor({ ...opts, wiki: opts.tw.wiki, Tiddler: opts.tw.Tiddler }); } };
}
