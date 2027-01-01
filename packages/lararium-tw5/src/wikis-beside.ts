/**
 * wikis-beside — the wikis that stand beside the face on one page, each over its own record port.
 *
 * The page's engine belongs to the worn face's wiki. Any other wiki the vessel can open stands BESIDE it: opened on demand,
 * several at once. Its tiddlers rest in the page's one store under their full address, and a view reads them by their own titles
 * (`wiki-view.ts`). Its records ARRIVE over that wiki's record port (`glass-port-adaptor.ts`). A HAND'S SAVE LEAVES BY THE
 * HOUSE'S CALL (`far-writes.ts`): a tiddler saved in the view of `camp` crosses whole, by the put card at its address, with the heads
 * its reading stood at. An arrival never overwrites a page whose save waits.
 *
 * IRIS-SPRITE'S DOMAIN (lar:///ha.ka.ba/shrine/sprite/iris): messages passed between causal islands, or to and from the whole causal
 * island of the Lararium.
 *
 * ONLY WHILE IT STANDS. A wiki's records rest in the page from its port's opening until its closing: a let-go closes the port first,
 * so nothing of the clearing travels and nothing lands behind it, and then every record at that wiki's address leaves the store.
 *
 * WHAT IT SEATS on `$tw.lares`:
 *   `wikis`        the door the `<$lar-wiki>` widget and the switcher read: `wordOf`, `open`, `pin`, `unpin`, `list`;
 *   `serviceDoor`  the `route` door `lar-navigate` already asks: `open` an address in another wiki. The wiki opens beside the
 *                  face and the face's story shows the tiddler under its full address (`lar://camp/#Room%204`), drawn in that
 *                  wiki; an address naming the wiki whole (`lar://camp/`) shows its river. Every other ask passes to the door
 *                  that stood before.
 *
 * WHAT THE PAGE SHOWS OF IT rests in the face's store under `$:/temp/lares/wikis` (page-local, never sent): one tiddler per
 * wiki beside (`…/wikis/<word>`: `wiki`, `address`, `rank`, `status`, and why where it stays shut), and the list of them all.
 * The list names WIKIS the page opened and never a face: nothing here reads, counts or joins the faces a device wore.
 *
 * RANK. `pinned` (the person keeps it beside the face), `loaded` (a link or a passage opened it) and `beneath` (the herm, always
 * there) decide only where a wiki's settings fall through to the face (`shadow-bundle.ts`).
 *
 * A SAVE ON ITS WAY STANDS AS A QUIET WAIT: one tiddler per page under `$:/temp/lares/far-waits/`, which the corner's wait mark
 * counts and the wait board names. It leaves when the save lands, or when its words turn into a draft. A draft's own travel
 * raises none: TiddlyWiki's draft follows the typing and leaves with the save, so one save counts once (the unload warning
 * still hears every far page that waits, a draft among them).
 *
 * WHAT OUTLIVES THE PAGE rests in the face's own wiki under `$:/config/lares/wikis/<word>/`: the pin (`pinTitle`) and the skin
 * switch (`skinTitle`). A page stands its pinned wikis as it opens, and follows a pin another device sets or lets go.
 *
 * DAM: no clock, no timer; state lives in the stores and in the face's own tiddlers. A save that waits rests in this page's memory alone.
 */
import { seatLayerAnswers } from "./bag-of.js";
import { leaveTheWalk } from "./leave-the-walk.js";
import { WIKI_WORD } from "@lararium/mesh/realm-prefix";
import { viewWiki, type ViewedWiki, type ViewTw } from "./wiki-view.js";
import { farAlertTitle, sendFarWrites } from "./far-writes.js";
import type { CrossingDoor } from "@lararium/mesh/crossing/call";
import { addressIn, placeOfAddress, SWITCHER_STATE_TITLE, wikiStateTitle, WIKIS_OFFERED_TITLE, WIKIS_OPEN_TITLE } from "./beside-scope.js";
import { placeHere, sharedLine } from "./page-names.js";
import { makeGlassPortAdaptor, type GlassPortOptions, type GlassWiki } from "./glass-port-adaptor.js";
import { BUNDLE_PRIORITY, BUNDLE_PRIORITY_UNWORN, RELOAD_FLAG, bundleOf, bundleTitle, layShadowBundle, type BundleTw } from "./shadow-bundle.js";

