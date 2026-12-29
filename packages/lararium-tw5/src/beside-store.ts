/**
 * beside-store — a wiki that stands beside the face holds a store of its own under the face's widget tree.
 *
 * The page runs ONE DreamDOM Engine, and that engine's store belongs to the worn face's wiki. A wiki pinned beside it
 * speaks local titles (`[[Room 4]]`, `{{Room 4}}`, `[tag[npc]]`), and a blank address reads THAT wiki, so its records cannot rest
 * in the face's store. TiddlyWiki already carries the answer: a widget hands its `wiki` to every child (`widget.js`), so a second
 * `$tw.Wiki` under one subtree turns every link, transclusion, filter and `$:/` read at once. This module makes that second
 * store and gives it the one thing a bare `new $tw.Wiki()` lacks: the face's shadows beneath (the view and edit templates, the
 * macros, every plugin's templates), so the templates of the vendored TW5 core paint its pages.
 *
 * HOW THE SHADOWS REACH IT. The core keeps a store's shadows in its own closure and reads them through seven of its functions
 * (`getTiddler`, `isShadowTiddler`, `getShadowSource`, `allShadowTitles`, `eachShadow`, `eachTiddlerPlusShadows`,
 * `eachShadowPlusTiddlers`). This store answers those seven from the face's store wherever it holds no record of its own, so
 * no plugin gets parsed twice and a shadow that lands in the face later (a bundle, a palette) stands here at once. A title the
 * face shadows reads as the face shows it, the face's own override included, so the wiki beside wears the face's chrome. A
 * title the face holds only as an ordinary page never crosses: the two wikis share templates and no pages.
 *
 * `tiddlerExists` stays the core's own (real records alone), so the record port adaptor seated on this store counts only the
 * wiki's own records, exactly as it does on the face's store.
 *
 * THE READER'S OWN NAMES REACH IT BY TITLE, AND NEVER REST IN IT (`isReaderTitle`): `$:/lares/names/<key>`, a draft of one,
 * and `$:/status/UserName` answer from the face's store, present or absent, so a key draws as the reader's name there. No list
 * of this wiki names them. A book entry written under this wiki lands in the face's book; `$:/status/UserName` takes no write
 * from here; the port's adaptor neither sends nor lands any of them.
 *
 * DAM: no clock; one listener on the face's store, removed by `close`.
 */

interface StoreTiddler { fields: Record<string, unknown> }
type Each = (tiddler: StoreTiddler, title: string) => void;
type ChangeMark = { deleted?: boolean; modified?: boolean; shadow?: boolean; normal?: boolean } | null | undefined;

const USER_NAME = "$:/status/UserName";
/** One entry of the reader's name book, or a draft of one (its title carries the entry's). */
const BOOK_TITLE = /^(?:Draft of ')?\$:\/lares\/names\//;
/** A title the face's store alone answers: the reader's book and the worn face's key. */
export const isReaderTitle = (title: string): boolean => title === USER_NAME || BOOK_TITLE.test(title);

/** The part of a `$tw.Wiki` this module reads and answers. */
export interface StockWiki {
  getTiddler(title: string): StoreTiddler | undefined;
  tiddlerExists(title: string): boolean;
  addTiddler(tiddler: StoreTiddler): void;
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
  addEventListener(type: "change", listener: (changes: Record<string, ChangeMark>) => void): void;
  removeEventListener(type: "change", listener: (changes: Record<string, ChangeMark>) => void): void;
}
export interface BesideTw<W extends StockWiki = StockWiki> {
  wiki: W;
  Wiki: new () => W;
  modules: { applyMethods(type: string): Record<string, unknown> };
}

/** Make a store for one wiki beside the face: its own records under local titles, the face's shadows beneath. */
export function makeBesideStore<W extends StockWiki = StockWiki>(tw: BesideTw<W>): { readonly wiki: W; close(): void } {
  const face = tw.wiki;
  const store = new tw.Wiki();
  const own = store.getTiddler.bind(store);
  const real = (title: string): boolean => store.tiddlerExists(title);
  store.getTiddler = (title) => title && isReaderTitle(title) ? face.getTiddler(title) : own(title) ?? (title && face.isShadowTiddler(title) ? face.getTiddler(title) : undefined);
  const add = store.addTiddler.bind(store), drop = store.deleteTiddler.bind(store);
  store.addTiddler = (tiddler) => {
    const title = String(tiddler.fields?.["title"] ?? "");
    if (!isReaderTitle(title)) add(tiddler);
    else if (title !== USER_NAME) face.addTiddler(tiddler);
  };
  store.deleteTiddler = (title) => {
    if (!isReaderTitle(title)) drop(title);
    else if (title !== USER_NAME) face.deleteTiddler(title);
  };
  store.isShadowTiddler = (title) => face.isShadowTiddler(title);
  store.getShadowSource = (title) => face.getShadowSource(title);
  store.allShadowTitles = () => face.allShadowTitles();
  store.eachShadow = (callback) => { for (const title of face.allShadowTitles()) callback(store.getTiddler(title)!, title); };
  store.eachTiddlerPlusShadows = (callback) => {
    store.each(callback);
    for (const title of face.allShadowTitles()) if (!real(title)) callback(face.getTiddler(title)!, title);
  };
  store.eachShadowPlusTiddlers = (callback) => {
    store.eachShadow(callback);
    store.each((tiddler, title) => { if (!face.isShadowTiddler(title)) callback(tiddler, title); });
  };
  // A SHADOW THAT MOVES IN THE FACE MOVES HERE: the store reads it at once, so its caches and indexes let go and its own change
  // event tells every widget under it. A title this wiki holds a record of shows no change, since its own record still answers.
  const indexers = Object.keys(tw.modules.applyMethods("indexer"));
  const onFace = (changes: Record<string, ChangeMark>): void => {
    // A reader's title crosses as a shadow change, which no port carries.
    const read = Object.keys(changes).filter(isReaderTitle);
    for (const title of read) { store.clearCache(title); store.enqueueTiddlerEvent(title, !face.tiddlerExists(title), true); }
    if (read.length > 0) store.clearGlobalCache();
    const moved = Object.keys(changes).filter((title) => !isReaderTitle(title) && !real(title) && (changes[title]?.shadow === true || face.isShadowTiddler(title)));
    if (moved.length === 0) return;
    for (const name of indexers) store.getIndexer(name)?.rebuild();
    store.clearGlobalCache();
    for (const title of moved) { store.clearCache(title); store.enqueueTiddlerEvent(title, !face.isShadowTiddler(title), true); }
  };
  face.addEventListener("change", onFace);
  return { wiki: store, close: () => face.removeEventListener("change", onFace) };
}
