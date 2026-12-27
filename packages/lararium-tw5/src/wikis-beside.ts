/**
 * wikis-beside — the wikis that stand beside the face on one page, each over its own record port.
 *
 * The page's engine belongs to the worn face's wiki. Any other wiki the vessel can open stands BESIDE it: opened on demand,
 * several at once, each with a store of its own (`beside-store.ts`) and the same record port adaptor the face's own wiki rides
 * (`glass-port-adaptor.ts`), seated on that store. So a write goes by the address's wiki and nothing more: a tiddler saved in
 * the store of `camp` leaves on camp's port as a whole tiddler under its local title, exactly as the face's writes leave on
 * the face's port. This module adds no base, stamp, ledger or check to that road.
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
 * WHAT OUTLIVES THE PAGE rests in the face's own wiki under `$:/config/lares/wikis/<word>/`: the pin (`pinTitle`) and the skin
 * switch (`skinTitle`). A page stands its pinned wikis as it opens, and follows a pin another device sets or lets go.
 *
 * DAM: no clock, no timer; state lives in the stores and in the face's own tiddlers.
 */
import { seatLayerAnswers } from "./bag-of.js";
import { readQualifiedLar, titleOfLar, WIKI_WORD } from "@lararium/mesh/realm-prefix";
import { HERM_WIKI_SLUG } from "@lararium/mesh/lar-uris";
import { makeBesideStore, type BesideTw, type StockWiki } from "./beside-store.js";
import { addressIn, WIKIS_OFFERED_TITLE, WIKIS_OPEN_TITLE } from "./beside-scope.js";
import { FOOT_LINE } from "./refused-words.js";
import { glassLocalTitle, makeGlassPortAdaptor, SAVING_PREFIX, type GlassPortOptions, type GlassWiki } from "./glass-port-adaptor.js";
import { BUNDLE_PRIORITY, BUNDLE_PRIORITY_UNWORN, RELOAD_FLAG, bundleOf, bundleTitle, layShadowBundle, type BundleTw } from "./shadow-bundle.js";

export type BesideRank = "pinned" | "loaded" | "beneath";
export type BesidePort = Omit<GlassPortOptions, "wiki" | "Tiddler" | "opened" | "crest">;
type Adaptor = ReturnType<typeof makeGlassPortAdaptor>;

/** The state tiddler of one wiki beside the face, in the face's store. */
export const wikiStateTitle = (word: string): string => `${WIKIS_OPEN_TITLE}/${word}`;

/**
 * THE SKIN SWITCH of one wiki beside the face: a tiddler of the face's OWN wiki, so the choice crosses with the face and stands
 * on every device that wears it. Absent or `yes`, the face wears that wiki's skin: its bundle ranks above the vendored TW5 core,
 * so its templates, palette and stylesheets restyle the whole page. `no`, the bundle ranks beneath the core and fills only what
 * the face and the core both lack (its macros and settings).
 */
export const SKIN_PREFIX = "$:/config/lares/wikis/";
export const skinTitle = (word: string): string => `${SKIN_PREFIX}${word}/skin`;
/**
 * THE PIN of one wiki, a tiddler of the face's own wiki beside its skin switch: `yes` stands that wiki beside every page this face
 * opens, on every device that wears it. A let-go deletes it. A wiki a link merely opened leaves none.
 */
const PIN_SUFFIX = "/pin";
export const pinTitle = (word: string): string => `${SKIN_PREFIX}${word}${PIN_SUFFIX}`;

interface ServiceDoor { ask(kind: string, args: Record<string, string>, settle: (status: string) => void): void }
interface PageStore extends StockWiki {
  addTiddler(tiddler: unknown): void;
  deleteTiddler(title: string): void;
  enqueueTiddlerEvent(title: string): void;
  getTiddlerText(title: string, fallback?: string): string | undefined;
  filterTiddlers(filter: string): string[];
  each(callback: (tiddler: { fields: Record<string, unknown> }, title: string) => void): void;
}
export interface BesidePageTw extends BesideTw<PageStore> {
  Tiddler: new (...fields: Array<Record<string, unknown>>) => unknown;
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
   * THE EDITS THAT WAIT IN THIS PAGE'S JOURNAL, whatever wiki they name (`unsent-writes.ts`), and the hand that lets one go. Those of a wiki
   * that stands open belong to its own port; the page's saving line lists the others. Absent, the page keeps no journal.
   */
  left?: { read(): readonly { readonly wiki: string; readonly title: string; readonly refused?: string }[]; drop(wiki: string, title: string): void };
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
}