export { placeOfAddress, wikiStateTitle };

export type BesideRank = "pinned" | "loaded" | "beneath";
export type BesidePort = Omit<GlassPortOptions, "wiki" | "Tiddler" | "crest" | "held" | "saving">;
type Adaptor = ReturnType<typeof makeGlassPortAdaptor>;

/**
 * THE SKIN SWITCH of one wiki beside the face: a tiddler of the face's OWN wiki, so the choice crosses with the face and stands
 * on every device that wears it. Absent or `yes`, the face wears that wiki's skin: its bundle ranks above the vendored TW5 core,
 * so its templates, palette and stylesheets restyle the whole page. `no`, the bundle ranks beneath the core and fills only what
 * the face and the core both lack (its macros and settings).
 */
export const SKIN_PREFIX = "$:/config/lares/wikis/";
export const skinTitle = (word: string): string => `${SKIN_PREFIX}${word}/skin`;
/** Where the far saves on their way stand, beside the vessel's waits (`$:/temp/lares/waits/`), which the vessel's board alone writes. */
const FAR_WAITS = "$:/temp/lares/far-waits/";
/**
 * THE PIN of one wiki, a tiddler of the face's own wiki beside its skin switch: `yes` stands that wiki beside every page this face
 * opens, on every device that wears it. A let-go deletes it. A wiki a link merely opened leaves none.
 */
const PIN_SUFFIX = "/pin";
export const pinTitle = (word: string): string => `${SKIN_PREFIX}${word}${PIN_SUFFIX}`;

interface ServiceDoor { ask(kind: string, args: Record<string, string>, settle: (status: string) => void): void }
interface PageStore extends ViewedWiki {
  enqueueTiddlerEvent(title: string): void;
  getTiddlerText(title: string, fallback?: string): string | undefined;
  filterTiddlers(filter: string): string[];
}
export interface BesidePageTw extends ViewTw<PageStore> {
  Story: new (options: { wiki: unknown; storyTitle?: string; historyTitle?: string }) => { navigateTiddler(to: string, from?: string): void };
  utils: { stringifyList(list: readonly string[]): string };
  lares?: Record<string, unknown>;
  /** The page's root widget, where one stands: the switcher's buttons send their messages there. */
  rootWidget?: { addEventListener(type: string, handler: (event: { param?: string }) => boolean | void): void };
}

export interface WikisBesideOptions {
  /** The word the face's own wiki answers to. */
  readonly here: string;
  /** One plain sentence the page says of where it stands (a page that fell to the herm says why); it rests in `$:/temp/lares/wikis`. */
  readonly said?: string;
  /** The record port for one wiki: its own transport and a port id of its own. */
  port(word: string): BesidePort;
  /** Wake the wiki in the vessel before its port opens: null once it stands, else why it stays shut. Absent, every wiki counts as awake. */
  wake?(word: string): Promise<string | null>;
  /** The wiki's port closed for good (an unpin): the caller lets its transport go. */
  released?(word: string): void;
  /** A raised kāpae hides this title of that wiki from the face: the wiki's bundle leaves it out. Absent, nothing hides. */
  hidden?(word: string, title: string): boolean;
  /**
   * Iris-Sprite's domain: the house's door for a call, which carries each save to the wiki its address names. Absent, the page's own,
   * as `seatStockPage` seats it at `$tw.lares.crossingDoor`; a page with neither keeps each save's words in a draft and says why.
   */
  door?: CrossingDoor;
  /** A word no other save bears. Absent, a random one. */
  mint?: () => string;
  /** One wiki beside the face moved (opened, landed, changed a record, re-ranked, closed): the bundle maker hears it here. */
  moved?(wiki: WikiBeside, why: "opened" | "landed" | "changed" | "ranked" | "closed"): void;
}

