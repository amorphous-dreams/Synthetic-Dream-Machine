import type { RefusedWrite } from "./refused-words.js";
import { isReaderTitle } from "./wiki-view.js";
import { leaveTheWalk } from "./leave-the-walk.js";
import { SEALED_MESSAGE_MAX_BYTES } from "@lararium/mesh/sealed-carriage";
import { PORT_ARRIVING_PREFIX, PORT_OPEN_REFUSALS } from "@lararium/mesh/record-port";
import type { PortHeads, PortHolderMsg, PortIslandToVesselMsg, PortWireRecord, PortWidthName } from "@lararium/mesh/record-port";
import type { LarTiddlerChange } from "@lararium/mesh/tiddler-store";
import { naluFieldsOf } from "./nalu-form.js";
import { standBodies, type BodyRoad, type BodyState, type BodyWiki } from "./bodies-by-cid.js";
import { draftsTakeWords } from "./draft-takes-words.js";
import { islandSays } from "./record-port-projection.js";
import { canonFloorOf, FLOOR_BAG, HERM_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";

/** The bags the herm reads canon from (`HERM_CANON`, canon-standing): a copy resting in one says canon's own words. */
const HERM_CANON_BAGS: readonly string[] = [FLOOR_BAG, ...canonFloorOf(HERM_WIKI_SLUG)];

export interface GlassWiki {
  /** `change` hands the changed titles. */
  addEventListener(type: "change", listener: (event: any) => void): void;
  removeEventListener(type: "change", listener: (event: any) => void): void;
  getTiddler(title: string): { fields: Record<string, unknown>; getFieldStrings?(): Record<string, string> } | undefined;
  /** TiddlyWiki's own test for a REAL tiddler: `getTiddler` also answers a title that only a plugin's shadow holds. */
  tiddlerExists?(title: string): boolean;
  /** TiddlyWiki's own count of a title's changes, the pattern its syncer tells a landing from typing by. */
  getChangeCount(title: string): number;
  /** Seated on the face's own store once a view reads another wiki through it (`wiki-view.ts`): whether a title rests there for that wiki. */
  restsForAnotherWiki?(title: string): boolean;
  /** TiddlyWiki's own free title for a draft of a page. */
  generateDraftTitle?(title: string): string;
  readonly changeCount?: Readonly<Record<string, number>>;
  readonly changedTiddlers?: Readonly<Record<string, unknown>>;
  addTiddler(tiddler: unknown): void;
  deleteTiddler(title: string): void;
  /** TiddlyWiki's own change telling: a `shadow` change paints a title again and crosses no port. */
  enqueueTiddlerEvent?(title: string, isDeleted?: boolean, isShadow?: boolean): void;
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
  /** THE PAGE HOLDS EACH BAG WHOLE: a TiddlyWiki engine reads every field of every record, so its port opens at full alone. */
  width: Extract<PortWidthName, "full">;
  localFilter?: string[];
  /**
   * WHICH STORE TITLES THIS PORT OWNS. Several adaptors may share one store (the face's engine holds a pinned wiki's pages by
   * full address), and each hears every change of it: an adaptor lands and sweeps only the titles this predicate admits, so
   * no port moves another wiki's record. Absent, the adaptor owns every title, as a single-port page does.
   */
  owns?: (storeTitle: string) => boolean;
  /**
   * THE TITLE MAP between the store and the wire. The store may hold a wiki's record under a fuller name than the wiki gives it
   * (`lar://camp/#Room%204` in the store, `Room 4` on that wiki's port): `toStore` turns each record the port hands over, `toWire`
   * each ask. Every map the adaptor keeps speaks store titles. Absent, both sides speak one title.
   */
  titles?: { toStore(wireTitle: string): string; toWire(storeTitle: string): string };
  /**
   * THE ENGINE'S CREST DOOR (`$tw.lares.applyNaluCrest`): every record a port message lands crosses it, through the crest's own
   * land hand, so a glass landing meets the wiki through the same door, the same nalu form and the same crest law as an island
   * shore's slice. Absent (an engine whose applier carries no door), each message lands bare in one synchronous run.
   */
  crest?: <T>(run: (land: (change: LarTiddlerChange) => void) => T) => T;
  /**
   * Whether this page's own words for a store title still wait on their wiki. A hand's edit leaves by another road (`far-writes.ts`, the put
   * and delete cards); an arrival over words that wait stands aside, and once they rest `settle` asks the island for that title.
   */
  held?: (storeTitle: string) => boolean;
  /** The store that lists each tiddler too heavy to leave this vessel (`SAVING_PREFIX`), and the name it gives a title there. Absent, the port's own store under its own titles. */
  saving?: { readonly wiki: GlassWiki; named(title: string): string };
}
/** One tiddler per title the house holds and no other device can take: `$:/temp/lares/saving/<title>`, with `saving-title` and `state` `here`. */
export const SAVING_PREFIX = "$:/temp/lares/saving/";
/** Who hears each store's changes in the turn they happen, by store: one wrap of `enqueueTiddlerEvent` serves every adaptor on it. */
const storeTaps = new WeakMap<object, Set<(title: string, isShadow: boolean) => void>>();
/**
 * Hear every change of `wiki` IN THE TURN IT HAPPENS. TiddlyWiki tells its `change` listeners one tick later, and a page may end
 * inside that tick; its store calls `enqueueTiddlerEvent` synchronously from every add and delete, so the tap rides that call.
 * False where the store offers no such call (a test's plain store): the caller then keeps at the `change` event.
 */
const tapStore = (wiki: GlassWiki, hear: (title: string, isShadow: boolean) => void): (() => void) | false => {
  if (typeof wiki.enqueueTiddlerEvent !== "function") return false;
  let heard = storeTaps.get(wiki);
  if (!heard) {
    const all = heard = new Set();
    storeTaps.set(wiki, all);
    const tell = wiki.enqueueTiddlerEvent;
    wiki.enqueueTiddlerEvent = function (this: GlassWiki, title: string, isDeleted?: boolean, isShadow?: boolean): void {
      tell.call(this, title, isDeleted, isShadow);
      for (const each of [...all]) each(title, isShadow === true);
    };
  }
  heard.add(hear);
  return () => { heard.delete(hear); };
};
/** Pictures one page fetches at once: the island holds a bounded line of asks, and a person's own calls share it. */
const PICTURE_LANES = 4;
/** The island's refusals that say more than "not here yet": every other one leaves the picture waiting. */
const BODY_REFUSALS: Readonly<Record<string, Exclude<BodyState, "here">>> = { "cas-private": "private", "cas-contract": "private", "cas-corrupt": "broken" };
/** Where one chunk of the snapshot ends and the next begins; a heavier record rides a chunk alone. */
const GLASS_BATCH_BYTES = 262144;
/**
 * Whether a tiddler weighs more than one message between two vessels carries (`SEALED_MESSAGE_MAX_BYTES`): it rests here, and reaches
 * no other device. This reads the words bare; the store's own packing may move the true edge a little either way.
 */
const staysHere = (fields: Readonly<Record<string, string>>): boolean => {
  const values = Object.values(fields), letters = values.reduce((sum, value) => sum + value.length, 0);
  if (letters * 3 <= SEALED_MESSAGE_MAX_BYTES) return false;
  return letters > SEALED_MESSAGE_MAX_BYTES || values.reduce((sum, value) => sum + new TextEncoder().encode(value).length, 0) > SEALED_MESSAGE_MAX_BYTES;
};
/** The `port:open` this adaptor sends, at its stand and after each reset. */
export function glassPortOpen(opts: Pick<GlassPortOptions, "portId" | "wikiUri" | "actor" | "width" | "localFilter">): Record<string, unknown> {
  return { type: "port:open", portId: opts.portId, wikiUri: opts.wikiUri, actor: opts.actor,
    width: opts.width, edits: true, presence: true, maxBatchBytes: GLASS_BATCH_BYTES,
    ...(opts.localFilter ? { localFilter: opts.localFilter } : {}) };
}
/**
 * A title the island speaks and the page only shows: a bag's arriving tiddler (`PORT_ARRIVING_PREFIX`), and what the island says of
 * its own engine and plugins (`islandSays`). It lands and leaves by the port's word like any record, and no edit of it here crosses back.
 */
export const glassFedTitle = (title: string): boolean => title.startsWith(PORT_ARRIVING_PREFIX) || islandSays(title);
/** True for a title the glass keeps to itself: its own story and history, and the tier-local prefixes. */
export function glassLocalTitle(title: string, localFilter: readonly string[] = []): boolean {
  return title === "$:/StoryList" || title === "$:/HistoryList" || isReaderTitle(title) ||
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
 * A SHADOW NEVER SPEAKS FOR THE WIKI. `getTiddler` answers a title a plugin's shadow still holds after the real tiddler left, so only a
 * real tiddler's fields count as the copy this page shows of the wiki.
 */
const ownFields = (wiki: GlassWiki, title: string): Record<string, string> | null => {
  if (!standsReal(wiki, title)) return null;
  const tiddler = wiki.getTiddler(title);
  if (!tiddler) return null;
  const own = typeof tiddler.getFieldStrings === "function" ? tiddler.getFieldStrings() : null;
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(own ?? tiddler.fields)) {
    if (key === "title" || value === undefined) continue;
    fields[key] = typeof value === "string" ? value : value instanceof Date ? tw5Date(value) : Array.isArray(value) ? tw5List(value) : String(value);
  }
  return fields;
};
/** A call's reply on the glass: the island's answer carrier, or the refusal code its door named. */
export type GlassCallAnswer =
  | { readonly status: "answered"; readonly answer: Record<string, unknown> }
  | { readonly status: "refused"; readonly reason: string; readonly detail?: string; readonly cure?: string };

/**
 * ONE WIKI'S RECORDS OVER THE PORT, A THREAD APART. What the island says of a title shows whole in the page's store, and the port carries
 * no save: a hand's words leave by the put and delete cards (`far-writes.ts`). An arrival over words still waiting sets the title by, and
 * once they rest the port asks the island for it. The CRDT behind the island compares fields; this compares none.
 */
export function makeGlassPortAdaptor(opts: GlassPortOptions) {
  const { wiki, Tiddler, transport, portId } = opts;
  const owns = opts.owns ?? (() => true);
  const toWire = (title: string): string => (opts.titles ? opts.titles.toWire(title) : title);
  /** A record as the port handed it, under the title the store gives it. */
  const inStore = <R extends { title: string }>(record: R): R => (opts.titles ? { ...record, title: opts.titles.toStore(record.title) } : record);
  /** The titles the island holds, and the layer each copy rests in: a snapshot sweeps by them, and `lar.bag[]` reads the layer. */
  const landed = new Map<string, string | undefined>();
  /** Where each layer stood at the last whole snapshot: a title whose own arrival names no heads reads by it. */
  let snapshotAt: readonly PortHeads[] | undefined;
  /** What the herm says each title holds of canon (`held`, `edited`), kept beside the store and never in a tiddler's fields: no save carries it. */
  const canon = new Map<string, "held" | "edited">();
  /** TiddlyWiki's change count of each title as this port last landed or heard it: a higher count carries a hand's edit. */
  const seen = new Map<string, number>();
  /** The titles the saving tiddlers list. */
  const told = new Set<string>();
  /** The titles an arrival reached behind words this page holds. */
  const later = new Set<string>();
  /** The wiki's copy of each title as this page last showed it, and the heads it stood at: a new value at each arrival. */
  const shown = new Map<string, { readonly fields: Record<string, string>; readonly heads: readonly string[] }>();
  /** `opening` until a whole snapshot arrives; `shut` once an open got refused, until a hand or another vessel asks again. */
  let road: "opening" | "open" | "shut" = "opening";
  /** Titles this page asked the island to hand back whole (an arrival that stood aside), by ask; and those no open road has carried yet. */
  const loading = new Map<string, string>();
  const unasked: string[] = [];
  /** THE ONE CALL ON THE PORT (comms-ux 12): each `call` ask in flight, answered by its askId; the island's record-port handler runs it. */
  const calling = new Map<string, (answer: GlassCallAnswer) => void>();
  let chunks: PortWireRecord[] = [];
  const peerListeners = new Set<(change: Change) => void>();
  const presenceListeners = new Set<(presence: Extract<PortIslandToVesselMsg, { type: "port:presence" }>) => void>();
  const refusedListeners = new Set<(result: RefusedWrite) => void>();
  const say = (word: RefusedWrite): void => { for (const listener of refusedListeners) listener(word); };
  let askNumber = 0;
  let closed = false;
  // A title another port owns reads as local here: this adaptor neither lands it nor sweeps it.
  // ANOTHER WIKI'S PAGE in the face's own store belongs to that wiki's port, so the face's port passes it by; a view holds none.
  const local = (title: string) => (glassLocalTitle(title, opts.localFilter) && !glassFedTitle(title)) || !owns(title) || wiki.restsForAnotherWiki?.(title) === true;
  const mute = (title: string) => local(title) || glassFedTitle(title);
  const real = (title: string): boolean => standsReal(wiki, title);
  const mark = (title: string): void => { seen.set(title, wiki.getChangeCount(title)); };
  const typed = (title: string): boolean => wiki.getChangeCount(title) > (seen.get(title) ?? Infinity);
  /** Words of this page's own stand here that the island has not taken, so nothing it says shows over them. */
  const holds = (title: string): boolean => !glassFedTitle(title) && (typed(title) || opts.held?.(title) === true);

  const savingWiki = opts.saving?.wiki ?? wiki;
  const savingName = (title: string): string => opts.saving?.named(title) ?? title;
  /** List a title the house holds that weighs more than one message between two vessels carries, or unlist it. */
  const tell = (title: string): void => {
    const here = !closed && landed.has(title) && wiki.getTiddler(title)?.fields["draft.of"] === undefined && staysHere(ownFields(wiki, title) ?? {});
    if (here === told.has(title)) return;
    const name = savingName(title);
    if (!here) { told.delete(title); savingWiki.deleteTiddler(SAVING_PREFIX + name); return; }
    told.add(title);
    savingWiki.addTiddler(new Tiddler({ title: SAVING_PREFIX + name, "saving-title": name, state: "here" }));
  };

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
  /** The island's copy of a title, shown whole, and the line's word on one too heavy to leave this vessel. */
  const show = (record: PortWireRecord, peer = false): void => {
    later.delete(record.title);
    land(record, peer);
    keepShown(record);
    if (told.has(record.title) || (!record.deleted && !local(record.title) && staysHere(record.fields))) tell(record.title);
  };
  /** Note the copy the page shows, in the strings its store reads it by. */
  const keepShown = ({ title, bag, deleted, at }: PortWireRecord): void => {
    if (local(title)) return;
    const own = deleted ? null : ownFields(wiki, title);
    if (own === null) { shown.delete(title); return; }
    // A layer that names no heads hands a word no layer holds, so a save lands there with no base.
    shown.set(title, { fields: own, heads: at?.heads ?? snapshotAt?.find((one) => one.bag === bag)?.heads ?? ["unheard"] });
  };
  /** Iris-Sprite's domain: an arrival across, shown at once, or set by until the words this page holds rest. */
  const arrive = (record: PortWireRecord, peer = false): void => {
    if (holds(record.title)) later.add(record.title); else show(record, peer);
  };
  /**
   * Iris-Sprite's domain: once the words that stood in an arrival's way rest, ask the island for the title as it stands then. The
   * arrival set by may stand older than the save that just landed, so it never shows: the page keeps the person's words until the
   * island's own answer replaces them.
   */
  const settle = (): void => {
    if (closed) return;
    for (const title of [...later].filter((one) => !holds(one))) { later.delete(title); ask(title); }
  };
  /** Whether the page's tiddler reads as these strings say, by TiddlyWiki's own `isEqual`: a land of it moves nothing, so it paints nothing. */
  const reads = (title: string, fields: Readonly<Record<string, string>>): boolean =>
    real(title) && (new Tiddler({ ...fields, title }) as { isEqual?(other: unknown, excluded: string[]): boolean }).isEqual?.(wiki.getTiddler(title), ["title"]) === true;
  /** Nothing moves where the page reads so already. */
  const land = ({ title, fields: { title: _name, ...fields }, bag, deleted, canon: word }: PortWireRecord, peer: boolean): void => {
    if (local(title)) return;
    if (deleted) landed.delete(title); else landed.set(title, bag);
    const marked = canon.get(title);
    // A leave keeps its word: a section deleted over canon still makes its page an edited one.
    if (word === undefined) canon.delete(title); else canon.set(title, word);
    if (deleted ? !real(title) : reads(title, fields)) {
      // The mark moved and the words stand as they stood: a shadow change paints the title again, and no port carries it.
      // The telling raises the title's change count, so the port marks it seen: no hand typed here.
      if (!deleted && marked !== word && wiki.enqueueTiddlerEvent) { wiki.enqueueTiddlerEvent(title, false, true); mark(title); }
      // A section that left and whose word moved changes what its page offers: the page paints again, by the same shadow change.
      const page = title.includes("#/") ? title.slice(0, title.indexOf("#/")) : "";
      if (deleted && marked !== word && page !== "" && real(page) && wiki.enqueueTiddlerEvent) { wiki.enqueueTiddlerEvent(page, false, true); mark(page); }
      return;
    }
    crested(() => hand!({ title, record: deleted ? null : { tiddler: { ...fields, title } }, origin }));
    mark(title);
    if (peer) for (const listener of peerListeners) listener({ title, fields, ...(deleted ? { deleted } : {}) });
  };

  const onChange = (changes: Record<string, unknown>): void => {
    if (closed) return;
    // A CHANGE OF SHADOWS ALONE READS AS NO HAND'S EDIT. TiddlyWiki marks each change `shadow` or `normal`; a plugin that lands, changes or
    // leaves after boot raises one `shadow` change per title it packs, and none of those titles holds a record of this wiki.
    const moved = Object.keys(changes).filter((title) => {
      const kind = changes[title] as { shadow?: boolean; normal?: boolean } | null | undefined;
      return !(kind && typeof kind === "object" && kind.shadow && !kind.normal) && !mute(title) && wiki.getChangeCount(title) > (seen.get(title) ?? 0);
    });
    moved.forEach(mark);
    // The words leave by another road (`far-writes.ts`); a hand's edit asks a shut wiki to open.
    if (moved.length && road === "shut") open();
    settle();
  };
  wiki.addEventListener("change", onChange);
  // A SHADOW'S CHANGE COUNTS AS NO HAND'S EDIT. TiddlyWiki raises a title's one count for it, and marks a turn's changes together: a
  // copy that left in the same turn its shadow moved (a bundle laid anew) would else read as typed here and keep the arrival behind it aside.
  const unshade = tapStore(wiki, (title, isShadow) => { if (isShadow && seen.has(title) && wiki.getChangeCount(title) === seen.get(title)! + 1) mark(title); });

  /**
   * THE PORT OPENS ONCE each time its island or its vessel leaves: the open wakes the wiki, and the snapshot it answers with stands in for everything
   * missed. What this page asked of the island that left gets no answer: a load asks again, and a call hears so, since it may have run.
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
  /** The wiki whole, as the island reads it: every title no words of this page's wait at takes it, and each other one waits for `settle`. */
  const whole = (records: readonly PortWireRecord[], at: readonly PortHeads[] | undefined): void => {
    const titles = new Set(records.map((record) => record.title));
    snapshotAt = at;
    for (const title of [...landed.keys()]) if (!titles.has(title)) arrive({ title, fields: {}, deleted: true });
    for (const record of records) arrive(record);
    road = "open";
    bodies.again();
    say({ title: opts.wikiUri, reason: "", kept: true });
    for (const title of unasked.splice(0)) ask(title);
  };
  // ONE PORT MESSAGE, ONE CREST: a snapshot's records or a changes batch land together through the engine's door, in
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
      if (msg.i === msg.n) whole(chunks.splice(0), msg.at);
    } else if (msg.type === "port:changes") {
      let came = false;
      for (const entry of msg.entries.map(inStore)) {
        arrive(entry, true);
        // The island says a picture's record again once its bytes came.
        came ||= bodies.waits(entry.title);
      }
      if (came) bodies.again();
    } else if (msg.type === "port:answer" && calling.has(msg.askId)) {
      const settle = calling.get(msg.askId)!;
      calling.delete(msg.askId);
      settle(msg.status === "answered"
        ? { status: "answered", answer: (msg.result ?? {}) as Record<string, unknown> }
        : { status: "refused", reason: msg.reason ?? "call-refused", ...(msg.detail === undefined ? {} : { detail: msg.detail }), ...(msg.cure === undefined ? {} : { cure: msg.cure }) });
    } else if (msg.type === "port:answer") {
      const title = loading.get(msg.askId);
      if (title === undefined) return;
      loading.delete(msg.askId);
      if (msg.status !== "answered" || !Array.isArray(msg.result)) return;
      if (holds(title)) { later.add(title); return; }
      // An answer that carries no record says no copy stands there.
      show((msg.result as PortWireRecord[]).map(inStore).find((one) => one.title === title) ?? { title, fields: {}, deleted: true }, true);
    } else if (msg.type === "port:presence" && msg.actorKey !== opts.actor) {
      for (const listener of presenceListeners) listener(msg);
    }
  };
  /** Ask the island for one title whole, as it stands there now. */
  const ask = (title: string): void => {
    if (road !== "open") { unasked.push(title); return; }
    const askId = `${portId}:load:${++askNumber}`;
    loading.set(askId, title);
    transport.send({ type: "port:ask", portId, askId, kind: "load", subject: toWire(title) });
  };

  /** Ask the island and wait for its one answer; an ask in flight as the port reopens or closes hears so. */
  const settled = (kind: "call" | "cas", words: Record<string, unknown>): Promise<GlassCallAnswer> => {
    if (closed) return Promise.resolve({ status: "refused", reason: "port-closed" });
    const askId = `${portId}:${kind}:${++askNumber}`;
    return new Promise(resolve => { calling.set(askId, resolve); transport.send({ type: "port:ask", portId, askId, kind, ...words }); });
  };
  /**
   * THE PAGE'S OWN ROAD TO A PICTURE'S BYTES. It asks by the page that names them, and the island answers in parts; the door hashes
   * the whole again before anything draws (`bodies-by-cid.ts`). The address rests under `$:/temp/`, page-local.
   */
  const bytesOf: BodyRoad["bytesOf"] = async (cid, title) => {
    // A page that draws before its road opens waits; the open road asks once more (`whole`).
    if (road !== "open") return null;
    const parts: string[] = [];
    for (let after: string | undefined; ;) {
      const reply = await settled("cas", { subject: cid, titles: [toWire(title)], ...(after === undefined ? {} : { after }) });
      if (reply.status === "refused") return BODY_REFUSALS[reply.reason] ?? null;
      if (typeof reply.answer["bytesBase64"] !== "string") return null;
      parts.push(atob(reply.answer["bytesBase64"]));
      if (typeof reply.answer["next"] !== "string") return Uint8Array.from(parts.join(""), (letter) => letter.charCodeAt(0));
      after = reply.answer["next"];
    }
  };
  const bodies = standBodies(wiki as unknown as BodyWiki, { bytesOf, land: (tiddler) => { if (!closed) wiki.addTiddler(new opts.Tiddler(tiddler)); }, lanes: PICTURE_LANES });
  const draftsRest = draftsTakeWords(wiki as never, opts.Tiddler as never);

  // WHAT THIS WIKI DID BEFORE THE PORT TOOK IT stands as seen, save an edit TiddlyWiki has yet to tell of: that one goes with the rest.
  for (const [title, count] of Object.entries(wiki.changeCount ?? {})) if (!Object.hasOwn(wiki.changedTiddlers ?? {}, title)) seen.set(title, count);
  const unsubscribe = transport.onMessage(onMessage);
  transport.send(glassPortOpen(opts));
  transport.send({ type: "port:presence", portId, actorKey: opts.actor, beat: 0 });
  /** One call through the island's door: `subject` names the verb word, an address or a whole call sigil; `params` its named values. */
  const call = (subject: string, params: Readonly<Record<string, unknown>> = {}): Promise<GlassCallAnswer> => {
    const args: Record<string, string> = {};
    for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null) args[key] = typeof value === "string" ? value : JSON.stringify(value);
    return settled("call", { subject, args });
  };
  return {
    call,
    /** The copy of `title` this page last showed, and its heads; the same value until the next arrival, null where none stands. */
    arrived: (title: string) => shown.get(title) ?? null,
    settle,
    /**
     * The bag the island's copy of `title` rests in, by its `lar:` address (`lar.bag[]`). A title this page made and the island has yet to
     * say says nothing, and so does a layer named by anything short of an address.
     */
    bagOf(title: string): string | undefined {
      const bag = landed.get(title);
      return bag !== undefined && bag.startsWith("lar:") ? bag : undefined;
    },
    /**
     * What the herm says `title` holds of canon, or nothing for a page canon never held and for every other wiki. A page with one
     * edited section reads `edited`, as the read doors say of a meme; `alone` answers for the title's own copy and no section.
     */
    canonOf(title: string, alone = false): "held" | "edited" | undefined {
      const own = canon.get(title);
      // The island marks a meme's root for the whole meme; a root whose own copy rests in a canon bag still says canon's words.
      if (alone) return own === "edited" && HERM_CANON_BAGS.includes(landed.get(title) ?? "") ? "held" : own;
      if (own !== "held") return own;
      for (const [other, word] of canon) if (word === "edited" && other.startsWith(`${title}#/`)) return "edited";
      return own;
    },
    /** The sections of `title` canon holds and this wiki hid: each left with its word, and no copy of it stands here. */
    canonHidden(title: string): string[] {
      return [...canon].filter(([other, word]) => word === "edited" && other.startsWith(`${title}#/`) && !real(other)).map(([other]) => other).sort();
    },
    onPeerEdit(listener: (change: Change) => void) { peerListeners.add(listener); return () => peerListeners.delete(listener); },
    onPresence(listener: (presence: Extract<PortIslandToVesselMsg, { type: "port:presence" }>) => void) {
      presenceListeners.add(listener); return () => presenceListeners.delete(listener);
    },
    onRefused(listener: (result: RefusedWrite) => void) {
      refusedListeners.add(listener); return () => refusedListeners.delete(listener);
    },
    postPresence(beat: number, state?: unknown) { transport.send({ type: "port:presence", portId, actorKey: opts.actor, beat, state }); },
    close() { if (closed) return; closed = true; draftsRest(); bodies.stop(); leaveTheWalk(wiki, onChange); [...told].forEach(tell); unsubscribe(); if (unshade) unshade(); later.clear(); shown.clear();
      for (const settle of calling.values()) settle({ status: "refused", reason: "port-closed" });
      calling.clear();
      transport.send({ type: "port:close", portId }); },
  };
}
