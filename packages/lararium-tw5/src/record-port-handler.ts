/** The record port binds one island's store, asks, and clockless presence. It keeps no log: a page a thread away hears each change as it lands. */
import { wikiHoldsHand, wikiLandsWhole } from "./island-recipe.js";
import {
  readPortVesselMsg, mkPortAnswer, mkPortChanges, mkPortPresence, mkPortReset,
  mkPortBoot, mkPortSnapshot, mkPortWritten, isPortFields, PORT_BOOT_CHUNK_BYTES, PORT_ARRIVING_PREFIX,
  type PortHeads, type PortMsg_Open, type PortMsg_Ask, type PortMsg_Write, type PortResetReason, type PortWireRecord,
} from "@lararium/mesh/record-port";
import { isVerbRefusal } from "@lararium/mesh/verb-refusal";
import { requireKahuReach, type KahuReachSource } from "@lararium/mesh/kahu-canon-reach";
import { type CapTier } from "@lararium/mesh/cap-tier";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { fieldStringsOf } from "@lararium/mesh/carrier-form";
import { oneMerge } from "@lararium/mesh/one-merge";
import { parseTitleList, stringifyList } from "@lararium/mesh/field-form";
import { type Verb } from "@lararium/mesh/verb-tiddler";
import type { ChangeOrigin } from "@lararium/mesh/tiddler-store";
import type { IslandCap } from "./island-caps.js";
import type { IslandContext } from "./island-context.js";
import { draftBaseFields, followedBase, readDraftBase, withoutDraftBase, type DraftBase } from "./draft-book.js";
import { closedLayer, closedOver, draftFields, savesPrivate, sayWaiting, waitingDraft, type Waiting } from "./closed-layer.js";
import { CoalesceSeat } from "@lararium/mesh/nalu";
import { base64Of, bodyCid, readsAsWords } from "./bodies-by-cid.js";
import { pointerOrWords } from "./pointer-or-words.js";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { islandSays, localFilter, projectRecord, load, portBatches, PORT_MESSAGE_BYTES, type PortShape } from "./record-port-projection.js";
import { PresenceTracker } from "./record-port-presence.js";
import { gateInvoke, type AuthorityResult, type InvokeRequest } from "./record-port-invoke-gate.js";
import { RecordingDocument, RecordingNode, cameraContainer, cameraDocument, fireRecorded } from "./recording-document.js";
import { toBlocks, toLabelHtml, toText, type Block } from "./recording-serialisers.js";
import { mountCamera } from "./tw5-camera.js";
import { registerActionReactors, makeTw5Deserializer } from "./action-handler.js";
import { VerbTable, makeCallReactor, callHostNow, type VerbContext } from "./verb-dispatcher.js";
import { callReaderOf, evaluatorOf, type EvaluatorWiki, type MacroCallParse } from "./modules/call.js";
import { checkFilter, pageFilterAnswer, type FilterEntry } from "./filter-page.js";
import { filtersText, houseFilterWikiOf } from "./house-filters.js";
import { canonOfLayers, canonStanding, HERM_CANON, type CanonWord } from "./canon-standing.js";
import { isHermWiki } from "@lararium/mesh/wiki-recipe";
import { rootAddressOf } from "@lararium/mesh/family";

export interface RecordPortOptions {
  authority?: (req: InvokeRequest) => AuthorityResult;
  faceOf?: (portId: string) => object | undefined;
  /** The composer lends bag grants tied to the verified face. */
  verbCap?: (face: object, portId: string) => VerbContext["cap"];
  /** The composer binds an actor to the transport; client actor labels carry presence only. */
  actorOf?: (portId: string) => string | undefined;
  /** The port builds its own ACTION table; a caller can substitute a table for a focused witness. */
  verbs?: (ctx: IslandContext) => VerbTable;
  kahuReach?: (portId: string) => KahuReachSource | undefined;
  casTierOf?: (cid: string, portId: string) => CapTier | undefined;
  /** The composer lends a server-held write grant for this port and actor. */
  mayEdit?: (portId: string, actor: string) => boolean;
  lapseRounds?: number;
  /** Live ports one island serves; an open past it hears `too-many-ports` and holds nothing (default 64). */
  maxPorts?: number;
  /** Asks one port may hold started and unanswered; the next refuses `ask-queue-full` (default 32). */
  maxAsks?: number;
  /** The composer lends the bags a port may name in a write: a writer's seat on that bag for the bound actor. Absent, every explicit bag refuses `bag-not-granted`. */
  bagGrant?: (portId: string, actor: string, bag: string) => boolean;
  /**
   * The composer's word on the layer a page's write reaches, asked before anything lands: a throw refuses the write by name, and the
   * answer names whose write it is (`ChangeOrigin.face`) and the last look it meets as it enters. Absent, a write names no face.
   */
  mayLand?: (bag: string) => Pick<ChangeOrigin, "face" | "fence">;
  bootNonce?: string;
}

/** One title as this wiki reads it now: its fields and the layer it rests in, or gone. */
interface PortEntry { readonly title: string; readonly fields: Record<string, string>; readonly bag?: string; readonly deleted?: true; readonly canon?: CanonWord; readonly at?: PortHeads }

interface OpenPort {
  readonly open: PortMsg_Open;
  readonly boundActor: string;
  readonly presenceActor: string;
  readonly shape: PortShape;
  closed: boolean;
  /** What moved since the open began, each title's latest: it follows the snapshot. Undefined once the snapshot left. */
  opening: Map<string, PortEntry> | undefined;
  rendered: { cursor: string; stale: boolean; affordances: Map<string, { node: RecordingNode; kind: string }>; stop: () => void } | undefined;
  /** The face id the open proved; every later ask and write must still read the same id. */
  readonly faceId: string | undefined;
  /** Asks started and not yet answered; admission bounds the count. */
  asksInFlight: number;
  /** Per bag, the pages this port could not carry whole: they stay out, and the bag's arriving tiddler names them. */
  readonly lacking: Map<string, { readonly titles: Set<string>; version?: string }>;
  /**
   * WHERE THIS PAGE'S OWN LAST WRITE OF A TITLE LEFT IT, and the reading (`said`) that write named. A page types on before it hears an
   * answer, so its next write of the same reading builds on its own last one, never beside it.
   */
  readonly wrote: Map<string, { readonly said: string; readonly bag: string; readonly heads: readonly string[] }>;
  /** The pictures this page asked for whose bytes this vessel lacked, by title: the vessel's word that bytes came tells the page again. */
  readonly owed: Map<string, string>;
}
/** What one answer carries of a picture's bytes; a heavier picture crosses in several, and the page joins them. */
const PORT_CAS_PART_BYTES = 786_432;

export type RecordPortCap = IslandCap & { transportGone(portId: string): void };

function affordanceNodes(block: Block, root: RecordingNode): Map<string, { node: RecordingNode; kind: string }> {
  const nodes = new Map<number, RecordingNode>();
  const walk = (node: RecordingNode): void => { nodes.set(node.nodeId, node); for (const child of node.childNodes) walk(child); };
  walk(root);
  const offered = new Map<string, { node: RecordingNode; kind: string }>();
  const visit = (part: Block): void => {
    for (const item of part.affordances) {
      const node = nodes.get(item.nodeId);
      if (node && node.listeners.some(listener => listener.type === item.kind)) offered.set(item.id, { node, kind: item.kind });
    }
    for (const child of part.children) visit(child);
  };
  visit(block);
  return offered;
}

/** A record's fields as TW5's own strings (`getFieldStrings`, engine-free): an instant as `YYYYMMDDHHMMSSmmm`, never ISO. */
/** A record's fields as a page reads them: a draft's base stays the island's own knowledge (`draft-book.ts`). */
const fieldsOf = (record: LarTiddlerRecord): Record<string, string> => withoutDraftBase(fieldStringsOf(record.tiddler));

function visible(title: string, port: OpenPort): boolean {
  return (!localFilter(title) || islandSays(title)) && !(port.open.localFilter ?? []).some(prefix => title.startsWith(prefix));
}

/**
 * A record at a port's width, whole, or null where no message can carry it (more fields than the port reads). A PAGE HOLDS NO TIDDLER WITHOUT ITS WORDS (lar:///ha.ka.ba/course/canon-arrives-whole): such a record stays out.
 */