/**
 * Where an address lands: the wiki's word and the title inside it (blank for the wiki whole); null where it names no wiki this
 * page opens. The house's one parser reads it (`readQualifiedLar`). Three forms name one herm tiddler, since every face holds
 * the herm realm natively: `lar://herm/…` (the form the page draws), `herm:lar://herm/…`, and `herm:lar:///…`, where the blank
 * wiki falls to the realm's own, which bears the realm's name.
 */
export function placeOfAddress(address: string): { readonly word: string; readonly title: string } | null {
  const said = address.trim();
  if (WIKI_WORD.test(said)) return { word: said, title: "" };
  const read = readQualifiedLar(said);
  // A speaker's session form names a place this door does not open: it stays with the vessel's own road.
  if (!read.ok || read.lar.who !== null || read.lar.grant !== null) return null;
  // Of the realms, the page opens the herm's alone; any other realm's address stays with the vessel's road.
  if (read.lar.owner !== null && read.lar.owner !== HERM_WIKI_SLUG) return null;
  const word = read.lar.slug ?? read.lar.owner;
  if (word === null) return null;
  const { root, fragment } = read.lar;
  if (root === "" && fragment === null) return { word, title: "" };
  if (root === "" && fragment !== null && !fragment.startsWith("/")) {
    try { return { word, title: decodeURIComponent(fragment) }; } catch { return null; }
  }
  return { word, title: titleOfLar(read.lar) };
}

