/**
 * wiki-view — ONE PAGE, ONE STORE: another wiki's tiddlers rest in the face's store under their full address, and a view that holds
 * no record reads them by the titles their own wiki speaks.
 *
 * `Room 4` of `camp` rests as `lar://camp/#Room%204`. The fields that hold titles (`TITLE_FIELDS`) take the same turn, so a far
 * tiddler tagged `$:/tags/ViewTemplate` never dresses the reader's page. A body rests as its hand wrote it: a list that sweeps the wiki
 * and a title computed while drawing admit no translation, and the view needs none.
 *
 * THE VIEW comes from the core's own `$tw.Wiki`, so every method, cache and indexer of TiddlyWiki stands in it, keyed to it alone. Its store
 * functions answer from the face: the reader's book first (`isReaderTitle`), then the far wiki's own record, then the face's shadows.
 * An ordinary page of the face never crosses.
 *
 * THE READER'S LISTS PASS A FAR PAGE BY. TiddlyWiki asks one word before it lists a page as the reader's own (`isSystemTiddler`): All,
 * Recent, Missing, Orphans, the tag manager, search and the link index each ask it. An address answers there as a system title does, and the
 * `is[system]` filter counts it in neither half (`modules/is-system.ts`). A WIKI SAVED WHOLE LEAVES IT OUT: every save of the wiki as one file
 * renders through the face with the core's own `publishFilter`, which here passes far pages by.
 *
 * A READ IN THE TURN OF A WRITE reads the write: the view looks at its own records' identity before any cache or index answers
 * (`settle`), and lets go of what moved. The face's global cache holds the walk, so TiddlyWiki itself says when to walk again.
 *
 * DAM: no clock; one hearer on the face's change event, removed by `close`.
 */
import { isPlaceWiki } from "@lararium/mesh/wiki-recipe";
import { addressIn, isFarPage, SWITCHER_STATE_TITLE, userIdField } from "./beside-scope.js";

interface Tid { readonly fields: Record<string, unknown> }
type Each = (tiddler: Tid, title: string) => void;
type Mark = { deleted?: boolean; modified?: boolean; shadow?: boolean; normal?: boolean } | null | undefined;
type Changes = Record<string, Mark>;