function carried({ title, fields, bag, deleted, canon, at }: PortEntry, shape: PortShape): PortWireRecord | null {
  const said = { ...(canon === undefined ? {} : { canon }), ...(at === undefined ? {} : { at }) };
  if (deleted) return { title, fields: {}, deleted, ...said };
  const cut = projectRecord({ title, fields }, shape).fields;
  if (!isPortFields(cut)) return null;
  return { title, fields: cut, ...(bag === undefined ? {} : { bag }), ...said };
}
/** The bag's own name for a record the port left out, where the record names no layer. */
const NO_BAG = "?";
/** The island engine's own arriving tiddler of a bag, as its writer left it, or undefined where none stands. */
type OwnArriving = (bag: string) => Record<string, string> | undefined;
/** The bags the island's engine names as arriving, and each one's own tiddler (`$tw.wiki`, device-local: no store holds it). */
function engineArriving(ctx: IslandContext): { readonly bags: () => string[]; readonly own: OwnArriving } {
  const wiki = ctx.tw5?.$tw?.wiki as { allTitles?(): string[]; getTiddler?(title: string): { getFieldStrings?(): Record<string, string> } | undefined } | undefined;
  return {
    bags: () => typeof wiki?.allTitles === "function" ? wiki.allTitles().filter(title => title.startsWith(PORT_ARRIVING_PREFIX)).map(title => title.slice(PORT_ARRIVING_PREFIX.length)) : [],
    own: (bag) => {
      const fields = typeof wiki?.getTiddler === "function" ? wiki.getTiddler(`${PORT_ARRIVING_PREFIX}${bag}`)?.getFieldStrings?.() : undefined;
      if (!fields) return undefined;
      const { title: _title, ...rest } = fields;
      return rest;
    },
  };
}
/**
 * ONE TIDDLER A BAG SAYS "NOT HERE YET". Two hands feed it: the island's engine, whose own arriving tiddler names the pages the
 * island still lacks (`own`: `list` alone decides here, and every other field crosses as written), and this port, whose roll names
 * the pages no message could carry. The page reads one `list`, both joined. `bag` names the bag, `offers` who holds it, `version`
 * the heads or CID it stood at. No engine tiddler and an empty roll retire it; an engine tiddler with an empty `list` still stands,
 * since the whole bag still travels.
 */
function arrivingRecord(bag: string, roll: { readonly titles: ReadonlySet<string>; readonly version?: string } | undefined, offers: string, own?: Record<string, string>): PortWireRecord {
  const title = `${PORT_ARRIVING_PREFIX}${bag}`;
  const titles = [...new Set([...(parseTitleList(own?.["list"]) ?? []), ...(roll?.titles ?? [])])].sort();
  if (!own && !titles.length) return { title, fields: {}, deleted: true };
  const words = `${titles.length === 1 ? "One page" : `${titles.length} pages`} of ${bag} have not arrived yet.`;
  const fields: Record<string, string> = { bag, offers, ...(roll?.version === undefined ? {} : { version: roll.version }), text: words, ...own, list: stringifyList(titles) };
  return { title, fields };
}
/**
 * The entries a port may carry, each whole, and the arriving tiddler of every bag whose roll of lacking pages moved (and of each
 * bag in `also`). A page that lacks takes a leave here, so no older copy of it stands on the page as though it held the island's words.
 */
function carry(port: OpenPort, entries: readonly (PortEntry & { readonly version?: string })[], own: OwnArriving, also: readonly string[] = []): PortWireRecord[] {
  const out: PortWireRecord[] = [], moved = new Set<string>(also);
  for (const entry of entries) {
    const record = carried(entry, port.shape);
    for (const [bag, roll] of port.lacking) if (roll.titles.delete(entry.title)) moved.add(bag);
    if (record) { out.push(record); continue; }
    const bag = entry.bag ?? NO_BAG, roll = port.lacking.get(bag) ?? { titles: new Set<string>() };
    port.lacking.set(bag, roll);
    roll.titles.add(entry.title);
    if (entry.version !== undefined) roll.version = entry.version;
    moved.add(bag);
    out.push({ title: entry.title, fields: {}, deleted: true });
  }
  for (const bag of moved) {
    const roll = port.lacking.get(bag);
    out.push(arrivingRecord(bag, roll, port.open.wikiUri, own(bag)));
    if (roll && !roll.titles.size) port.lacking.delete(bag);
  }
  return out;
}

/** The word a fault speaks for itself, where it carries one. */
const reasonOf = (error: unknown): string => {
  const reason = (error as { reason?: unknown } | null)?.reason;
  return typeof reason === "string" && reason !== "" ? reason : "write-failed";
};