/** Stand the wikis-beside door on a page's engine. Returns the door, also seated at `$tw.lares.wikis`. */
export function standWikisBeside(tw: BesidePageTw, options: WikisBesideOptions) {
  const face = tw.wiki;
  type Entry = { word: string; wiki: PageStore; rank: BesideRank; status: WikiBeside["status"]; why: string; laid: string; wantsReload: string; store: { close(): void }; adaptor: Adaptor | null; early: Set<string>; hearEarly: (() => void) | null; stops: Array<() => void> };
  const beside = new Map<string, Entry>();
  let closed = false;
  const RANKS: readonly BesideRank[] = ["beneath", "loaded", "pinned"];

  /** What the page shows of one wiki, and of them all: page-local tiddlers in the face's store. */
  const show = (entry: Entry): void => {
    face.addTiddler(new tw.Tiddler({ title: wikiStateTitle(entry.word), wiki: entry.word, address: addressIn(entry.word, ""), rank: entry.rank, status: entry.status, text: entry.why, ...(entry.wantsReload === "" ? {} : { "wants-reload": entry.wantsReload }) }));
  };
  const showList = (): void => { face.addTiddler(new tw.Tiddler({ title: WIKIS_OPEN_TITLE, here: options.here, list: tw.utils.stringifyList([...beside.keys()]), text: options.said ?? "" })); };
  const alert = (word: string, subject: string, text: string): void => {
    face.addTiddler(new tw.Tiddler({ title: `$:/temp/lares/alert/wiki/${word}/${subject}`, text, tags: ["$:/tags/Alert"], component: "lararium", modified: new Date() }));
  };

  /**
   * AN EDIT LEFT FOR A WIKI THIS PAGE HAS NOT OPENED STANDS ON THE LINE, under its full address (`SAVING_PREFIX`, state `left`), until that
   * wiki's records stand and its own port takes the journal up. By the saving tiddler: the wiki and title each names.
   */
  const leftAt = new Map<string, { readonly wiki: string; readonly title: string }>();
  const showLeft = (): void => {
    const waits = new Map((closed ? [] : options.left?.read() ?? []).filter(({ wiki }) => wiki !== options.here && beside.get(wiki)?.status !== "open")
      .map((each) => [SAVING_PREFIX + addressIn(each.wiki, each.title), each] as const));
    for (const at of [...leftAt.keys()]) if (!waits.has(at)) { leftAt.delete(at); if (face.getTiddler(at)?.fields["state"] === "left") face.deleteTiddler(at); }
    for (const [at, { wiki, title, refused }] of waits) {
      if (leftAt.has(at)) continue;
      leftAt.set(at, { wiki, title });
      face.addTiddler(new tw.Tiddler({ title: at, "saving-title": addressIn(wiki, title), state: "left", ...(refused === undefined ? {} : { code: refused }) }));
    }
  };
  /** A person lets a left edit go from the line. */
  const onLeft = (changes: Record<string, unknown>): void => {
    for (const [at, { wiki, title }] of [...leftAt]) if (Object.hasOwn(changes, at) && face.getTiddler(at)?.fields["ask"] === "let-go") { options.left?.drop(wiki, title); showLeft(); }
  };
  face.addEventListener("change", onLeft as never);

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
      // The page's one saving line reads the face's store, so this wiki's unanswered writes show there under their full address.
      saving: { wiki: face as unknown as GlassWiki, named: (title) => addressIn(entry.word, title) } });
    entry.adaptor = adaptor;
    // What a hand wrote before this port stood: the store says each change once more, and the port carries it from here.
    entry.hearEarly?.();
    for (const title of entry.early) entry.wiki.enqueueTiddlerEvent(title);
    entry.early.clear();
    // The store answers for the canon marks its port heard; they rest beside its records.
    seatLayerAnswers(entry.wiki, adaptor);
    (entry.wiki as { canonHidden?: (title: string) => string[] }).canonHidden = adaptor.canonHidden;
    // THIS WIKI'S OWN DOOR: a call pressed inside its frame (`<$action-call>` under `<$lar-wiki>`) leaves on this wiki's port, and
    // a kāpae raised here hides the title in this wiki. A refusal throws the island's own code, as the face's call door does.
    (entry.wiki as { raiseKapae?: Adaptor["raiseKapae"] }).raiseKapae = adaptor.raiseKapae;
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
      if (first) { openStory(entry); show(entry); showLeft(); }   // the port sends what waited in a microtask of its own, after this
      lay(entry);
      options.moved?.(entry, "landed");
    }));
    entry.stops.push(adaptor.onRefused((refused) => {
      if (refused.kept) { face.deleteTiddler(`$:/temp/lares/alert/wiki/${entry.word}/${refused.title}`); return; }
      if (refused.shut) { entry.status = "shut"; entry.why = refused.reason; show(entry); return; }
      alert(entry.word, refused.title, `The wiki ''${entry.word}'' turned down the change to <$text text="${refused.title.replace(/"/g, "&quot;")}"/> (${refused.reason}). Your words still stand in this page.${FOOT_LINE}`);
    }));
    // Only a record of the wiki's own moves its bundle: a shadow change from the face beneath (`beside-store.ts`) does not.
    const onChange = (changes: Record<string, { normal?: boolean } | null | undefined>): void => {
      if (entry.status === "open" && Object.values(changes).some((mark) => mark?.normal)) lay(entry);
      options.moved?.(entry, "changed");
    };
    entry.wiki.addEventListener("change", onChange);
    entry.stops.push(() => entry.wiki.removeEventListener("change", onChange));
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
    const store = makeBesideStore<PageStore>(tw);
    const entry: Entry = { word, wiki: store.wiki, rank, status: "opening", why: "", laid: "", wantsReload: "", store, adaptor: null, early: new Set(), hearEarly: null, stops: [] };
    beside.set(word, entry);
    // The vessel may take a while to wake the wiki, and no port hears its store until then.
    const onEarly = (changes: Record<string, { normal?: boolean } | null | undefined>): void => {
      for (const [title, mark] of Object.entries(changes)) if (mark?.normal && !glassLocalTitle(title)) entry.early.add(title);
    };
    entry.wiki.addEventListener("change", onEarly);
    entry.hearEarly = () => { entry.hearEarly = null; entry.wiki.removeEventListener("change", onEarly); };
    show(entry); showList();
    options.moved?.(entry, "opened");
    void Promise.resolve(options.wake ? options.wake(word) : null).then((refused) => {
      if (!beside.has(word) || beside.get(word) !== entry) return;
      if (refused !== null) { entry.status = "shut"; entry.why = refused; show(entry); return; }
      seatPort(entry);
    }, (error: unknown) => {
      if (beside.get(word) !== entry) return;
      entry.status = "shut"; entry.why = error instanceof Error ? error.message : String(error); show(entry);
    });
    return entry;
  };

  /** Let a wiki go: its port closes, its store leaves, and what the page showed of it clears. The herm beneath stays. */
  const close = (word: string): boolean => {
    const entry = beside.get(word);
    if (!entry) return false;
    beside.delete(word);
    for (const stop of entry.stops) stop();
    entry.hearEarly?.();
    entry.adaptor?.close();
    unlay(entry);
    entry.store.close();
    face.deleteTiddler(wikiStateTitle(word));
    showList();
    showLeft();
    options.moved?.(entry, "closed");
    options.released?.(word);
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
    for (const title of Object.keys(changes)) {
      if (!title.startsWith(SKIN_PREFIX) || !title.endsWith(PIN_SUFFIX)) continue;
      const word = title.slice(SKIN_PREFIX.length, -PIN_SUFFIX.length);
      if (pinned(word)) open(word, "pinned"); else if (beside.get(word)?.rank === "pinned") close(word);
    }
  };
  face.addEventListener("change", onPin as never);

  const wikis = {
    here: options.here,
    /** The wiki word an address names (`lar://camp/`, `lar://camp/#Room%204`, or the bare word), or null. */
    wordOf: (address: string): string | null => placeOfAddress(address)?.word ?? null,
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
    /** Every title that stands only in this page, per wiki beside: a write no island has answered yet, one made
     *  before the wiki's port stood, or words an island refused. */
    unkept: (): string[] => [...beside.values()].flatMap((entry) => [...new Set([...entry.early, ...(entry.adaptor?.waitingTitles() ?? []), ...(entry.adaptor?.unkeptDrafts() ?? [])])].map((title) => addressIn(entry.word, title))),
    /** Close every wiki beside the face (the page's own close). */
    close(): void { closed = true; face.removeEventListener("change", onSkin as never); face.removeEventListener("change", onLeft as never); face.removeEventListener("change", onPin as never); for (const word of [...beside.keys()]) close(word); showLeft(); },
  };

  // THE ROUTE DOOR: `lar-navigate` asks it wherever a link names another wiki.
  const lares = (tw.lares ??= {});
  const prior = lares["serviceDoor"] as ServiceDoor | undefined;
  const door: ServiceDoor = {
    ask(kind, args, settle) {
      if (kind !== "route" || args["action"] !== "open") { if (prior) prior.ask(kind, args, settle); else settle("page-action-unavailable"); return; }
      const place = placeOfAddress(args["address"] ?? "");
      if (place === null) { if (prior) prior.ask(kind, args, settle); else settle("no wiki this page can open answers to that address"); return; }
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
  const wordIn = (event: { param?: string }): string | null => placeOfAddress(String(event.param ?? ""))?.word ?? null;
  tw.rootWidget?.addEventListener("tm-lar-wiki-pin", (event) => { const word = wordIn(event); if (word !== null) wikis.pin(word); return false; });
  tw.rootWidget?.addEventListener("tm-lar-wiki-open", (event) => { const word = wordIn(event); if (word !== null) open(word); return false; });
  tw.rootWidget?.addEventListener("tm-lar-wiki-unpin", (event) => { const word = wordIn(event); if (word !== null) wikis.unpin(word); return false; });
  lares["serviceDoor"] = door;
  lares["wikis"] = wikis;
  showList(); showLeft();
  for (const title of face.filterTiddlers(`[all[tiddlers]prefix[${SKIN_PREFIX}]suffix[${PIN_SUFFIX}]]`)) onPin({ [title]: true });
  return wikis;
}

export type WikisBeside = ReturnType<typeof standWikisBeside>;
