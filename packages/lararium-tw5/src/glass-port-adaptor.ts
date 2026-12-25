import type { RefusedWrite } from "./refused-words.js";
import { SKINNY_CARRIER_THRESHOLD } from "@lararium/mesh/content-handle";
import { PORT_OPEN_REFUSALS, readPortVesselMsg } from "@lararium/mesh/record-port";
import type { PortHolderMsg, PortIslandToVesselMsg, PortWireRecord, PortWidthName, PortWriteRecord, PortWrittenRecord } from "@lararium/mesh/record-port";
import type { LarTiddlerChange } from "@lararium/mesh/tiddler-store";
import { naluFieldsOf } from "./nalu-form.js";
import { portBatches, PORT_MESSAGE_BYTES } from "./record-port-projection.js";

export interface GlassWiki {
  /** `change` hands the changed titles; `lazyLoad` hands one title. */
  addEventListener(type: "change" | "lazyLoad", listener: (event: any) => void): void;
  removeEventListener(type: "change" | "lazyLoad", listener: (event: any) => void): void;
  getTiddler(title: string): { fields: Record<string, unknown>; getFieldStrings?(): Record<string, string> } | undefined;
  /** TiddlyWiki's own test for a REAL tiddler: `getTiddler` also answers a title that only a plugin's shadow holds. */
  tiddlerExists?(title: string): boolean;
  /** TiddlyWiki's own count of a title's changes, the pattern its syncer tells a landing from typing by. */
  getChangeCount(title: string): number;
  readonly changeCount?: Readonly<Record<string, number>>;
  readonly changedTiddlers?: Readonly<Record<string, unknown>>;
  addTiddler(tiddler: unknown): void;
  deleteTiddler(title: string): void;
}
/** What the road itself says: another vessel stands under the page, or the vessel refused a message (`opening` where that message opened). */
export type GlassRoadMsg = { readonly type: "transport:rebound"; readonly reason?: string } | { readonly type: "transport:refused"; readonly reason: string; readonly portId?: string; readonly opening?: boolean };
export interface GlassTransport {
  send(message: Record<string, unknown>): unknown;
  onMessage(listener: (message: PortHolderMsg | GlassRoadMsg) => void): () => void;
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
  /** Read by nobody: the page's own files still pass it, and it leaves with their next edit. */
  mintTx?: () => string;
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
/** The most one written tiddler weighs on the wire. The house's one size wall reads each field (`SKINNY_CARRIER_THRESHOLD`, a whole
 *  book of text), so this leaves room for the wire's own escapes and the other fields, and refuses nothing the wall admits in prose. */
const GLASS_RECORD_BYTES = 4 * SKINNY_CARRIER_THRESHOLD;
/** The most one chunk of the snapshot weighs. */
const GLASS_BATCH_BYTES = 262144;
const pastWall = (fields: Readonly<Record<string, string>>): boolean =>
  Object.values(fields).some((value) => value.length * 3 > SKINNY_CARRIER_THRESHOLD && new TextEncoder().encode(value).length > SKINNY_CARRIER_THRESHOLD);
/** Why the port would read no message that carries this record, judged by the port's own reader; null where it reads one. */
const unreadable = (record: PortWriteRecord): string | null =>
  pastWall(record.fields) ? "record-too-large" : readPortVesselMsg({ type: "port:write", portId: "p", records: [record] }) ? null
    : record.title.length > 1024 ? "title-too-long" : Object.keys(record.fields).length > 256 ? "too-many-fields" : "port-malformed";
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
type Change = { title: string; fields: Record<string, string>; deleted?: true };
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
export const tw5List = (list: readonly unknown[]): string =>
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
const sameFields = (a: Readonly<Record<string, string>>, b: Readonly<Record<string, string>>): boolean => {
  const names = Object.keys(a);
  return names.length === Object.keys(b).length && names.every((name) => a[name] === b[name]);
};

/** A call's reply on the glass: the island's answer carrier, or the refusal code its door named. */
export type GlassCallAnswer =
  | { readonly status: "answered"; readonly answer: Record<string, unknown> }
  | { readonly status: "refused"; readonly reason: string; readonly detail?: string; readonly cure?: string };

/**
 * ONE PAGE'S WIKI AND ITS ISLAND, A THREAD APART. What a tick changed leaves as one message of whole tiddlers; the island answers each title
 * back whole, merged with whatever else landed, and the page shows that. While a title's answer waits, nothing the island says of it
 * shows: `sent` counts its writes, or the answer to "a" would overwrite "abc". The CRDT behind the island compares fields; this compares none.
 */
export function makeGlassPortAdaptor(opts: GlassPortOptions) {
  const { wiki, Tiddler, transport, portId } = opts;
  const owns = opts.owns ?? (() => true);
  const toWire = (title: string): string => (opts.titles ? opts.titles.toWire(title) : title);
  /** A record as the port handed it, under the title the store gives it. */
  const inStore = <R extends { title: string }>(record: R): R => (opts.titles ? { ...record, title: opts.titles.toStore(record.title) } : record);
  /** The titles the island holds, and the layer each copy rests in: a snapshot sweeps by them, and a delete names the layer it takes from. */
  const landed = new Map<string, string | undefined>();
  const omitted = new Map<string, readonly string[]>();
  /** Per title, the writes no island has answered. */
  const sent = new Map<string, number>();
  /** Titles changed and not sent: the road stands shut or opens now, or a copy waits for the body it took from another title. */
  const waiting = new Set<string>();
  /** TiddlyWiki's change count of each title as this port last landed or sent it: a higher count carries a hand's edit. */
  const seen = new Map<string, number>();
  /** Titles whose words the island refused and this page still shows: they rest nowhere else. */
  const unkept = new Set<string>();
  /** Titles a named act hides, and who waits on each answer (`raiseKapae`). */
  const hiding = new Map<string, Array<(answer: GlassCallAnswer) => void>>();
  /** `opening` until a whole snapshot arrives; `shut` once an open got refused, until a hand or another vessel asks again. */
  let road: "opening" | "open" | "shut" = opts.opened ? "open" : "opening";
  type Load = { readonly title: string; readonly whole?: true; readonly resolve: (text: string | undefined) => void };
  const loading = new Map<string, Load>();
  const unasked: Load[] = [];
  /** THE ONE CALL ON THE PORT (comms-ux 12): each `call` ask in flight, answered by its askId; the island's record-port handler runs it. */
  const calling = new Map<string, (answer: GlassCallAnswer) => void>();
  let chunks: PortWireRecord[] = [];
  const peerListeners = new Set<(change: Change) => void>();
  const presenceListeners = new Set<(presence: Extract<PortIslandToVesselMsg, { type: "port:presence" }>) => void>();
  const refusedListeners = new Set<(result: RefusedWrite) => void>();
  const say = (word: RefusedWrite): void => { for (const listener of refusedListeners) listener(word); };
  const opened = new Set<string>();
  let askNumber = 0;
  let closed = false;
  // A title another port owns reads as local here: this adaptor neither sends it, lands it nor sweeps it.
  const local = (title: string) => glassLocalTitle(title, opts.localFilter) || !owns(title);
  const real = (title: string): boolean => standsReal(wiki, title);
  const mark = (title: string): void => { seen.set(title, wiki.getChangeCount(title)); };
  const typed = (title: string): boolean => wiki.getChangeCount(title) > (seen.get(title) ?? Infinity);
  /** Words of this page's own stand here that the island has not taken, so nothing it says shows over them. */
  const holds = (title: string): boolean => sent.has(title) || waiting.has(title) || typed(title) || (unkept.has(title) && real(title));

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
  /** The island's copy of a title, shown whole. Nothing moves where the page reads so already. */
  const show = ({ title, fields: { title: _name, ...fields }, omitted: missing = [], bag, deleted }: PortWireRecord, peer = false): void => {
    if (local(title)) return;
    if (deleted) { landed.delete(title); omitted.delete(title); opened.delete(title); } else { landed.set(title, bag); omitted.set(title, missing); }
    const own = ownFields(wiki, title);
    if (deleted ? own === null : own !== null && !missing.length && sameFields(own, fields)) return;
    crested(() => hand!({ title, record: deleted ? null : { tiddler: { ...shownFields(fields, missing, title), title } }, origin }));
    mark(title);
    if (peer) for (const listener of peerListeners) listener({ title, fields, ...(deleted ? { deleted } : {}) });
    // A record may arrive without its body; an opened one loads again, so the editor never loses its text.
    if (opened.has(title) && missing.includes("text") && ![...loading.values(), ...unasked].some((load) => load.title === title)) void loadBody(title);
  };

  const onChange = (changes: Record<string, unknown>): void => {
    if (closed) return;
    // A CHANGE OF SHADOWS ALONE CROSSES NO PORT. TiddlyWiki marks each change `shadow` or `normal`; a plugin that lands, changes or
    // leaves after boot raises one `shadow` change per title it packs, and none of those titles holds a record of this wiki.
    go(Object.keys(changes).filter((title) => {
      const kind = changes[title] as { shadow?: boolean; normal?: boolean } | null | undefined;
      return !(kind && typeof kind === "object" && kind.shadow && !kind.normal) && !local(title) && wiki.getChangeCount(title) > (seen.get(title) ?? 0);
    }));
  };
  /** What a title says now: its tiddler whole, or its leave. A page's own delete reveals, as TiddlyWiki's does, and names the layer it takes from. */
  const recordOf = (title: string): PortWriteRecord => {
    const fields = ownFields(wiki, title);
    if (fields) {
      const unseen = (omitted.get(title) ?? []).filter((key) => !Object.hasOwn(fields, key));
      return { title: toWire(title), fields, ...(unseen.length ? { unseen } : {}) };
    }
    if (hiding.has(title)) return { title: toWire(title), fields: {}, tombstone: true, mode: "kapae" };
    const from = landed.get(title);
    return { title: toWire(title), fields: {}, tombstone: true, mode: "reveal", ...(from === undefined ? {} : { from }) };
  };
  let borrowing = false;
  /**
   * EVERY TITLE THAT MOVED LEAVES IN ONE WRITE, saves before leaves: TiddlyWiki lets a draft go before it writes the page, and the island reads
   * from the standing draft where the page's edit began.
   */
  const go = (titles: readonly string[]): void => {
    if (closed || !titles.length) return;
    titles.forEach(mark);
    const copies = titles.filter((title) => sourceOf(title) !== null);
    if (road !== "open" || borrowing || copies.length) {
      for (const title of titles) waiting.add(title);
      if (road === "shut") open(); else if (road === "open" && !borrowing) void borrow(copies);
      return;
    }
    const records = new Map(titles.map((title) => [title, recordOf(title)]));
    // A SAVE THE PORT CANNOT READ GETS NO ANSWER, so the page answers it, refused; the titles leaving beside it stand back, as the island rules.
    const turned = titles.filter(real).flatMap((title) => { const reason = unreadable(records.get(title)!); return reason === null ? [] : [{ title, reason }]; });
    for (const { title } of turned) { records.delete(title); unkept.add(title); }
    if (turned.length) for (const title of titles) if (!real(title)) { records.delete(title); ask({ title, whole: true, resolve: () => {} }); }
    const leaves = [...records.keys()].filter((title) => !real(title));
    const wire = [...[...records.keys()].filter(real), ...leaves].map((title) => ({ title, record: records.get(title)! }));
    for (const { title } of wire) sent.set(title, (sent.get(title) ?? 0) + 1);
    for (const batch of portBatches(wire, PORT_MESSAGE_BYTES)) if ((road as string) === "open") transport.send({ type: "port:write", portId, records: batch.map(({ record }) => record) });
    const behind = titles.filter((title) => !real(title) && !hiding.has(title));
    for (const word of turned) say({ ...word, behind });
  };

  /** The title whose body a copy still waits for: TiddlyWiki renames, clones and drafts by copying fields, and the body rests under another title. */
  const sourceOf = (title: string): string | null => {
    if (!real(title)) return null;
    const { _is_skinny: copy, text, "draft.of": of } = wiki.getTiddler(title)!.fields;
    if (!unfetched(copy) || text) return null;
    const source = copy === UNFETCHED ? String(of ?? "") : copy.slice(UNFETCHED.length + 1);
    return source && source !== title ? source : null;
  };
  /** Each copy takes its body, then everything that waited leaves. A body the island will not hand over keeps its copy and its source here. */
  const borrow = async (copies: readonly string[]): Promise<void> => {
    borrowing = true;
    const keep = new Set<string>();
    await Promise.all(copies.map(async (title) => {
      const source = sourceOf(title)!, body = await loadBody(source);
      if (closed || sourceOf(title) !== source) return;
      if (body === undefined && landed.has(source)) { keep.add(title); keep.add(source); return; }
      const { _is_skinny: _mark, ...fields } = wiki.getTiddler(title)!.fields;
      wiki.addTiddler(new Tiddler({ ...fields, text: body ?? "" }));
    }));
    borrowing = false;
    const ready = [...waiting].filter((title) => !keep.has(title));
    if (closed || road !== "open") return;
    for (const title of ready) waiting.delete(title);
    go(ready);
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

  /**
   * THE PORT OPENS ONCE each time its island or its vessel leaves: the open wakes the wiki, and the snapshot it answers with stands in for everything
   * missed. What this page asked of the island that left gets no answer: a body asks again, and a call hears so, since it may have run.
   */
  const open = (): void => {
    road = "opening";
    unasked.push(...loading.values()); loading.clear();
    for (const [askId, settle] of calling) { calling.delete(askId); settle({ status: "refused", reason: "port-reopened", detail: "the road to the house closed before an answer came, so the call may have run" }); }
    transport.send(glassPortOpen(opts));
  };
  const refusedOpen = (reason: string): void => {
    if (road !== "opening") return;
    road = "shut";
    say({ title: opts.wikiUri, reason, shut: () => { if (!closed && road === "shut") open(); } });
  };
  /** The wiki whole, as the island reads it: every title this page owes nothing takes it, then what the page still owes goes once, as it reads now. */
  const whole = (records: readonly PortWireRecord[]): void => {
    const titles = new Set(records.map((record) => record.title));
    for (const title of [...landed.keys()]) if (!titles.has(title) && !holds(title)) show({ title, fields: {}, deleted: true });
    for (const record of records) if (!holds(record.title)) show(record);
    road = "open";
    say({ title: opts.wikiUri, reason: "", kept: true });
    const owed = [...new Set([...sent.keys(), ...waiting])];
    sent.clear(); waiting.clear();
    go(owed);
    for (const load of unasked.splice(0)) if (load.whole || omitted.get(load.title)?.includes("text")) ask(load); else load.resolve(ownFields(wiki, load.title)?.text);
  };
  /** One title's answer; `behind` names the deletes the island held back in the same write. */
  const answered = ({ refused, ...record }: PortWrittenRecord, behind: readonly string[]): void => {
    const { title } = record, left = (sent.get(title) ?? 0) - 1;
    if (left > 0) { sent.set(title, left); return; }
    sent.delete(title);
    const hides = hiding.get(title);
    hiding.delete(title);
    for (const settle of hides ?? []) settle(refused === undefined ? { status: "answered", answer: { title, mode: "kapae" } } : { status: "refused", reason: refused });
    if (waiting.has(title) || typed(title)) return;   // a later word of this title goes out next
    // A REFUSED SAVE STAYS AS TYPED, and the next edit of the title sends it anew. A refused leave stands back.
    if (refused !== undefined && real(title)) { unkept.add(title); if (!record.deleted) landed.set(title, record.bag); say({ title, reason: refused, behind }); return; }
    if (refused === undefined && unkept.delete(title)) say({ title, reason: "", kept: true });
    // Another hand's words merged into this save: the page shows what came to rest, as it shows a peer's.
    show(record, refused === undefined && real(title));
    // One refusal speaks once, and a title gone anyway needs none: the alert of a save turned down for its own words names each title it held back.
    if (refused !== undefined && refused !== "save-refused" && !record.deleted) say({ title, reason: refused, left: hides ? "kapae" : "reveal" });
  };
  // ONE PORT MESSAGE, ONE CREST: a snapshot's records, a changes batch or a write's answers land together through the engine's door, in
  // the message's own order, so the wiki dispatches the message once.
  const onMessage = (msg: PortHolderMsg | GlassRoadMsg): void => {
    if (closed) return;
    if (msg.type === "transport:rebound") { open(); return; }
    if ("portId" in msg && msg.portId !== undefined && msg.portId !== portId) return;
    if (msg.type === "transport:refused") { if (msg.opening) refusedOpen(msg.reason); else if (road === "open") open(); return; }
    if (msg.type === "port:gone") { if (road !== "shut") open(); return; }   // a refused open held no port to lose
    if (msg.type === "port:reset") { if (PORT_OPEN_REFUSALS.has(msg.reason)) refusedOpen(msg.reason); else open(); return; }
    crested(() => hear(msg));
  };
  const hear = (msg: PortIslandToVesselMsg): void => {
    if (msg.type === "port:snapshot") {
      if (msg.i === 1) chunks = [];
      for (const record of msg.records) chunks.push(inStore(record));
      if (msg.i === msg.n) whole(chunks.splice(0));
    } else if (msg.type === "port:changes") {
      for (const entry of msg.entries.map(inStore)) if (!holds(entry.title)) show(entry, true);
    } else if (msg.type === "port:written") {
      const records = msg.records.map(inStore);
      const behind = records.filter(({ title, refused, deleted }) => refused === "save-refused" && !deleted && !hiding.has(title)).map(({ title }) => title);
      for (const record of records) answered(record, behind);
    } else if (msg.type === "port:answer" && calling.has(msg.askId)) {
      const settle = calling.get(msg.askId)!;
      calling.delete(msg.askId);
      settle(msg.status === "answered"
        ? { status: "answered", answer: (msg.result ?? {}) as Record<string, unknown> }
        : { status: "refused", reason: msg.reason ?? "call-refused", ...(msg.detail === undefined ? {} : { detail: msg.detail }), ...(msg.cure === undefined ? {} : { cure: msg.cure }) });
    } else if (msg.type === "port:answer") {
      const load = loading.get(msg.askId);
      if (!load) return;
      loading.delete(msg.askId);
      const { title } = load, record = msg.status === "answered" && Array.isArray(msg.result) ? (msg.result as PortWireRecord[]).map(inStore).find((one) => one.title === title) : undefined;
      if (record && !holds(title)) {
        if (load.whole) show(record);
        else if (landed.has(title)) show({ ...record, fields: { ...ownFields(wiki, title), ...record.fields }, omitted: (omitted.get(title) ?? []).filter((key) => !Object.hasOwn(record.fields, key)) });
      }
      load.resolve(!landed.has(title) ? undefined : record ? record.fields["text"] : ownFields(wiki, title)?.text);
    } else if (msg.type === "port:presence" && msg.actorKey !== opts.actor) {
      for (const listener of presenceListeners) listener(msg);
    }
  };
  const ask = (load: Load): void => {
    if (road !== "open") { unasked.push(load); return; }
    const askId = `${portId}:load:${++askNumber}`;
    loading.set(askId, load);
    transport.send({ type: "port:ask", portId, askId, kind: "load", subject: toWire(load.title), ...(load.whole ? {} : { fields: ["text"] }) });
  };
  const loadBody = (title: string): Promise<string | undefined> => {
    if (road === "open" && !omitted.get(title)?.includes("text")) return Promise.resolve(ownFields(wiki, title)?.text);
    return new Promise(resolve => ask({ title, resolve }));
  };

  // WHAT THIS WIKI DID BEFORE THE PORT TOOK IT stands as seen, save an edit TiddlyWiki has yet to tell of: that one goes with the rest.
  for (const [title, count] of Object.entries(wiki.changeCount ?? {})) if (!Object.hasOwn(wiki.changedTiddlers ?? {}, title)) seen.set(title, count);
  // What the engine booted with stands as landed before the port's next message can arrive.
  for (const { title, bag, omitted: missing = [], deleted } of (opts.opened?.preloaded ?? []).map(inStore)) if (!local(title) && !deleted) { landed.set(title, bag); omitted.set(title, missing); }
  crested(() => { for (const record of opts.opened?.held ?? []) show(inStore(record)); });
  const unsubscribe = transport.onMessage(onMessage);
  if (!opts.opened) transport.send(glassPortOpen(opts));
  transport.send({ type: "port:presence", portId, actorKey: opts.actor, beat: 0 });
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
   * stands beneath surfaces. This act hides instead: the title leaves the page and a kāpae rises over every lower copy. It answers what
   * the island answered; a refusal stands the tiddler back.
   */
  const raiseKapae = (storeTitle: string): Promise<GlassCallAnswer> => {
    if (closed) return Promise.resolve({ status: "refused", reason: "port-closed" });
    if (local(storeTitle)) return Promise.resolve({ status: "refused", reason: "local-title" });
    return new Promise(resolve => {
      hiding.set(storeTitle, [...(hiding.get(storeTitle) ?? []), resolve]);
      if (real(storeTitle)) wiki.deleteTiddler(storeTitle);
      go([storeTitle]);
    });
  };
  return {
    call,
    raiseKapae,
    /** The titles whose words the island refused: they rest in this page alone, as it shows them now. */
    unkeptDrafts(): string[] { return [...unkept].filter(real); },
    /** The port holds nothing the island has yet to answer. */
    quiescent(): boolean { return sent.size === 0 && waiting.size === 0; },
    /** Every title with a change no island has answered. */
    waitingTitles(): string[] { return [...new Set([...sent.keys(), ...waiting])]; },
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
    close() { if (closed) return; closed = true; wiki.removeEventListener("change", onChange); wiki.removeEventListener("lazyLoad", onLazyLoad); unsubscribe();
      for (const settle of [...calling.values(), ...[...hiding.values()].flat()]) settle({ status: "refused", reason: "port-closed" });
      calling.clear(); hiding.clear();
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
