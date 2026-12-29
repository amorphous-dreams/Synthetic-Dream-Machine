/**
 * beside-store — the titles the face's store alone answers, under every wiki the page shows (`wiki-view.ts`).
 *
 * `$:/lares/names/<key>`, a draft of one, and `$:/status/UserName` answer from the face's store, present or absent, so a key
 * draws as the reader's name in a wiki shown beside. No list of that wiki names them. A book entry written under it lands in the
 * face's book; `$:/status/UserName` takes no write from there; a port's adaptor neither sends nor lands any of them.
 */

interface StoreTiddler { fields: Record<string, unknown> }
type Each = (tiddler: StoreTiddler, title: string) => void;
type ChangeMark = { deleted?: boolean; modified?: boolean; shadow?: boolean; normal?: boolean } | null | undefined;

const USER_NAME = "$:/status/UserName";
/** One entry of the reader's name book, or a draft of one (its title carries the entry's). */
const BOOK_TITLE = /^(?:Draft of ')?\$:\/lares\/names\//;
/** A title the face's store alone answers: the reader's book and the worn face's key. */
export const isReaderTitle = (title: string): boolean => title === USER_NAME || BOOK_TITLE.test(title);

/** The part of a `$tw.Wiki` a wiki's shadow bundle reads and lays (`shadow-bundle.ts`). */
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
