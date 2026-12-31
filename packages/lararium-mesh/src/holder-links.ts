/**
 * holder-links: whoever holds a thing names it, and the thing knows none of its names.
 *
 * A bag or a wiki gets its id once, by chance, at its making. The id holds no word, so no rename moves it and no word opens another
 * thing's document. The word rests with whoever uses it, on a page of the holder's own daemon wiki: the names book, one page per id,
 * where the names of people rest already. That layer's address computes from the face's private name, so every device of the face
 * finds the book with no pointer kept, and its pages travel, merge and reach the disk as pages do.
 *
 *   text       what this holder calls the thing
 *   opens      the address of its document
 *   made-as    the word at its making, never turned: two pages made as one word tell of one wish, made on two devices apart
 *   room       the circle this bag serves, where it differs from the holder's own
 *   joined-to  the id whose bag took this one in; the older id goes on leading there
 *
 * MADE TWICE, ONE THING. Two devices of one holder that each make "camp" write two pages. `settleTwins` lets the id that sorts first
 * go on, so every device settles alike whoever hears first, and no clock decides. A thing renamed onto a word began as something else,
 * and a room shared with somebody serves another circle: neither joins.
 *
 * Isomorphic: no node: imports, no DOM, no clock.
 * Meme: lar:///ha.ka.ba/lararium/mesh/holder-links
 */
import type { DocHandle } from "@automerge/automerge-repo";
import type { LarDoc } from "./base-doc.js";
import { mergeRecord, type MutableLarTiddlerRecord } from "./automerge-doc-store/merge.js";
import { defaultCryptoProvider, type RandomProvider } from "./crypto.js";
import { storedRecord } from "./stored-record.js";
import { ownEntry, plainRecordOrNull, storedDeleted } from "./stored-value.js";
import { VerbRefusal } from "./verb-refusal.js";

const LETTERS = "abcdefghijklmnopqrstuvwxyz234567", ID_LENGTH = 26, AUTHORITY = "holder-link";
/** The names book: one page per id (`lar-book`). */
export const NAMES_BOOK = "$:/lares/names/";

/** A thing's id: 26 letters by chance, opening on a letter, one word in every slot, folder and title. */
export function mintThingId(random: Pick<RandomProvider, "getRandomValues"> = defaultCryptoProvider): string {
  for (;;) {
    const id = Array.from(random.getRandomValues(new Uint8Array(ID_LENGTH)), (byte) => LETTERS[byte & 31]!).join("");
    if (/^[a-z]/.test(id)) return id;
  }
}

/** One thing as its holder's book names it. */
export interface HolderLink {
  readonly id: string; readonly url: string; readonly word: string;
  readonly madeAs?: string; readonly room?: string; readonly joinedTo?: string;
  readonly fields: Readonly<Record<string, unknown>>;
}
type Book = Pick<DocHandle<LarDoc>, "change" | "doc">;

const said = (value: unknown): string | undefined => typeof value === "string" && value !== "" ? value : undefined;

/** Every thing a book opens, in id order; a page that names a person opens nothing and reads elsewhere. */
export function linksOf(book: LarDoc | null | undefined): readonly HolderLink[] {
  const links: HolderLink[] = [];
  for (const title of Object.keys(book?.tiddlers ?? {}).filter((title) => title.startsWith(NAMES_BOOK)).sort()) {
    const stored = ownEntry(book!.tiddlers, title), fields = storedDeleted(stored) ? null : plainRecordOrNull(stored)?.tiddler;
    const url = said(fields?.["opens"]);
    const word = said(fields?.["text"]);
    if (!fields || !url || !word) continue;
    const id = title.slice(NAMES_BOOK.length), madeAs = said(fields["made-as"]), room = said(fields["room"]), joinedTo = said(fields["joined-to"]);
    links.push({ id, url, word, ...(madeAs ? { madeAs } : {}), ...(room ? { room } : {}), ...(joinedTo ? { joinedTo } : {}), fields });
  }
  return links;
}

/** The thing an id leads to: itself, or the one that took it in, however many joins lie between. A join always leads to a smaller id. */
export function livingLink(links: readonly HolderLink[], id: string): HolderLink | null {
  const link = links.find((l) => l.id === id);
  if (!link) return null;
  return link.joinedTo !== undefined && link.joinedTo < id ? livingLink(links, link.joinedTo) : link;
}

/** Every thing this holder calls `word`: one as a rule, more where two things wear it, none where nothing does. */
export const readWord = (links: readonly HolderLink[], word: string): readonly HolderLink[] => links.filter((l) => l.joinedTo === undefined && l.word === word);

/** Write some fields of one page, each by itself, so two devices that turn two fields apart keep both. */
async function turnPage(book: Book, id: string, fields: Readonly<Record<string, string>>): Promise<boolean> {
  const title = NAMES_BOOK + id, stored = ownEntry(book.doc()?.tiddlers, title), held = storedDeleted(stored) ? null : plainRecordOrNull(stored);
  if (held && Object.entries(fields).every(([field, value]) => held.tiddler[field] === value)) return false;
  const page = { tiddler: { ...held?.tiddler, ...fields, title }, meta: { authority: AUTHORITY } };
  await book.change((doc) => {
    const standing = held ? ownEntry(doc.tiddlers, title) : undefined;
    if (standing) mergeRecord(standing as unknown as MutableLarTiddlerRecord, page, true); else doc.tiddlers[title] = storedRecord(page);
  });
  return true;
}

/** Name a thing at its making. */
export const nameThing = (book: Book, thing: { readonly id: string; readonly word: string; readonly url: string; readonly room?: string }): Promise<boolean> =>
  turnPage(book, thing.id, { text: thing.word, opens: thing.url, "made-as": thing.word, ...(thing.room ? { room: thing.room } : {}) });

/** Call a thing by another word. Its id, its document and every address that names it stand. */
export async function renameThing(book: Book, id: string, word: string): Promise<boolean> {
  const link = livingLink(linksOf(book.doc()), id);
  if (!link) throw new VerbRefusal("thing-unheld", `this book names nothing under ${id}`);
  return turnPage(book, link.id, { text: word });
}

/**
 * Settle each word one holder made on two devices apart, and answer the joins it wrote. The id that sorts first goes on; the caller
 * joins each layer of `from` into the same layer of `into` (`joinLayer`), and again whenever a late word reaches `from`.
 */
export async function settleTwins(book: Book): Promise<readonly { readonly into: string; readonly from: string }[]> {
  const wishes = new Map<string, HolderLink[]>();
  for (const link of linksOf(book.doc())) {
    if (link.joinedTo !== undefined || link.madeAs === undefined || link.word !== link.madeAs) continue;
    const wish = JSON.stringify([link.madeAs, link.room ?? null]);
    wishes.set(wish, [...(wishes.get(wish) ?? []), link]);
  }
  const joins = [...wishes.values()].flatMap(([first, ...rest]) => rest.map((from) => ({ into: first!.id, from })));
  for (const { into, from } of joins) await turnPage(book, from.id, { "joined-to": into });
  return joins.map(({ into, from }) => ({ into, from: from.id }));
}