/** One entry of the reader's name book, or a draft of one (its title carries the entry's). */
const BOOK_TITLE = /^(?:Draft of ')?\$:\/lares\/names\//;
/**
 * A title no record of a wiki beside answers: the reader's book, which the face's store holds for every wiki the page shows, and whom the
 * reader signs as, which reads another id in each (`signerIn`). No list of a wiki beside names them; a book entry written under one lands
 * in the face's book; `$:/status/UserName` takes no write from there; a port's adaptor neither sends nor lands any of them.
 */
export const isReaderTitle = (title: string): boolean => title === USER_NAME || BOOK_TITLE.test(title);

/** The part of a `$tw.Wiki` a wiki's shadow bundle reads and lays (`shadow-bundle.ts`). */
export interface StockWiki {
  getTiddler(title: string): Tid | undefined;
  tiddlerExists(title: string): boolean;
  addTiddler(tiddler: Tid): void;
  deleteTiddler(title: string): void;
  isShadowTiddler(title: string): boolean;
  getShadowSource(title: string): string | null;
  allShadowTitles(): string[];
  each(callback: Each): void;
  eachShadow(callback: Each): void;
  eachTiddlerPlusShadows(callback: Each): void;
  eachShadowPlusTiddlers(callback: Each): void;
  getIndexer(name: string): { rebuild(): void } | null;
  clearCache(title: string | null): void;
  clearGlobalCache(): void;
  enqueueTiddlerEvent(title: string, isDeleted?: boolean, isShadow?: boolean): void;
  addEventListener(type: "change", listener: (changes: Record<string, Mark>) => void): void;
  removeEventListener(type: "change", listener: (changes: Record<string, Mark>) => void): void;
}

/** The part of a `$tw.Wiki` the view reads and answers. */
export interface ViewedWiki {
  getTiddler(title: string): Tid | undefined;
  tiddlerExists(title: string): boolean;
  addTiddler(tiddler: unknown): void;
  getModificationFields(): Record<string, unknown>;
  generateDraftTitle(title: string): string;
  deleteTiddler(title: string): void;
  allTitles(): string[];
  each(callback: Each): void;
  isShadowTiddler(title: string): boolean;
  isSystemTiddler(title: string): boolean;
  relinkTiddler?(from: string, to: string, options?: unknown): void;
  /** Seated by the far writes: whether the links to the far page at this address wait for its new name to land. `turn` turns them. */
  linksWait?(address: string, turn: () => void): boolean;
  underWay?(title: string): boolean;
  findDraft(address: string): string | undefined;
  /** Whose trail this reader writes on here: the id a wiki beside signs by, and in a place's wiki the one from home (`speaksFrom`). The face's own wiki seats none. */
  speaksAs?(): string;
  /** Seated by the first view: whether a title rests here for another wiki. */
  restsForAnotherWiki?(title: string): boolean;
  renderTiddler(type: string, title: string, options?: RenderOptions): string;
  getShadowSource(title: string): string | null;
  allShadowTitles(): string[];
  eachShadow(callback: Each): void;
  eachTiddlerPlusShadows(callback: Each): void;
  eachShadowPlusTiddlers(callback: Each): void;
  getIndexer(name: string): { rebuild(): void } | null;
  getGlobalCache<T>(name: string, make: () => T): T;
  getCacheForTiddler<T>(title: string, name: string, make: () => T): T;
  clearCache(title: string | null): void;
  clearGlobalCache(): void;
  enqueueTiddlerEvent(title: string, isDeleted?: boolean, isShadow?: boolean): void;
  addEventListener(type: "change", listener: (changes: Changes) => void): void;
  removeEventListener(type: "change", listener: (changes: Changes) => void): void;
}
export interface ViewTw<W extends ViewedWiki = ViewedWiki> {
  wiki: W;
  Wiki: new () => W;
  Tiddler: new (...fields: Array<Record<string, unknown>>) => Tid;
  modules: { applyMethods(type: string): Record<string, unknown> };
  /** TiddlyWiki's own words, drawn over the store it names. */
  language?: { wiki: unknown };
}

const USER_NAME = "$:/status/UserName";
const textOf = (tiddler: Tid | undefined): string => String(tiddler?.fields["text"] ?? "");
/** Whom the worn face signs as in the wiki `word`, off the vessel's word in the face's store; blank where it signs nobody. */
export const signerIn = (face: Pick<ViewedWiki, "getTiddler">, word: string): string => String(face.getTiddler(SWITCHER_STATE_TITLE)?.fields[userIdField(word)] ?? "");
/** The fields whose value names tiddlers, one title or a list of them. */
export const TITLE_FIELDS = ["title", "tags", "list", "list-before", "list-after", "draft.of", "draft.title", "forward-to"] as const;
/** A far plugin rests as data: TiddlyWiki unpacks what `plugin-type` names, and the face unpacks its own alone. */
const PLUGIN = "plugin-type", HELD_PLUGIN = "far-plugin-type";
const FAR = /^lar:\/\/([^/]+)\//;

/** The title a wiki's own page bears under its address; the inverse of `addressIn`. A title that names no page of that wiki stays as it reads. */
const titleAt = (word: string, address: string): string => {
  if (!address.startsWith(`lar://${word}/`)) return address;
  const rest = address.slice(`lar://${word}/`.length);
  return rest.startsWith("#") ? decodeURIComponent(rest.slice(1)) : `lar:///${rest}`;
};
const turned = (fields: Readonly<Record<string, unknown>>, turn: (title: string) => string): Record<string, unknown> => {
  const out: Record<string, unknown> = { ...fields };
  for (const name of TITLE_FIELDS) {
    const value = out[name];
    // A blank `list-before` puts a tiddler first: it names no title.
    if (typeof value === "string" && value !== "") out[name] = turn(value);
    else if (Array.isArray(value)) out[name] = value.map((title) => turn(String(title)));
  }
  return out;
};
const renamed = (fields: Record<string, unknown>, from: string, to: string): Record<string, unknown> => {
  if (from in fields) { fields[to] = fields[from]; delete fields[from]; }
  return fields;
};
/** A far wiki's tiddler as it rests in the page's one store. */
export const atItsAddress = (word: string, fields: Readonly<Record<string, unknown>>): Record<string, unknown> => renamed(turned(fields, (title) => isFarPage(title) ? title : addressIn(word, title)), PLUGIN, HELD_PLUGIN);
/** The same tiddler as its own wiki speaks it. */
export const asItsWikiSays = (word: string, fields: Readonly<Record<string, unknown>>): Record<string, unknown> => renamed(turned(fields, (title) => titleAt(word, title)), HELD_PLUGIN, PLUGIN);

interface RenderOptions { readonly variables?: Readonly<Record<string, unknown>> }
function farPagesPassBy(face: ViewedWiki): void {
  if (face.restsForAnotherWiki) return;
  const asked = face.isSystemTiddler.bind(face), renders = face.renderTiddler.bind(face);
  face.restsForAnotherWiki = isFarPage;
  face.isSystemTiddler = (title) => isFarPage(title) || asked(title);
  face.renderTiddler = (type, title, options) => renders(type, title, { ...options, variables: { ...options?.variables, publishFilter: `${String(options?.variables?.["publishFilter"] ?? "")} -[prefix[lar://]!prefix[lar:///]]` } });
}

type Hear = (title: string, isDeleted?: boolean, isShadow?: boolean) => void;
const HEARERS = new WeakMap<ViewedWiki, Set<Hear>>();
/** Who hears the face's store in the turn it changes. TiddlyWiki tells its `change` listeners a turn later, all of a turn's titles at once. */
function hearersOf(face: ViewedWiki): Set<Hear> {
  let hearers = HEARERS.get(face);
  if (hearers === undefined) {
    HEARERS.set(face, hearers = new Set());
    const all = hearers, told = face.enqueueTiddlerEvent.bind(face);
    face.enqueueTiddlerEvent = (title, isDeleted, isShadow) => { told(title, isDeleted, isShadow); for (const hear of all) hear(title, isDeleted, isShadow); };
  }
  return hearers;
}

/** Read one wiki beside the face through the face's own store. */
export function viewWiki<W extends ViewedWiki = ViewedWiki>(tw: ViewTw<W>, word: string): { readonly wiki: W; close(): void } {
  const face = tw.wiki, view = new tw.Wiki(), at = (title: string): string => addressIn(word, title);
  farPagesPassBy(face);
  /** Every address in the store, by its wiki: one walk for all the views, until a tiddler moves. */
  const mine = (): readonly string[] => face.getGlobalCache("lares-far-pages", () => {
    const words = new Map<string, string[]>();
    for (const title of face.allTitles()) { const of = FAR.exec(title)?.[1]; if (of !== undefined) words.set(of, [...words.get(of) ?? [], title]); }
    return words;
  }).get(word) ?? [];

  const drawn = new WeakMap<Tid, Tid>();
  const own = (title: string): Tid | undefined => {
    const rests = face.getTiddler(at(title));
    if (rests === undefined) return undefined;
    let local = drawn.get(rests);
    if (local === undefined) drawn.set(rests, local = new tw.Tiddler(asItsWikiSays(word, rests.fields)));
    return local;
  };
  // A far record at a reader's title speaks for nothing, in a read or in a list.
  const titles = (): string[] => mine().map((address) => titleAt(word, address)).filter((title) => !isReaderTitle(title));
  const holds = (title: string): boolean => !isReaderTitle(title) && face.tiddlerExists(at(title));

  const indexers = Object.keys(tw.modules.applyMethods("indexer"));
  const stock = { index: view.getIndexer.bind(view), all: view.getGlobalCache.bind(view), one: view.getCacheForTiddler.bind(view), forget: view.clearCache.bind(view), forgetAll: view.clearGlobalCache.bind(view) };
  const letGo = (moved: readonly string[]): void => {
    if (moved.length === 0) return;
    for (const title of moved) stock.forget(title);
    stock.forgetAll();
    for (const name of indexers) stock.index(name)?.rebuild();
  };
  /** The face's own shadows and reader titles that moved since the last look. */
  const beneath = new Set<string>();
  let seen = new Map<string, Tid>(), walked: readonly string[] | null = null;
  /** What moved among this wiki's own records since the last look, told by their identity. */
  const settle = (): void => {
    if (beneath.size > 0) { const moved = [...beneath]; beneath.clear(); letGo(moved); }
    const now = mine();
    if (now === walked && walked.length > 0) return;
    walked = now;
    const next = new Map(now.map((address) => [address, face.getTiddler(address)!] as const));
    const moved = [...new Set([...next.keys(), ...seen.keys()])].filter((address) => next.get(address) !== seen.get(address));
    seen = next;
    letGo(moved.map((address) => titleAt(word, address)));
  };

  let signed: Tid | undefined;
  /** Whom this reader signs as HERE (`userIdOf`), as the vessel's word names it. Where that names nobody the wiki signs nobody: the face's own
   *  id never stands in, since one id in two wikis lets whoever reads both match them. */
  const signature = (): Tid | undefined => {
    const id = signerIn(face, word);
    return id === "" ? signed = undefined : signed?.fields["text"] === id ? signed : signed = new tw.Tiddler({ title: USER_NAME, text: id });
  };
  Object.assign(view, {
    speaksAs: () => isPlaceWiki(word) ? textOf(face.getTiddler(USER_NAME)) : signerIn(face, word),
    getTiddler: (title: string) => !title ? undefined : title === USER_NAME ? signature() : isReaderTitle(title) ? face.getTiddler(title) : own(title) ?? (face.isShadowTiddler(title) ? face.getTiddler(title) : undefined),
    tiddlerExists: holds,
    allTitles: titles,
    each: (callback: Each) => { for (const title of titles()) callback(own(title)!, title); },
    addTiddler: (given: unknown) => {
      const fields = given instanceof tw.Tiddler ? given.fields : given as Record<string, unknown>, title = String(fields["title"] ?? "");
      if (title === "" || title === USER_NAME) return;
      if (isReaderTitle(title)) face.addTiddler(given);
      else face.addTiddler(new tw.Tiddler(atItsAddress(word, fields)));
    },
    deleteTiddler: (title: string) => { if (title !== USER_NAME) face.deleteTiddler(isReaderTitle(title) ? title : at(title)); },
    isShadowTiddler: (title: string) => face.isShadowTiddler(title),
    getShadowSource: (title: string) => face.getShadowSource(title),
    allShadowTitles: () => face.allShadowTitles(),
    eachShadow: (callback: Each) => { for (const title of face.allShadowTitles()) callback(view.getTiddler(title)!, title); },
    eachTiddlerPlusShadows: (callback: Each) => { view.each(callback); for (const title of face.allShadowTitles()) if (!holds(title)) callback(face.getTiddler(title)!, title); },
    eachShadowPlusTiddlers: (callback: Each) => { view.eachShadow(callback); view.each((tiddler, title) => { if (!face.isShadowTiddler(title)) callback(tiddler, title); }); },
    getIndexer: (name: string) => { settle(); return stock.index(name); },
    getGlobalCache: <T>(name: string, make: () => T) => { settle(); return stock.all(name, make); },
    getCacheForTiddler: <T>(title: string, name: string, make: () => T) => { settle(); return stock.one(title, name, make); },
  });

  // A DRAFT'S TITLE NAMES WHO DRAFTS HERE. TiddlyWiki draws that line through one language over the face's store, so it reads this wiki for the draw.
  const mints = view.generateDraftTitle.bind(view), spoken = tw.language;
  if (spoken) view.generateDraftTitle = (title) => { const { wiki } = spoken; spoken.wiki = view; try { return mints(title); } finally { spoken.wiki = wiki; } };

  // LINKS TURN ONCE THE NEW NAME LANDED. Where this wiki renames the page itself, its own Relink runs there, and the turned pages arrive.
  const relinks = view.relinkTiddler?.bind(view);
  if (relinks) view.relinkTiddler = (from, to, options) => { const turn = (): void => relinks(from, to, options); if (face.linksWait?.(at(from), turn) !== true) turn(); };

  // THE FACE SAYS WHAT MOVED BY ADDRESS; the view tells its own widgets by title, in the write's own turn, so its change count rises there as a
  // plain store's does: a port reads that count to tell what it landed from what a hand wrote. A shadow or a reader's title crosses as a shadow change.
  const lead = `lar://${word}/`;
  let speaker = view.speaksAs!();
  const hear: Hear = (title, isDeleted, isShadow) => {
    // Whom the reader signs as here moves with the vessel's word, and in a place's wiki with the face's own id.
    if (title === SWITCHER_STATE_TITLE || title === USER_NAME) {
      const spoke = speaker;
      if ((speaker = view.speaksAs!()) === spoke) return;
      beneath.add(USER_NAME);
      view.enqueueTiddlerEvent(USER_NAME, signature() === undefined, true);
      return;
    }
    if (title.startsWith(lead)) { const local = titleAt(word, title); if (!isReaderTitle(local)) view.enqueueTiddlerEvent(local, isDeleted); return; }
    if (isReaderTitle(title)) isDeleted = !face.tiddlerExists(title);
    else if (!holds(title) && (isShadow === true || face.isShadowTiddler(title))) isDeleted = !face.isShadowTiddler(title);
    else return;
    beneath.add(title);
    view.enqueueTiddlerEvent(title, isDeleted, true);
  };
  const hearers = hearersOf(face);
  hearers.add(hear);
  return { wiki: view, close: () => { hearers.delete(hear); } };
}