export function hasRecordPort(opts: RecordPortOptions = {}): RecordPortCap {
  const maxAsks = opts.maxAsks ?? 32;
  if (!Number.isSafeInteger(maxAsks) || maxAsks < 1) throw new RangeError("maxAsks");
  const maxPorts = opts.maxPorts ?? 64;
  if (!Number.isSafeInteger(maxPorts) || maxPorts < 1) throw new RangeError("maxPorts");
  const nonce = (opts.bootNonce ?? crypto.randomUUID()).replaceAll(".", "");
  /** Every change the store told of, counted: a render's cursor names the count it painted at. */
  let moved = 0;
  const renderCursor = (): string => `${nonce}.${moved}`;
  const presence = new PresenceTracker(opts.lapseRounds);
  const ports = new Map<string, OpenPort>();
  let islandFace: string | undefined;
  /** The face's scope key: the verifier's stable `id`. A lent lookup that throws or names no string id yields null. */
  const readFace = (portId: string): string | null | undefined => {
    if (!opts.faceOf) return undefined;
    try {
      const face = opts.faceOf(portId) as { id?: unknown } | undefined;
      return face !== undefined && face !== null && typeof face.id === "string" && face.id !== "" ? face.id : null;
    } catch { return null; }
  };

  const queued: PortEntry[] = [];
  let acts = 0;
  let writes: Promise<void> = Promise.resolve();
  let presenceSource: string | undefined;
  /** Where each act this port runs now left its layer, by the act's name: the store says so as it lands. */
  const landings = new Map<string, readonly string[] | undefined>();
  /** The layer a save of `title` lands in, from the one its copy rests in: that one, or for a copy beneath the working layer the one its first own copy takes. */
  const landingBag = ({ composite, saveBagOf, tw5 }: IslandContext, title: string, rests: string | undefined): string | null => {
    // A shared page this face cannot write says where its shared layer stands, so the draft its save waits in begins there.
    const closed = savesPrivate(composite) ? closedLayer(composite, tw5.$tw.wiki, title, rests) : null;
    if (closed !== null) return closed;
    const working = composite.defaultWritableBagId();
    return rests !== undefined && (working === null || composite.layerIndexOf(rests) >= composite.layerIndexOf(working)) ? rests : saveBagOf?.(title) ?? working;
  };
  const headsOf = (ctx: IslandContext, bag: string | null): PortHeads | undefined => {
    const heads = bag === null ? null : ctx.composite.storeForBag(bag)?.headsNow?.();
    return heads?.length ? { bag: bag!, heads: [...heads] } : undefined;
  };
  const heldBy = (ctx: IslandContext, bag: string, heads: readonly string[] | undefined) => heads && ctx.composite.storeForBag(bag)?.holdsHeads?.(heads) === true ? heads : undefined;
  /** Where the copy a page showed of `title` stood in `bag`: the page's own last write of the reading it names (`said`), else that reading. */
  const readingOf = (ctx: IslandContext, port: OpenPort, title: string, bag: string, said: readonly PortHeads[] | undefined): readonly string[] | undefined => {
    const own = port.wrote.get(title);
    return heldBy(ctx, bag, own?.bag === bag && own.said === JSON.stringify(said) ? own.heads : said?.find((one) => one.bag === bag)?.heads);
  };
  /**
   * WHERE A DRAFT BEGAN rests in the draft's own record, so it outlives a reload and follows the draft to every device. A record that
   * stands says it; a first save takes what its page showed (`said`), or where the layer stands now for a page that names nothing.
   */
  const draftBegan = async (ctx: IslandContext, port: OpenPort, title: string, of: string, said?: readonly PortHeads[]): Promise<DraftBase | undefined> => {
    const held = await ctx.composite.get(title);
    const kept = held && !held.meta?.deleted ? readDraftBase(held.tiddler as Record<string, unknown>) : undefined, earlier = String(held?.tiddler["draft.of"] ?? "");
    if (kept && earlier !== "") return followedBase(kept, earlier, of);
    const page = await ctx.composite.resolveLayered(of), bag = landingBag(ctx, of, page?.bagId), shown = bag === null ? undefined : readingOf(ctx, port, of, bag, said);
    const from = shown ? { bag: bag!, heads: shown } : headsOf(ctx, bag);
    return from && { baseBag: from.bag, baseHeads: from.heads, absent: page === null || page.record.meta?.deleted === true };
  };
  /**
   * WHERE A PAGE'S WRITE BEGAN, so Automerge merges it with whatever landed since: the draft this write closes (`drafted`), then the page's
   * own last write of the reading it names, then that reading. None reads as no base, as does a history that layer lacks. A page set
   * aside takes none: this hand wrote it anew, which lifts the kāpae (lar:///ha.ka.ba/memory/rulings/a-write-never-refuses-a-moved-page).
   */
  const baseOf = (ctx: IslandContext, port: OpenPort, { title, tombstone, at }: PortMsg_Write["records"][number], bag: string, drafted: ReadonlyMap<string, DraftBase>): readonly string[] | undefined => {
    if (ctx.composite.standsNow(title)?.record.meta?.deleted === true) return undefined;
    const draft = tombstone ? undefined : drafted.get(title);
    return draft?.baseBag === bag ? heldBy(ctx, bag, draft.baseHeads) : readingOf(ctx, port, title, bag, at);
  };
  /** A page with the words its hash names standing on it; null where this vessel lacks the bytes, or they read as no words. */
  const inWords = async (ctx: IslandContext, page: Readonly<Record<string, unknown>>): Promise<Record<string, unknown> | null> => {
    const cid = bodyCid(page);
    if (cid === null) return page;
    const bytes = readsAsWords(String(page["type"] ?? "")) ? await ctx.resolveByCid?.(cid).catch(() => null) : null;
    return bytes ? pointerOrWords({ ...page as Record<string, string>, text: new TextDecoder().decode(bytes) }) : null;
  };
  const verbs = new Map<string, VerbTable>();
  const verbTable = (ctx: IslandContext, portId: string): VerbTable => {
    const prior = verbs.get(portId);
    if (prior) return prior;
    if (opts.verbs) {
      const table = opts.verbs(ctx);
      verbs.set(portId, table);
      return table;
    }
    const table = new VerbTable();
    registerActionReactors(table, { composite: ctx.composite, diskMirrors: ctx.diskMirrors ?? [], tw5: makeTw5Deserializer(ctx.tw5),
      ...(ctx.floorCanon ? { floorCanon: ctx.floorCanon } : {}),
      ...(ctx.resolveByCid ? { resolveByCid: ctx.resolveByCid } : {}),
      ...(opts.kahuReach ? { kahuReach: () => opts.kahuReach?.(portId)?.() ?? null } : {}) });
    verbs.set(portId, table);
    return table;
  };

  const drop = (portId: string): void => {
    const port = ports.get(portId);
    if (!port) return;
    port.closed = true;
    port.rendered?.stop();
    presence.close(portId);
    ports.delete(portId);
    verbs.delete(portId);
  };
  /** A port serves only while the face its open proved still stands; a changed face retires the port. */
  const faceChanged = (port: OpenPort): boolean =>
    port.faceId !== undefined && opts.faceOf !== undefined && readFace(port.open.portId) !== port.faceId;
  const reset = (ctx: IslandContext, portId: string, reason: PortResetReason): void => { ctx.post(mkPortReset({ portId, reason })); };
  /** THE FACE LEFT, AND THE PORT WITH IT: its holder hears so and opens again, and that open proves the face that stands now, or refuses. */
  const faceHolds = (ctx: IslandContext, port: OpenPort): boolean => {
    if (port.closed) return false;
    if (!faceChanged(port)) return true;
    drop(port.open.portId);
    reset(ctx, port.open.portId, "island-restarted");
    return false;
  };
  const postEntries = (ctx: IslandContext, port: OpenPort, entries: readonly PortEntry[]): void => {
    if (!faceHolds(ctx, port)) return;
    if (port.opening) { for (const entry of entries) port.opening.set(entry.title, entry); return; }
    for (const batch of portBatches(carry(port, entries.filter(entry => visible(entry.title, port)), engineArriving(ctx).own), PORT_MESSAGE_BYTES))
      ctx.post(mkPortChanges({ portId: port.open.portId, entries: batch }));
  };
  /**
   * THE HERM SAYS WHAT EACH ANSWER HOLDS OF CANON (`canonStanding`), beside the record and never in its fields. Any other wiki's entry
   * leaves as it came.
   */
  const marked = async <E extends PortEntry>(ctx: IslandContext, entry: E): Promise<E> => {
    const slug = ctx.recipe?.wikiSlug ?? "";
    // A meme's parent answers for the whole meme; a section answers for itself. A page deleted over canon reads edited, so a leave carries its word too.
    return isHermWiki(slug) ? { ...entry, ...(await canonStanding(ctx.composite, slug, entry.title, rootAddressOf(entry.title) === entry.title)) } : entry;
  };
  /** The snapshot's marks: each entry's own word, a meme's parent answering for the whole meme. */
  const marksOf = (ctx: IslandContext, entries: readonly { readonly title: string }[]): Map<string, CanonWord> => {
    const marks = new Map<string, CanonWord>(), canonOf = canonOfLayers(ctx.composite, ctx.recipe?.wikiSlug ?? "");
    for (const { title } of entries) { const word = canonOf(title, rootAddressOf(title) !== title); if (word) marks.set(title, word); }
    return marks;
  };
  /**
   * Each title canon holds that this wiki reads absent: a hand hid it here. The snapshot carries each as a leave marked `edited`, so
   * the page can offer canon's words again.
   */
  const hiddenOf = async (ctx: IslandContext, entries: readonly { readonly title: string }[]): Promise<string[]> => {
    if (!isHermWiki(ctx.recipe?.wikiSlug ?? "")) return [];
    const stands = new Set(entries.map(entry => entry.title)), hidden = new Set<string>();
    for (const bag of HERM_CANON) for (const title of await ctx.composite.storeForBag(bag)?.listVisible() ?? []) if (!stands.has(title)) hidden.add(title);
    return [...hidden];
  };
  /**
   * Any wiki but the herm sends its changes in the turn the store fired them. The herm reads each mark first, and each of its flushes
   * follows the one before it, so its changes leave in the order the store fired them.
   */
  let flushed: Promise<void> = Promise.resolve();
  const flush = (ctx: IslandContext): Promise<void> => {
    const entries = queued.splice(0);
    if (!entries.length) return flushed;
    if (!isHermWiki(ctx.recipe?.wikiSlug ?? "")) { for (const port of [...ports.values()]) postEntries(ctx, port, entries); return flushed; }
    flushed = flushed.then(async () => {
      const read = await Promise.all(entries.map(entry => marked(ctx, entry)));
      // A section that moved may move its page's word too: the page's own entry follows, marked afresh, where this flush lacks it.
      const told = new Set(entries.map(entry => entry.title));
      for (const root of new Set(entries.map(entry => rootAddressOf(entry.title)))) if (!told.has(root)) { told.add(root); read.push(await standing(ctx, root)); }
      for (const port of [...ports.values()]) postEntries(ctx, port, read);
    }).catch(error => { console.error("[record-port] a change never left", error); });
    return flushed;
  };
  const entryOf = (title: string, record: LarTiddlerRecord | null | undefined, bag: string | undefined): PortEntry =>
    !record || record.meta?.deleted ? { title, fields: {}, deleted: true } : { title, fields: fieldsOf(record), ...(bag === undefined ? {} : { bag }) };
  /** What the wiki holds at a title now. */
  const standing = async (ctx: IslandContext, title: string): Promise<PortEntry> => {
    const now = ctx.composite.standsNow(title), top = now === undefined ? await ctx.composite.resolveLayered(title) : now;
    return marked(ctx, readAt(ctx, entryOf(title, top?.record, top?.bagId), top?.bagId));
  };
  /** The entry, and where the layer a save of it lands in stands in this same turn. */
  const readAt = (ctx: IslandContext, entry: PortEntry, rests: string | undefined): PortEntry => {
    const at = headsOf(ctx, landingBag(ctx, entry.title, rests));
    return at ? { ...entry, at } : entry;
  };
  /**
   * Hand the port this island's boot set: the engine blob, then each plugin blob, verbatim from the island's own CAS, each re-hashed
   * against its CID before a byte leaves. A member the CAS cannot answer true ends the handoff with nothing more sent, and the
   * projection names the member it never received. Returns false when the port closed or its face moved while the bytes resolved.
   */
  const postBoot = async (msg: PortMsg_Open, ctx: IslandContext, port: OpenPort): Promise<boolean> => {
    const set = ctx.bootSet;
    if (!set || !ctx.resolveByCid) return true;
    const cids = [set.engineCid, ...set.pluginCids];
    for (let member = 1; member <= cids.length; member++) {
      const cid = cids[member - 1]!.toLowerCase();
      const bytes = await ctx.resolveByCid(cid);
      if (!faceHolds(ctx, port) || ports.get(msg.portId) !== port) return false;
      if (!bytes) return true;
      const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(bytes));
      if (!faceHolds(ctx, port) || ports.get(msg.portId) !== port) return false;
      if (Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("") !== cid) return true;
      const n = Math.max(1, Math.ceil(bytes.byteLength / PORT_BOOT_CHUNK_BYTES));
      for (let i = 1; i <= n; i++) {
        const part = bytes.subarray((i - 1) * PORT_BOOT_CHUNK_BYTES, i * PORT_BOOT_CHUNK_BYTES);
        let binary = "";
        for (let offset = 0; offset < part.length; offset += 32768) binary += String.fromCharCode(...part.subarray(offset, offset + 32768));
        ctx.post(mkPortBoot({ portId: msg.portId, cid, role: member === 1 ? "engine" : "plugin", member, members: cids.length, i, n, bytesBase64: btoa(binary) }));
      }
    }
    return true;
  };
  const open = async (msg: PortMsg_Open, ctx: IslandContext, port: OpenPort): Promise<void> => {
    try {
      // THE BOOT HANDOFF rides ahead of the snapshot: a projection that boots its own engine receives this island's boot set whole
      // before any record, so its engine unpacks the same plugins this one did (`port:boot`).
      if (msg.boot && !(await postBoot(msg, ctx, port))) return;
      // The layers' heads read ahead of the records: a change that lands between the two follows the snapshot with a reading of its own.
      const at = [...new Set([...ctx.handles?.keys() ?? [], ctx.composite.defaultWritableBagId()])].flatMap((bag) => bag !== null && ctx.composite.hasWritableBag(bag) ? headsOf(ctx, bag) ?? [] : []);
      const entries = await ctx.composite.entries();
      if (!faceHolds(ctx, port) || ports.get(msg.portId) !== port) return;
      port.lacking.clear();
      // EVERY RECORD CROSSES WHOLE: one heavier than the port's batch rides a chunk of its own, and one no message can carry stays out,
      // named in its bag's arriving tiddler, so one large picture never keeps a wiki shut and no tiddler stands without its words.
      // THE ISLAND'S OWN ARRIVING TIDDLERS CROSS WITH THE SNAPSHOT, read in this same turn, so the page boots already knowing which
      // pages the island lacks; a later move of one follows as a change (`onEa`).
      const arriving = engineArriving(ctx);
      const marks = marksOf(ctx, entries), hidden = await hiddenOf(ctx, entries);
      if (!faceHolds(ctx, port) || ports.get(msg.portId) !== port) return;
      const records = carry(port, entries.filter(entry => visible(entry.title, port)).map(entry => {
        const canon = marks.get(entry.title);
        return { title: entry.title, fields: fieldsOf(entry.record), bag: entry.bagId, ...(canon === undefined ? {} : { canon }), ...(entry.heads?.length ? { version: `heads:${entry.heads.join(",")}` } : {}) };
      }), arriving.own, arriving.bags()).filter(record => !record.deleted);
      for (const title of hidden) if (visible(title, port)) records.push({ title, fields: {}, deleted: true, canon: "edited" });
      const batches = portBatches(records, msg.maxBatchBytes);
      if (!batches.length) batches.push([]);
      batches.forEach((batch, i) => ctx.post(mkPortSnapshot({ portId: msg.portId, i: i + 1, n: batches.length, records: batch, ...(at.length ? { at } : {}) })));
      // WHAT MOVED WHILE THE ISLAND READ follows the snapshot as changes, each title as it stood last.
      const since = [...port.opening!.values()];
      port.opening = undefined;
      postEntries(ctx, port, since);
    } catch (error) {
      if (port.closed || ports.get(msg.portId) !== port) return;
      console.error("[record-port] a page's open failed", error);
      drop(msg.portId);
      reset(ctx, msg.portId, "open-failed");
      return;
    }
    if (faceHolds(ctx, port) && msg.presence) for (const value of presence.snapshotFor(msg.portId))
      ctx.post(mkPortPresence({ portId: msg.portId, ...value }));
  };
  /**
   * Whether a reveal finds a copy to retract. TiddlyWiki's own delete takes a real tiddler alone: over a shadow it changes nothing and
   * tells of nothing. So here: where the layer this leave addresses holds no copy, or this wiki writes no such layer, or a kāpae another
   * hand raised already hides the title, the leave answers applied and moves nothing. It lowers no kāpae; that stands as its own act
   * (`kapae`#/law). `from` addresses a layer, so a delete that goes twice takes one copy.
   *
   * AN UNREAD LAYER BENEATH HOLDS UP NO REVEAL (`unknownBeneath`). That guard serves a delete that named no mode, where the house must
   * choose between hiding and revealing; a record here always names one, and `reveal` means whatever stands beneath surfaces, a copy
   * the island reads later too.
   */
  const retractable = async ({ title }: PortMsg_Write["records"][number], bag: string | null, ctx: IslandContext): Promise<boolean> => {
    if ((await ctx.composite.resolveLayered(title))?.record.meta?.deleted) return false;
    const working = ctx.composite.defaultWritableBagId();
    const writes = bag !== null && ctx.composite.hasWritableBag(bag)
      && (ctx.deleteBagOf?.(title) === bag || (working !== null && ctx.composite.layerIndexOf(bag) >= ctx.composite.layerIndexOf(working)));
    if (writes && (await ctx.composite.resolveAll(title)).some((copy) => copy.bagId === bag)) return true;
    // A save the wiki took and its store has yet to land counts as a copy.
    return ctx.tw5.$tw !== undefined && wikiHoldsHand(ctx.tw5, title);
  };
  /**
   * A SAVE THAT MEANS A SHARED PAGE THIS FACE CANNOT WRITE crosses as a draft of it (`closed-layer`). The draft the same write closes stays
   * open and takes the words; a save with none takes a new one, or the one that holds these words already.
   */
  const waitAsDrafts = async (ctx: IslandContext, records: PortMsg_Write["records"]): Promise<{ readonly records: PortMsg_Write["records"]; readonly waits: readonly { page: string; draft: Pick<Waiting, "title" | "fields">; waitsFor: string }[] }> => {
    const waits: { page: string; draft: Pick<Waiting, "title" | "fields">; waitsFor: string }[] = [], next = [...records];
    if (savesPrivate(ctx.composite)) for (const record of records) {
      if (record.tombstone || record.bag || record.fields["draft.of"] !== undefined || localFilter(record.title)) continue;
      const page = record.title, closed = await closedOver(ctx.composite, ctx.tw5.$tw.wiki, page);
      if (closed === null) continue;
      let own: PortMsg_Write["records"][number] | undefined;
      for (const left of next) if (left.tombstone && (await ctx.composite.get(left.title))?.tiddler["draft.of"] === page) { own = left; break; }
      const words = record.fields as Record<string, string>, draft = own ? { title: own.title, fields: draftFields(own.title, page, words), stood: false } : await waitingDraft(ctx.composite, ctx.tw5, page, words, closed.shows);
      if (own) next.splice(next.indexOf(own), 1);
      next.splice(next.indexOf(record), 1, ...(draft.stood ? [] : [{ title: draft.title, fields: draft.fields, ...(own?.at ? { at: own.at } : {}), ...(record.at ? { of: record.at } : {}) }]));
      waits.push({ page, draft, waitsFor: closed.waitsFor });
    }
    return { records: next, waits };
  };
  /**
   * ONE WRITE, WHAT ONE TICK OF A PAGE CHANGED: each title lands in its own layer or gets refused by name, and the answer brings every
   * title back whole as the wiki holds it then. Any refused save holds back the write's leaves, so a rename loses no words.
   */
  const write = async (msg: PortMsg_Write, ctx: IslandContext, port: OpenPort): Promise<void> => {
    if (!faceHolds(ctx, port)) return;
    const refused = new Map<string, string>();
    /** The records as they land, and the shared pages whose words wait in a draft. */
    let records = msg.records, waits: Awaited<ReturnType<typeof waitAsDrafts>>["waits"] = [];
    const refuse = (records: PortMsg_Write["records"], reason: string): void => { for (const { title } of records) if (!refused.has(title)) refused.set(title, reason); };
    const stands = (): PortMsg_Write["records"] => {
      if (records.some(({ title, tombstone }) => !tombstone && refused.has(title))) refuse(records.filter(({ tombstone }) => tombstone), "save-refused");
      return records.filter(({ title }) => !refused.has(title));
    };
    // THE WRITE'S ANSWER WAITS FOR ITS REST, as a save act's result does: the hold begins in the turn of the dispatch and the
    // vessel's own word releases it, so a page that holds its leave until `port:written` never leaves ahead of storage.
    const hold = ctx.receipt?.begin();
    const titles = [...new Set(msg.records.map(record => record.title))];
    let landing = false;
    try {
      ({ records, waits } = await waitAsDrafts(ctx, msg.records));
      let granted = false;
      try { granted = port.open.edits === true && opts.mayEdit?.(msg.portId, port.boundActor) === true; }
      catch { /* A failed lookup grants nothing. */ }
      if (!granted) refuse(records, "edits-not-granted");
      for (const record of stands()) {
        if (localFilter(record.title)) refuse([record], "local-title");
      }
      // An explicit bag edits past the wiki: the composer must lend the bag, and a house canon bag also meets
      // the Kahu predicate the verbs meet.
      for (const bag of new Set(stands().flatMap(record => record.bag ? [record.bag] : []))) {
        const named = records.filter(record => record.bag === bag);
        let lent = false;
        try { lent = opts.bagGrant?.(msg.portId, port.boundActor, bag) === true; } catch { /* A failed lookup grants nothing. */ }
        if (!lent) { refuse(named, "bag-not-granted"); continue; }
        try { await requireKahuReach(bag, opts.kahuReach?.(msg.portId), "port write"); }
        catch (err) { refuse(named, isVerbRefusal(err) ? err.reason : "kahu-reach"); continue; }
        if (!ctx.composite.hasBag(bag)) refuse(named, "bag-unavailable");
      }
      // A SAVE LANDS WHERE THE WIKI'S OWN CASCADE SENDS IT (`saveBagOf`), as a save on the island does: a draft rests in the draft
      // layer, never in the working layer its page will be saved to. A delete lands in the layer its record rests in (`deleteBagOf`).
      const working = ctx.composite.defaultWritableBagId();
      const layers = new Map<string | null, PortMsg_Write["records"]>(), origins = new Map<string | null, Pick<ChangeOrigin, "face" | "fence">>();
      for (const record of stands()) {
        try {
          const bag = record.bag ?? (record.mode === "reveal" ? record.from : undefined) ?? (!ctx.saveBagOf ? working : record.tombstone && ctx.deleteBagOf ? ctx.deleteBagOf(record.title)
            : ctx.saveBagOf(record.title, record.tombstone ? undefined : { ...record.fields, title: record.title }));
          if (record.mode === "reveal" && !(await retractable(record, bag, ctx))) continue;
          if (bag === null && ctx.saveBagOf) { refuse([record], "unrouted-save"); continue; }
          if (opts.mayLand && bag !== null && !origins.has(bag)) origins.set(bag, opts.mayLand(bag));
          layers.set(bag, [...layers.get(bag) ?? [], record]);
        } catch (error) { refuse([record], reasonOf(error)); }
      }
      const parts = (records: PortMsg_Write["records"]) => ({ puts: records.filter(record => !record.tombstone).map(record => ({ ...record.fields, title: record.title } as Record<string, string> & { title: string })),
        leaves: records.filter(record => record.tombstone).map(record => record.title), retracts: records.filter(record => record.mode === "reveal").map(record => record.title) });
      const option = (bag: string | null) => bag === null || bag === working ? undefined : { bag };
      for (const [bag, records] of layers) {
        const { puts, leaves } = parts(records);
        try { await ctx.composite.precheckFamily(puts.map(tiddler => ({ tiddler })), leaves, option(bag)); } catch (error) { refuse(records, reasonOf(error)); }
      }
      // The drafts this write closes, by the page each saves: each says where it began before it leaves.
      const drafted = new Map<string, DraftBase>();
      for (const { title } of stands().filter(record => record.tombstone)) {
        const record = await ctx.composite.get(title), of = record?.tiddler["draft.of"], base = record && !record.meta?.deleted ? readDraftBase(record.tiddler as Record<string, unknown>) : undefined;
        if (typeof of === "string" && base) drafted.set(of, base);
      }
      // A DRAFT THAT FOLLOWED ITS PAGE MEETS WHAT THE PAGE SAYS NOW (lar:///ha.ka.ba/kina/a-moved-draft-guesses-where-it-began). The two
      // names share no history, so the words it began from weave the save with the page here, and it builds on the page as it stands. Where
      // both claimed one place, the save keeps its old beginning and stands beside the page as any clash does.
      for (const [of, base] of drafted) {
        const save = stands().find(record => record.title === of && !record.tombstone), page = await ctx.composite.get(of);
        const read = base.baseBag ? ctx.composite.storeForBag(base.baseBag)?.getAt?.(base.title ?? of, base.baseHeads)?.tiddler as Record<string, unknown> | undefined : undefined;
        const now = headsOf(ctx, base.baseBag ?? null);
        if (!save || !read || !now || !page || page.meta?.deleted) continue;
        // A page that named its text by hash weaves by the words that hash names, on both sides; a save that keeps the hash touched none of them.
        const typed = save.fields["text"] !== undefined && bodyCid(read) !== null;
        if (!base.title && !typed) continue;
        const [began, theirs] = typed ? [await inWords(ctx, read), await inWords(ctx, page.tiddler)] : [read, page.tiddler];
        if (!began || !theirs) continue;
        const { merged, conflicts } = oneMerge(of, withoutDraftBase(began), theirs, save.fields), fields = fieldStringsOf(merged as never);
        if (conflicts.length > 0) {
          // A hash beside typed words would leave the page unheard, so the words it names stand first, and the two clash as any words do.
          if (typed && theirs !== page.tiddler) {
            await wikiLandsWhole(ctx.tw5, { ...origins.get(now.bag), act: `port:${++acts}:${crypto.randomUUID()}`, bag: now.bag, puts: [{ ...fieldStringsOf(theirs as never), title: of }], leaves: [], retracts: [], base: [...now.heads] });
          }
          continue;
        }
        for (const name of Object.keys(save.fields)) if (fields[name] === undefined) delete (save.fields as Record<string, string>)[name];
        Object.assign(save.fields, fields);
        drafted.set(of, { baseBag: now.bag, baseHeads: now.heads, absent: false });
      }
      for (const [bag, all] of layers) {
        if (!faceHolds(ctx, port)) return;
        const standingNow = new Set(stands().map(record => record.title)), records = all.filter(record => standingNow.has(record.title));
        if (!records.length) continue;
        const { puts, leaves, retracts } = parts(records);
        try {
          // A DRAFT REMEMBERS WHERE IT BEGAN, and its page's save merges from there: words another hand saved meanwhile stay.
          for (const put of puts) {
            const of = put["draft.of"], opened = of ? await draftBegan(ctx, port, put.title, of, records.find(({ title }) => title === put.title)?.of) : undefined;
            if (opened) Object.assign(put, draftBaseFields(opened));
          }
          landing = true;
          // THE WRITE ENTERS THE WIKI, AS A HAND'S EDIT DOES, and the shore lands it as one change of its layer under this act's name
          // (lar:///ha.ka.ba/course/every-edit-enters-at-the-shore). A refusal leaves the wiki as it stood.
          // Titles that began at one reading land in one change. A leave joins the saves only where one change holds them all, and follows them otherwise: a rename whose save fails keeps its words.
          const layer = bag ?? working!;
          const begun = new Map<string, { base: readonly string[] | undefined; records: PortMsg_Write["records"] }>();
          for (const record of [...records].sort((a, b) => Number(a.tombstone === true) - Number(b.tombstone === true))) {
            const base = baseOf(ctx, port, record, layer, drafted), at = base?.join() ?? "", key = !record.tombstone || (begun.size === 1 && begun.has(at)) ? at : `leave ${at}`;
            begun.set(key, { base, records: [...begun.get(key)?.records ?? [], record] });
          }
          for (const { base, records: some } of begun.values()) {
            const act = `port:${++acts}:${crypto.randomUUID()}`, has = new Set(some.map(({ title }) => title));
            landings.set(act, undefined);
            try {
              await wikiLandsWhole(ctx.tw5, { ...origins.get(bag), act, bag: layer, puts: puts.filter(({ title }) => has.has(title)), leaves: leaves.filter((title) => has.has(title)), retracts: retracts.filter((title) => has.has(title)), ...(base ? { base } : {}), ...(records.length === 1 ? { own: true as const } : {}) });
              const heads = landings.get(act) ?? base;
              for (const { title, at } of some) if (at && heads) port.wrote.set(title, { said: JSON.stringify(at), bag: layer, heads }); else port.wrote.delete(title);
            } finally { landings.delete(act); }
          }
        } catch (error) { refuse(records, reasonOf(error)); }
      }
      // The vessel kept none of it: every title answers refused by name.
      const rested = hold?.done(landing ? [...ctx.handles.keys()] : null, { titles });
      if (landing && rested && (await rested) === false) refuse(records, "receipt-refused");
    } catch (error) {
      console.error("[record-port] a page's write failed", error);
      refuse([...records, ...msg.records], reasonOf(error));
    } finally { void hold?.done(null, { titles }); }
    // A page whose draft no layer took answers refused itself, so its words stay on screen as typed.
    for (const { page, draft, waitsFor } of waits) {
      const reason = refused.get(draft.title);
      if (reason === undefined) await sayWaiting(ctx.composite, draft, waitsFor); else refused.set(page, reason);
    }
    await flush(ctx);
    const answer = [];
    for (const title of titles) {
      // A title the port cannot carry whole answers as gone from this page; its bag's arriving tiddler names it with the changes.
      const reason = refused.get(title), now = carried(await standing(ctx, title), { width: "full" }) ?? { title, fields: {}, deleted: true as const };
      answer.push(reason === undefined ? now : { ...now, refused: reason });
    }
    if (faceHolds(ctx, port)) for (const records of portBatches(answer, PORT_MESSAGE_BYTES)) ctx.post(mkPortWritten({ portId: msg.portId, records }));
  };
  /** The plugin whose pages an ask last read, by its own words: a shelf of pictures names one plugin over and over. */
  let packed: { readonly text: string; readonly pages: Readonly<Record<string, Record<string, unknown>>> } | undefined;
  const pageIn = (plugin: Record<string, unknown>, title: string): Record<string, unknown> | undefined => {
    const text = String(plugin["text"] ?? "");
    if (packed?.text !== text) {
      let pages: Record<string, Record<string, unknown>> = {};
      try { pages = (JSON.parse(text) as { tiddlers?: typeof pages }).tiddlers ?? {}; } catch { /* A plugin with no readable pages names no bytes. */ }
      packed = { text, pages };
    }
    return packed!.pages[title];
  };
  /**
   * THE PAGE ASKS BY PAGE: true where this port carried `title` and that page names `cid`. A page some plugin packs counts where the
   * port carried the plugin. The reading comes off the store this port reads through, so a fenced page reaches the shown bags alone.
   */
  const pageNames = async (ctx: IslandContext, port: OpenPort, title: string, cid: string): Promise<boolean> => {
    const carriedAt = async (at: string): Promise<Record<string, unknown> | undefined> => {
      if (!visible(at, port) || [...port.lacking.values()].some((roll) => roll.titles.has(at))) return undefined;
      const record = (await ctx.composite.resolveLayered(at))?.record;
      return record && !record.meta?.deleted ? fieldsOf(record) : undefined;
    };
    let fields = await carriedAt(title);
    if (!fields) {
      const plugin = (ctx.tw5?.$tw?.wiki as { getShadowSource?(title: string): string | null } | undefined)?.getShadowSource?.(title);
      const pack = plugin && visible(title, port) ? await carriedAt(plugin) : undefined;
      fields = pack && pageIn(pack, title);
    }
    return fields !== undefined && bodyCid(fields) === cid;
  };
  /** Bytes came: every page that waits on a picture this vessel holds now hears the picture's record again, and asks once more. */
  const arrivals = new CoalesceSeat<IslandContext>({
    run: async (ctx) => {
      for (const port of [...ports.values()]) for (const [title, cid] of [...port.owed]) {
        if (!(await ctx.resolveByCid?.(cid).catch(() => null)) || port.closed) continue;
        port.owed.delete(title);
        postEntries(ctx, port, [await standing(ctx, title)]);
      }
    },
    yieldPort: () => Promise.resolve(), report: (error) => console.error("[record-port] a picture's arrival never told", error),
  });
  const ask = async (msg: PortMsg_Ask, ctx: IslandContext, port: OpenPort): Promise<void> => {
    const answered = (result: unknown) => { if (faceHolds(ctx, port)) ctx.post(mkPortAnswer({ portId: msg.portId, askId: msg.askId, status: "answered", result })); };
    const refused = (reason: string) => { if (faceHolds(ctx, port)) ctx.post(mkPortAnswer({ portId: msg.portId, askId: msg.askId, status: "refused", reason })); };
    if (port.faceId !== undefined && readFace(msg.portId) !== port.faceId) {
      if (!port.closed) ctx.post(mkPortAnswer({ portId: msg.portId, askId: msg.askId, status: "refused", reason: "face-changed" }));
      faceHolds(ctx, port);
      return;
    }
    if (msg.kind === "filter") {
      // ONE BOUNDED PAGE, never the whole array: the page law the daemon's `wiki-filter` verb answers (`filter-page.ts`) caps entries
      // and bytes and names a cursor to continue; a filter the engine cannot parse refuses by name before it runs.
      try {
        const $tw = ctx.tw5.$tw;
        const wiki = $tw.wiki;
        const filter = msg.subject ?? "";
        checkFilter(wiki, filter);
        // The port's filter ask runs under the house widget too: a house function reads from the carrier as the stack seats it, never the wiki's globals.
        const house = houseFilterWikiOf(wiki as never as Parameters<typeof houseFilterWikiOf>[0], ($tw as unknown as { fakeDocument: { createElement(tag: string): unknown } }).fakeDocument, await filtersText(ctx.composite, wiki as never, async () => true)) as unknown as typeof wiki;
        const titles = house.filterTiddlers(filter).filter(title => visible(title, port));
        const names = msg.fields;
        const entryOf = names === undefined ? undefined : (title: string): FilterEntry => {
          const held = (wiki.getTiddler(title) as { getFieldStrings?: () => Record<string, string> } | undefined)?.getFieldStrings?.() ?? {};
          const fields: Record<string, string> = {};
          for (const name of names) if (typeof held[name] === "string") fields[name] = held[name]!;
          return { title, fields };
        };
        const page = pageFilterAnswer(titles, { ...(msg.after === undefined ? {} : { after: msg.after }),
          ...(msg.limit === undefined ? {} : { limit: msg.limit }), ...(msg.maxBytes === undefined ? {} : { maxBytes: msg.maxBytes }),
          ...(entryOf ? { entryOf } : {}) });
        answered({ ...(page.entries ? { entries: page.entries } : { titles: page.titles }), total: page.total, next: page.next, asOf: page.asOf });
      } catch (error) { refused(isVerbRefusal(error) ? error.reason : "filter-unavailable"); }
    } else if (msg.kind === "load") {
      const titles = msg.titles ?? (msg.subject ? [msg.subject] : []);
      const results = [];
      for (const title of titles) {
        if (!visible(title, port)) continue;
        const now = await standing(ctx, title);
        if (!now.deleted) results.push({ ...load(now, msg.fields), ...(now.bag === undefined ? {} : { bag: now.bag }), ...(now.canon === undefined ? {} : { canon: now.canon }) });
      }
      answered(results);
    } else if (msg.kind === "render") {
      const title = msg.subject ?? "";
      if (!title || !visible(title, port) || !port.open.renders?.includes(msg.form ?? "html")) {
        refused("render-unavailable"); return;
      }
      try {
        port.rendered?.stop();
        port.rendered = undefined;
        const document = new RecordingDocument();
        const container = document.createElement("div");
        const unmount = mountCamera(ctx.tw5, { rootTiddler: title, document: cameraDocument(document), container: cameraContainer(container) });
        const form = msg.form ?? "html";
        const value = form === "html" ? container.innerHTML : form === "text" ? toText(container) :
          form === "label-html" ? toLabelHtml(container) : toBlocks(container);
        const blocks = toBlocks(container);
        if (typeof value === "object" && value !== null && "missing" in value || "missing" in blocks) {
          unmount(); refused("render-unavailable"); return;
        }
        flush(ctx);
        const cursor = renderCursor();
        const rendered = { cursor, stale: false, affordances: affordanceNodes(blocks, container), stop: () => {
          ctx.tw5.$tw.wiki.removeEventListener("change", changed);
          unmount();
        } };
        const changed = () => { rendered.stale = true; };
        ctx.tw5.$tw.wiki.addEventListener("change", changed);
        port.rendered = rendered;
        answered({ form, value, renderCursor: cursor });
      } catch { port.rendered?.stop(); port.rendered = undefined; refused("render-unavailable"); }
    } else if (msg.kind === "invoke") {
      flush(ctx);
      const face = opts.faceOf?.(msg.portId);
      const req: InvokeRequest = { ...(face ? { provenFace: face } : {}),
        renderCursor: msg.renderCursor ?? "", affordanceId: msg.affordanceId ?? "" };
      try {
        const result = gateInvoke(req, { ...(opts.authority ? { authority: opts.authority } : {}),
          currentRenderCursor: () => port.rendered?.cursor === req.renderCursor && !port.rendered.stale && renderCursor() === req.renderCursor ? req.renderCursor : "",
          invokeActions: request => {
            const offered = port.rendered?.affordances.get(request.affordanceId);
            if (!offered) return "unknown-affordance";
            return fireRecorded(offered.node, offered.kind);
          } });
        if (!result.invoked) refused(result.reason);
        else if (result.value === "unknown-affordance") refused("unknown-affordance");
        else answered({ invoked: result.value });
      } catch { refused("invoke-unavailable"); }
    } else if (msg.kind === "verb") {
      // The mesh source carries args; this intersection also tolerates a stale built mesh declaration.
      const args = (msg as PortMsg_Ask & { args?: Record<string, string> }).args ?? {};
      const face = opts.faceOf?.(msg.portId);
      const req: InvokeRequest = { ...(face ? { provenFace: face } : {}), renderCursor: "", affordanceId: "" };
      try {
        const gated = gateInvoke(req, { ...(opts.authority ? { authority: opts.authority } : {}),
          currentRenderCursor: () => "", invokeActions: () => true });
        if (!gated.invoked) { refused(gated.reason); return; }
        const action = msg.subject ?? "";
        const handler = verbTable(ctx, msg.portId).get(action);
        if (!handler) { refused("no-such-verb"); return; }
        const requestedBy = face && "id" in face && typeof face.id === "string" ? face.id : `port:${msg.portId}`;
        const invocation: Verb = { requestId: msg.askId, title: `lar:///ha.ka.ba/bags/wiki/verbs/${msg.askId}`,
          action, args, targets: msg.titles ?? [], batchMode: "best-effort",
          status: "pending", requestedBy, requestedAt: "" };
        const lent = opts.verbCap?.(face!, msg.portId) ?? (async () => ({ ok: false, reason: "no-verb-cap" }));
        // Each bag-grant check the reactor makes re-reads the face, so a face that moves mid-verb is refused at the next check.
        const cap: VerbContext["cap"] = async (...args) => {
          if (!faceHolds(ctx, port)) return { ok: false, reason: "face-changed" };
          const proof = await lent(...args);
          return faceHolds(ctx, port) ? proof : { ok: false, reason: "face-changed" };   // a proof that settles after the face moved grants nothing
        };
        answered(await handler(args, { daemon: ctx.composite, invocation, cap }));
      } catch (error) {
        if (isVerbRefusal(error)) {
          refused(error.reason);
        } else refused("verb-unavailable");
      }
    } else if (msg.kind === "call") {
      // THE ONE CALL ON THE PORT (comms-ux-enacts landing 9): `subject` names the verb word, a skin spelling, an address or a whole
      // call sigil and `args` its named params, so the glass speaks the same door as the CLI and the seat. The call resolves and
      // binds over this island's own wiki (its live stack) and dispatches through the port's verb table under the same face
      // gate, lent cap and invocation the `verb` ask rides; a refusal answers its code.
      const params = (msg as PortMsg_Ask & { args?: Record<string, string> }).args ?? {};
      const face = opts.faceOf?.(msg.portId);
      const req: InvokeRequest = { ...(face ? { provenFace: face } : {}), renderCursor: "", affordanceId: "" };
      try {
        const gated = gateInvoke(req, { ...(opts.authority ? { authority: opts.authority } : {}),
          currentRenderCursor: () => "", invokeActions: () => true });
        if (!gated.invoked) { refused(gated.reason); return; }
        const subject = msg.subject ?? "";
        if (subject.trim() === "") { refused("call-unnamed"); return; }
        const requestedBy = face && "id" in face && typeof face.id === "string" ? face.id : `port:${msg.portId}`;
        const invocation: Verb = { requestId: msg.askId, title: `lar:///ha.ka.ba/bags/wiki/verbs/${msg.askId}`,
          action: "call", args: { verb: subject, params }, targets: msg.titles ?? [], batchMode: "best-effort",
          status: "pending", requestedBy, requestedAt: "" };
        const lent = opts.verbCap?.(face!, msg.portId) ?? (async () => ({ ok: false, reason: "no-verb-cap" }));
        const cap: VerbContext["cap"] = async (...args) => {
          if (!faceHolds(ctx, port)) return { ok: false, reason: "face-changed" };
          const proof = await lent(...args);
          return faceHolds(ctx, port) ? proof : { ok: false, reason: "face-changed" };
        };
        const $tw = ctx.tw5.$tw as unknown as { wiki: Parameters<typeof callReaderOf>[0]; utils?: { parseMacroInvocationAsTransclusion?: MacroCallParse } };
        const reactor = makeCallReactor(verbTable(ctx, msg.portId), {
          readerOf: () => callReaderOf($tw.wiki),
          parse: $tw.utils?.parseMacroInvocationAsTransclusion?.bind($tw.utils),
          // Evaluates in this port's own engine wiki (`ctx.tw5.$tw.wiki`): its tiddlers and global macros, a root widget, no actions.
          evaluator: evaluatorOf($tw.wiki as unknown as EvaluatorWiki, ($tw as unknown as { fakeDocument?: { createElement(tag: string): unknown } }).fakeDocument),
          now: callHostNow,
        });
        const sigil = subject.trimStart().startsWith("<<");
        answered(await reactor({ ...(sigil ? { sigil: subject } : { verb: subject }), params, surface: "tw5" }, { daemon: ctx.composite, invocation, cap }));
      } catch (error) {
        // A REFUSAL CARRIES ITS CURE ACROSS: the glass offers it as the card's next press (comms-ux 12).
        const cure = (error as { cure?: unknown })?.cure;
        const detail = (error as { detail?: unknown })?.detail;
        if (!isVerbRefusal(error)) { refused("call-unavailable"); return; }
        if (faceHolds(ctx, port)) ctx.post(mkPortAnswer({ portId: msg.portId, askId: msg.askId, status: "refused", reason: error.reason,
          ...(typeof detail === "string" ? { detail } : {}), ...(typeof cure === "string" && cure !== "" ? { cure } : {}) }));
      }
    } else if (msg.kind === "cas") {
      const cid = msg.subject ?? "";
      if (!/^[a-fA-F0-9]{64}$/.test(cid)) { refused("bad-cid"); return; }
      let tier: CapTier | undefined;
      // A TAB ASKS BY PAGE: where this port carried the page the ask names, and that page names the hash, the bytes go. A bare hash meets its tier.
      const title = msg.titles?.[0], shown = title !== undefined && await pageNames(ctx, port, title, cid.toLowerCase());
      if (!shown) {
        try { tier = opts.casTierOf?.(cid, msg.portId); } catch { /* A failed tier lookup grants nothing. */ }
        if (tier === undefined) { refused("cas-tier-unknown"); return; }
        if (tier === "contract") { refused("cas-contract"); return; }
        if (tier !== "public") { refused("cas-private"); return; }
      }
      if (!ctx.resolveByCid) { refused("cas-unavailable"); return; }
      const from = msg.after === undefined ? 0 : Number(msg.after);
      if (!Number.isSafeInteger(from) || from < 0) { refused("bad-part"); return; }
      try {
        const bytes = await ctx.resolveByCid(cid);
        if (!bytes) { if (shown) port.owed.set(title, cid); refused("cas-missing"); return; }
        // The first part checks the whole against its hash; the asker checks what it joined.
        if (from === 0 && sha256HexBytesSync(bytes) !== cid.toLowerCase()) { refused("cas-corrupt"); return; }
        const next = from + PORT_CAS_PART_BYTES;
        answered({ cid, bytesBase64: base64Of(bytes.subarray(from, next)), ...(next < bytes.byteLength ? { next: String(next) } : {}) });
      } catch { refused("cas-unavailable"); }
    } else refused("ask-kind-not-wired");
  };

  return {
    name: "record-port",
    transportGone(portId) { drop(portId); },
    onEa(ctx) {
      const unsubscribe = ctx.composite.subscribe(change => {
        // A redelivery re-reads a write whose own change already reached this queue: every later change of the title fires its own, so the
        // page never misses state.
        if (change.redelivery) return;
        let { bag, record } = change;
        const act = change.origin.kind === "tw-local" ? change.origin.act : undefined;
        if (act !== undefined && landings.has(act)) landings.set(act, change.writtenAt);
        // A PORT CARRIES WHAT THE WIKI READS, never one layer's own news: a retract over a lower copy shows that copy, and a write
        // beneath a higher record or a raised kāpae moves nothing a page may see.
        const at = bag === undefined ? -1 : ctx.composite.layerIndexOf(bag), top = at < 0 ? undefined : ctx.composite.standsNow(change.title);
        if (top && top.bagId !== bag) {
          if (ctx.composite.layerIndexOf(top.bagId) > at) return;
          bag = top.bagId; record = top.record;
        }
        moved++;
        // Every change joins one queue in the order the store fired it.
        if (queued.push(readAt(ctx, entryOf(change.title, record, bag), bag)) === 1) queueMicrotask(() => { void flush(ctx); });
      });
      const unsubscribePresence = presence.subscribe(value => {
        for (const port of [...ports.values()]) if (port.open.presence && port.open.portId !== presenceSource && faceHolds(ctx, port))
          ctx.post(mkPortPresence({ portId: port.open.portId, ...value }));
      });
      // AN ARRIVING TIDDLER THAT MOVES IN THE ISLAND'S ENGINE CROSSES AS A CHANGE: the engine holds it device-local, so no store
      // change tells of it. A port still opening reads it with its snapshot.
      const engineWiki = ctx.tw5?.$tw?.wiki as { addEventListener?(type: "change", listener: (changes: Record<string, unknown>) => void): void; removeEventListener?(type: "change", listener: (changes: Record<string, unknown>) => void): void } | undefined;
      const onEngineChange = (changes: Record<string, unknown>): void => {
        const bags = Object.keys(changes ?? {}).filter(title => title.startsWith(PORT_ARRIVING_PREFIX)).map(title => title.slice(PORT_ARRIVING_PREFIX.length));
        if (!bags.length) return;
        const { own } = engineArriving(ctx);
        for (const port of [...ports.values()]) {
          if (port.opening || !faceHolds(ctx, port)) continue;
          ctx.post(mkPortChanges({ portId: port.open.portId, entries: bags.map(bag => arrivingRecord(bag, port.lacking.get(bag), port.open.wikiUri, own(bag))) }));
        }
      };
      if (typeof engineWiki?.addEventListener === "function") engineWiki.addEventListener("change", onEngineChange);
      return () => { unsubscribe(); unsubscribePresence(); engineWiki?.removeEventListener?.("change", onEngineChange); for (const id of [...ports.keys()]) drop(id); };
    },
    onSignal(type, raw, ctx) {
      if (type === "cas:arrived") { if ([...ports.values()].some((port) => port.owed.size > 0)) arrivals.mark(ctx); return false; }
      if (!type.startsWith("port:")) return false;
      const msg = readPortVesselMsg(raw);
      if (!msg || msg.type !== type) return false;
      if (msg.type === "port:open") {
        if (msg.wikiUri !== ctx.wikiUri) return false;
        flush(ctx);
        if (!ports.has(msg.portId) && ports.size >= maxPorts) { reset(ctx, msg.portId, "too-many-ports"); return true; }
        const openFace = readFace(msg.portId);
        if (openFace === null || (openFace !== undefined && islandFace !== undefined && openFace !== islandFace)) { reset(ctx, msg.portId, "face-changed"); return true; }
        if (openFace !== undefined) islandFace ??= openFace;
        const lentActor = opts.actorOf?.(msg.portId);
        drop(msg.portId);
        const shape: PortShape = { width: msg.width,
          ...(msg.localFilter ? { localFilter: msg.localFilter } : {}),
          ...(msg.fields ? { fields: msg.fields } : {}) };
        const port: OpenPort = { open: msg, boundActor: lentActor ?? msg.portId, presenceActor: lentActor ?? msg.actor, shape, closed: false, opening: new Map(),
          rendered: undefined, faceId: openFace, asksInFlight: 0, lacking: new Map(), wrote: new Map(), owed: new Map() };
        ports.set(msg.portId, port);
        void open(msg, ctx, port);
        return true;
      }
      const port = ports.get(msg.portId);
      if (!port) {
        // A write or an ask on a port this island never opened, or let go, gets no answer of its own: its holder hears to open again.
        if (msg.type === "port:write" || msg.type === "port:ask") reset(ctx, msg.portId, "island-restarted");
        return true;
      }
      if (msg.type !== "port:close" && faceChanged(port)) {
        // The face moved under the open: an ask hears so, and the holder opens again.
        if (msg.type === "port:ask") ctx.post(mkPortAnswer({ portId: msg.portId, askId: msg.askId, status: "refused", reason: "face-changed" }));
        faceHolds(ctx, port);
        return true;
      }
      if (msg.type === "port:close") drop(msg.portId);
      else if (msg.type === "port:presence") {
        if (msg.actorKey !== port.presenceActor) return true;
        presenceSource = msg.portId;
        try {
          if (msg.gone) presence.close(msg.portId);
          else presence.update(msg.portId, { actorKey: msg.actorKey, beat: msg.beat!, state: msg.state });
        } finally { presenceSource = undefined; }
      } else if (msg.type === "port:write") {
        writes = writes.then(() => write(msg, ctx, port));
      } else if (msg.type === "port:ask") {
        if (port.asksInFlight >= maxAsks) {
          ctx.post(mkPortAnswer({ portId: msg.portId, askId: msg.askId, status: "refused", reason: "ask-queue-full" }));
          return true;
        }
        port.asksInFlight++;
        void ask(msg, ctx, port).finally(() => { port.asksInFlight--; });
      }
      return true;
    },
  };
}