/** One wiki beside the face. */
export interface WikiBeside {
  readonly word: string;
  /** The wiki's store: its own records under local titles, the face's shadows beneath. */
  readonly wiki: PageStore;
  readonly rank: BesideRank;
  /** `opening` until the port's first whole snapshot lands, then `open`; `shut` where the vessel or the port refused. */
  readonly status: "opening" | "open" | "shut";
  /** Why it stays shut; blank otherwise. */
  readonly why: string;
}

/** Stand the wikis-beside door on a page's engine. Returns the door, also seated at `$tw.lares.wikis`. */
export function standWikisBeside(tw: BesidePageTw, options: WikisBesideOptions) {
  const face = tw.wiki;
  type Entry = { word: string; wiki: PageStore; rank: BesideRank; status: WikiBeside["status"]; why: string; laid: string; wantsReload: string; store: { close(): void }; adaptor: Adaptor | null; stops: Array<() => void> };
  const beside = new Map<string, Entry>();
  let closed = false;
  const RANKS: readonly BesideRank[] = ["beneath", "loaded", "pinned"];

  /** What the page shows of one wiki, and of them all: page-local tiddlers in the face's store. */
  const show = (entry: Entry): void => {
    face.addTiddler(new tw.Tiddler({ title: wikiStateTitle(entry.word), wiki: entry.word, address: addressIn(entry.word, ""), rank: entry.rank, status: entry.status, text: entry.why, ...(entry.wantsReload === "" ? {} : { "wants-reload": entry.wantsReload }) }));
  };
  const showList = (): void => { face.addTiddler(new tw.Tiddler({ title: WIKIS_OPEN_TITLE, here: options.here, list: tw.utils.stringifyList([...beside.keys()]), text: options.said ?? "" })); };

  /**
   * THE WIKI'S BUNDLE (`shadow-bundle.ts`): its settings, palettes and wikitext plugins, laid into the face's engine as one
   * plugin ranked by the wiki's rank. Re-laid only where its content or rank moved, so a repaint of the face (which every
   * store beside it hears as shadow changes) settles after one pass. A JavaScript plugin raises the core's own reload flag.
   */
  const bundles = tw as unknown as BundleTw;
  const lay = (entry: Entry): void => {
    const { tiddlers, wantsReload } = bundleOf(entry.wiki, {
      faceHolds: (title) => face.getTiddler(title) !== undefined,
      ...(options.hidden ? { hidden: (title: string) => options.hidden!(entry.word, title) } : {}),
    });
    const worn = (face.getTiddlerText(skinTitle(entry.word), "yes") ?? "yes").trim() !== "no";
    const priority = (worn ? BUNDLE_PRIORITY : BUNDLE_PRIORITY_UNWORN)[entry.rank];
    const next = `${priority}\n${JSON.stringify(tiddlers)}`;
    if (next !== entry.laid) { entry.laid = next; layShadowBundle(bundles, bundleTitle(entry.word), Object.values(tiddlers), priority); }
    const wants = tw.utils.stringifyList(wantsReload);
    if (wants !== entry.wantsReload) {
      entry.wantsReload = wants; show(entry);
      if (wants !== "") face.addTiddler(new tw.Tiddler({ title: RELOAD_FLAG, text: "yes" }));
    }
  };
  const unlay = (entry: Entry): void => { if (entry.laid !== "") { entry.laid = ""; layShadowBundle(bundles, bundleTitle(entry.word), null); } };

  // A skin switch flipped in the face (here, or on another device of the same face) re-lays that wiki's bundle at once: the
  // vendored TW5 core unpacks the shadows again and every title the bundle holds gets its change event.
  const onSkin = (changes: Record<string, unknown>): void => {
    if (closed) return;
    for (const entry of beside.values()) if (entry.status === "open" && Object.hasOwn(changes, skinTitle(entry.word))) lay(entry);
  };
  face.addEventListener("change", onSkin as never);

  /** The wiki's own default story, opened once its records stand, where no story stands yet. */
  const openStory = (entry: Entry): void => {
    if (entry.wiki.tiddlerExists("$:/StoryList")) return;
    const filter = entry.wiki.tiddlerExists("$:/DefaultTiddlers") ? entry.wiki.getTiddlerText("$:/DefaultTiddlers", "") ?? "" : "";
    entry.wiki.addTiddler(new tw.Tiddler({ title: "$:/StoryList", text: "", list: tw.utils.stringifyList(filter.trim() === "" ? [] : entry.wiki.filterTiddlers(filter)) }));
  };

  const seatPort = (entry: Entry): void => {
    const port = options.port(entry.word);
    const adaptor = makeGlassPortAdaptor({ ...port, wiki: entry.wiki as unknown as GlassWiki, Tiddler: tw.Tiddler as GlassPortOptions["Tiddler"],
      held: (title) => sends.waiting().includes(addressIn(entry.word, title)),
      // The page's one saving line reads the face's store, so this wiki's heaviest tiddlers show there under their full address.
      saving: { wiki: face as unknown as GlassWiki, named: (title) => addressIn(entry.word, title) } });
    entry.adaptor = adaptor;
    // The store answers for the canon marks its port heard; they rest beside its records.
    seatLayerAnswers(entry.wiki, adaptor);
    (entry.wiki as { canonHidden?: (title: string) => string[] }).canonHidden = adaptor.canonHidden;
    // THIS WIKI'S OWN DOOR: a call pressed inside its frame (`<$action-call>` under `<$lar-wiki>`) leaves on this wiki's port.
    // A refusal throws the island's own code, as the face's call door does.
    (entry.wiki as { callDoor?: (word: string, params?: Record<string, unknown>) => Promise<Record<string, unknown>> }).callDoor = async (word, params = {}) => {
      const reply = await adaptor.call(word, params);
      if (reply.status === "refused") throw Object.assign(new Error(reply.detail ?? `the island's door refused the call: ${reply.reason}`), { reason: reply.reason }, reply.cure === undefined ? {} : { cure: reply.cure });
      return reply.answer;
    };
    // The adaptor heard each message first (it listened first): the first whole snapshot means the wiki's records stand.
    entry.stops.push(port.transport.onMessage((message) => {
      const snapshot = message as unknown as { type: string; portId?: string; i?: number; n?: number };
      if (snapshot.type !== "port:snapshot" || snapshot.portId !== port.portId || snapshot.i !== snapshot.n || !beside.has(entry.word)) return;
      const first = entry.status !== "open";
      entry.status = "open"; entry.why = "";
      if (first) openStory(entry);
      show(entry);   // the wiki's state tiddler turns at each whole reading: a waiting save retries from it
      lay(entry);
      options.moved?.(entry, "landed");
    }));
    entry.stops.push(adaptor.onShut((reason) => { entry.status = "shut"; entry.why = reason; show(entry); }));
    // Only a record of the wiki's own moves its bundle: a shadow change from the face beneath (`wiki-view.ts`) does not.
    const onChange = (changes: Record<string, { normal?: boolean } | null | undefined>): void => {
      if (beside.get(entry.word) !== entry) return;
      if (entry.status === "open" && Object.values(changes).some((mark) => mark?.normal)) lay(entry);
      options.moved?.(entry, "changed");
    };
    entry.wiki.addEventListener("change", onChange);
    entry.stops.push(() => leaveTheWalk(entry.wiki, onChange));
  };

  /**
   * A `$subtiddler` READ INSIDE THE WIKI REACHES THE FACE'S OWN PLUGINS, which the face alone unpacks: a segment the house draws out of the
   * core plugin (a draft's title box) draws there too. A plugin of the wiki's own rests there as data and answers from that data.
   */
  type Plugins = { getPluginInfo(title: string): unknown; getSubTiddler(title: string, subTitle: string): unknown };
  const seatFacePlugins = (wiki: PageStore): void => {
    const view = wiki as unknown as Plugins, own = view.getSubTiddler.bind(wiki), plugins = face as unknown as Plugins;
    view.getSubTiddler = (title, subTitle) => plugins.getPluginInfo(title) ? plugins.getSubTiddler(title, subTitle) : own(title, subTitle);
  };

  const open = (word: string, rank: BesideRank = "loaded"): WikiBeside | null => {
    if (closed || !WIKI_WORD.test(word) || word === options.here) return null;
    const standing = beside.get(word);
    if (standing) {
      // A wiki only rises in rank by an open; `unpin` alone lowers it. The wiki beneath keeps that rank through every link and
      // pin, since a rank above it would offer the person a way to close it, and it takes that rank where a link opened it first.
      if (standing.rank !== "beneath" && (rank === "beneath" || RANKS.indexOf(rank) > RANKS.indexOf(standing.rank))) { standing.rank = rank; show(standing); if (standing.status === "open") lay(standing); options.moved?.(standing, "ranked"); }
      return standing;
    }
    const store = viewWiki<PageStore>(tw, word);
    seatFacePlugins(store.wiki);
    const entry: Entry = { word, wiki: store.wiki, rank, status: "opening", why: "", laid: "", wantsReload: "", store, adaptor: null, stops: [] };
    beside.set(word, entry);
    show(entry); showList();
    options.moved?.(entry, "opened");
    wake(entry);
    return entry;
  };

  /** Ask the vessel for the wiki, and seat its port once it stands. */
  const wake = (entry: Entry): void => {
    const shut = (why: string): void => { if (beside.get(entry.word) === entry) { entry.status = "shut"; entry.why = why; show(entry); } };
    void Promise.resolve(options.wake ? options.wake(entry.word) : null).then((refused) => {
      if (refused !== null) shut(refused);
      else if (beside.get(entry.word) === entry) seatPort(entry);
    }, (error: unknown) => shut(error instanceof Error ? error.message : String(error)));
  };
  /** A wiki the vessel refused gets asked for once more. One that holds a port asks by that port alone (`glass-port-adaptor`). */
  const wakeAgain = (entry: Entry | undefined): void => {
    if (closed || !entry || entry.status !== "shut" || entry.adaptor !== null) return;
    entry.status = "opening"; entry.why = ""; show(entry);
    wake(entry);
  };
  /**
   * A WIKI THAT COMES UP LATE OPENS ON THE PAGE THAT ASKED FOR IT. Its words may reach this device long after the vessel said so, and the
   * vessel then wakes it by itself. The switcher names each wiki that runs; one that joins them while it stands shut here gets asked for again.
   */
  const running = (): Set<string> => new Set(String(face.getTiddler(SWITCHER_STATE_TITLE)?.fields["awake"] ?? "").split(" "));
  let ran = running();
  const onRunning = (changes: Record<string, unknown>): void => {
    if (closed || !Object.hasOwn(changes, SWITCHER_STATE_TITLE)) return;
    const before = ran;
    ran = running();
    for (const word of ran) if (!before.has(word)) wakeAgain(beside.get(word));
  };
  face.addEventListener("change", onRunning as never);

  /** Let a wiki go: its port closes, its store leaves, and what the page showed of it clears. The herm beneath stays. */
  const close = (word: string): boolean => {
    const entry = beside.get(word);
    if (!entry) return false;
    beside.delete(word);
    for (const stop of entry.stops) stop();
    entry.adaptor?.close();
    options.released?.(word);
    unlay(entry);
    entry.store.close();
    // The port stands shut, so nothing lands behind this clearing and nothing of it leaves.
    const lead = addressIn(word, "");
    for (const title of face.allTitles()) if (title.startsWith(lead)) face.deleteTiddler(title);
    face.deleteTiddler(wikiStateTitle(word));
    showList();
    options.moved?.(entry, "closed");
    return true;
  };

  const pinned = (word: string): boolean => face.tiddlerExists(pinTitle(word)) && (face.getTiddlerText(pinTitle(word), "") ?? "").trim() === "yes";
  /** Open a wiki as pinned and rest the pin in the face's wiki; the wiki beneath keeps its rank and takes none. */
  const pin = (word: string): WikiBeside | null => {
    const entry = open(word, "pinned");
    if (entry?.rank === "pinned" && !pinned(word)) face.addTiddler(new tw.Tiddler({ title: pinTitle(word), text: "yes" }));
    return entry;
  };
  const unpin = (word: string): boolean => {
    if (beside.get(word)?.rank === "beneath") return false;
    if (face.tiddlerExists(pinTitle(word))) face.deleteTiddler(pinTitle(word));
    return close(word);
  };
  // A pin moved by another device of the same face: the wiki opens here, or closes where only that pin kept it.
  const onPin = (changes: Record<string, unknown>): void => {
    if (closed) return;
    for (const title of Object.keys(changes)) {
      if (!title.startsWith(SKIN_PREFIX) || !title.endsWith(PIN_SUFFIX)) continue;
      const word = title.slice(SKIN_PREFIX.length, -PIN_SUFFIX.length);
      if (pinned(word)) open(word, "pinned"); else if (beside.get(word)?.rank === "pinned") close(word);
    }
  };
  face.addEventListener("change", onPin as never);

  /** The addresses a call flies to now, each with its count; and the addresses that stand on the wait board. */
  const flying = new Map<string, number>();
  const boarded = new Set<string>();
  /** The addresses that last held a draft: a draft's delete travels after the draft left the store, so its mark rests here. */
  const drafts = new Set<string>();
  /** A far page's save waits while a call flies to it, or while it waits unsent and no alert says its words stay here. */
  const board = (): void => {
    if (closed) return;
    const standing = new Set(sends.waiting().filter((address) => !drafts.has(address) && (flying.has(address) || !face.tiddlerExists(farAlertTitle(address)))));
    for (const address of boarded) if (!standing.has(address)) { boarded.delete(address); face.deleteTiddler(FAR_WAITS + address); }
    for (const address of standing) {
      const place = placeOfAddress(address);
      if (boarded.has(address) || place === null) continue;
      boarded.add(address);
      const says = `saving ${place.title} in ${place.word}`;
      face.addTiddler(new tw.Tiddler({ title: FAR_WAITS + address, wait: says, says, "waits-on": `the wiki ${place.word}`, ends: "that wiki's answer" }));
    }
  };

  /** Iris-Sprite's domain: one call across. Its answer settles first; then each arrival that waited behind a landed save shows. */
  const carry: CrossingDoor = (word, params) => {
    const door = options.door ?? (tw.lares?.["crossingDoor"] as CrossingDoor | undefined);
    // A rename's road stands under the name it takes.
    const address = String(params["to"] ?? params["title"]);
    flying.set(address, (flying.get(address) ?? 0) + 1);
    queueMicrotask(board);
    const said = door ? door(word, params) : Promise.resolve({ status: "refused", reason: "door-unseated", detail: "this page holds no door to the house" } as const);
    // Queued after the sender's own continuation, which this answer woke first.
    const after = (): void => queueMicrotask(() => {
      if (closed) return;
      const left = (flying.get(address) ?? 1) - 1;
      if (left > 0) flying.set(address, left); else flying.delete(address);
      board();
      for (const entry of beside.values()) entry.adaptor?.settle();
      (tw.lares?.["repaintDirty"] as (() => void) | undefined)?.();
    });
    void said.then(after, after);
    return said;
  };
  // Heard before the sender's own listener, so each draft stands known by the time a call for it flies.
  const onDraft = (changes: Record<string, unknown>): void => {
    for (const title of Object.keys(changes)) {
      const held = face.getTiddler(title);
      if (held !== undefined && placeOfAddress(title) !== null) { if (held.fields["draft.of"] === undefined) drafts.delete(title); else drafts.add(title); }
    }
  };
  face.addEventListener("change", onDraft as never);
  // A PAGE WRITTEN AT AN ADDRESS, by a view, a list, an import or a hand in the face's own story, goes to the wiki the address names.
  const sends = sendFarWrites(tw, {
    here: options.here, standing: (word) => beside.get(word) ?? null, open: (word) => open(word),
    arrived: (address) => { const place = placeOfAddress(address); return place === null ? null : beside.get(place.word)?.adaptor?.arrived(place.title) ?? null; },
    door: carry, mint: options.mint ?? (() => crypto.randomUUID()),
  });
  // Heard after the sender's own listener, so the board reads what a hand's edit, or a wiki's opening, left waiting.
  face.addEventListener("change", board as never);

  const wikis = {
    here: options.here,
    /** The word of the wiki an author's address means, by the page's names (`lar://camp/`, `lar://camp/#Room%204`, or the bare word), or null. */
    wordOf: (address: string): string | null => placeHere(address, face)?.word ?? null,
    /** The wiki's word and the title inside it that an address names, or null. */
    placeOf: placeOfAddress,
    open,
    /** Keep a wiki beside the face: it opens if it has not, ranks as pinned, and stands again on the next page. */
    pin,
    /** Let a pinned or loaded wiki go, its pin with it; the wiki beneath (the herm) stays. */
    unpin,
    get: (word: string): WikiBeside | null => beside.get(word) ?? null,
    list: (): WikiBeside[] => [...beside.values()],
    /** The wikis the vessel says this page can open, by word: the switcher lists them beside the open ones. Wikis only. */
    offer(words: readonly string[]): void {
      face.addTiddler(new tw.Tiddler({ title: WIKIS_OFFERED_TITLE, text: "", list: tw.utils.stringifyList([...new Set(words)].filter((word) => WIKI_WORD.test(word) && word !== options.here).sort()) }));
    },
    /** Every far page whose save waits in this page's memory, by address. */
    unkept: (): string[] => sends.waiting(),
    /** Close every wiki beside the face (the page's own close). */
    close(): void { closed = true; sends.close(); leaveTheWalk(face, board as never); leaveTheWalk(face, onDraft as never); leaveTheWalk(face, onSkin as never); leaveTheWalk(face, onRunning as never); leaveTheWalk(face, onPin as never); for (const word of [...beside.keys()]) close(word); },
  };

  // THE ROUTE DOOR: `lar-navigate` asks it wherever a link names another wiki.
  const lares = (tw.lares ??= {});
  const prior = lares["serviceDoor"] as ServiceDoor | undefined;
  const door: ServiceDoor = {
    ask(kind, args, settle) {
      if (kind !== "route" || args["action"] !== "open") { if (prior) prior.ask(kind, args, settle); else settle("page-action-unavailable"); return; }
      const place = placeHere(args["address"] ?? "", face);
      if (place === null) { if (prior) prior.ask(kind, args, settle); else settle(sharedLine(args["address"] ?? "", face) ?? "no wiki this page can open answers to that address"); return; }
      // The face's own wiki, named from a wiki beside it: the title opens in the face's story.
      if (place.word === options.here) { if (place.title !== "") new tw.Story({ wiki: face }).navigateTiddler(place.title); settle("ok"); return; }
      const entry = open(place.word);
      if (!entry) { settle(`the wiki ${place.word} did not open`); return; }
      // The face's story shows the tiddler under its full address, drawn in that wiki (`address-tiddler`); an address that
      // names the wiki whole shows the wiki's own river. Whatever form the link spelled, the story holds the default one.
      const beside = args["fromTitle"] ? (args["from"] && args["from"] !== options.here ? addressIn(args["from"], args["fromTitle"]) : args["fromTitle"]) : undefined;
      new tw.Story({ wiki: face }).navigateTiddler(addressIn(place.word, place.title), beside);
      settle("ok");
    },
  };
  // THE SWITCHER'S MESSAGES: a button under the page's root sends the wiki's word (or its whole address) as the param.
  const wordIn = (event: { param?: string }): string | null => placeHere(String(event.param ?? ""), face)?.word ?? null;
  tw.rootWidget?.addEventListener("tm-lar-wiki-pin", (event) => { const word = wordIn(event); if (word !== null) { wikis.pin(word); wakeAgain(beside.get(word)); } return false; });
  tw.rootWidget?.addEventListener("tm-lar-wiki-open", (event) => { const word = wordIn(event); if (word !== null) { open(word); wakeAgain(beside.get(word)); } return false; });
  tw.rootWidget?.addEventListener("tm-lar-wiki-unpin", (event) => { const word = wordIn(event); if (word !== null) wikis.unpin(word); return false; });
  lares["serviceDoor"] = door;
  lares["wikis"] = wikis;
  showList();
  for (const title of face.filterTiddlers(`[all[tiddlers]prefix[${SKIN_PREFIX}]suffix[${PIN_SUFFIX}]]`)) onPin({ [title]: true });
  return wikis;
}

export type WikisBeside = ReturnType<typeof standWikisBeside>;
