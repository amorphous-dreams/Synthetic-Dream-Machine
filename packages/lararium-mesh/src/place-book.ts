/**
 * place-book: every place holds a book, and one walk reads them all.
 *
 *   place   a document that holds a book: a face's daemon wiki, a device's herm, a realm, a wiki
 *   edge    one page of a book, titled by the id of the document it points to, with the holder's word in its text
 *   walk    open the book, find the word, hop to the document it names
 *
 * A THING GOES BY ITS DOCUMENT'S OWN ID. Whoever makes a thing makes its document once, by chance, and that id serves everywhere: in
 * an address, as a page's title, as a folder's mark. The id holds no word, so no rename moves it and no word opens another thing.
 *
 * WHOSE BOOK DECIDES WHAT A WORD MEANS. In my own book a word serves as my pet name; in a place's book it serves as the handle that
 * place offers. One kind of edge carries both, and the walk asks the one book it stands in, never another on its behalf.
 *
 * An edge's page may carry more:
 *   made-as    the word at its making, never turned: two edges made as one word tell of one wish, made on two devices apart
 *   room       the circle this bag serves, where it differs from the holder's own
 *   joined-to  the id whose bag took this one in; the older id goes on leading there
 *
 * MADE TWICE, ONE THING. Two devices of one holder that each make "camp" write two pages. `settleTwins` lets the id that sorts first
 * go on, so every device settles alike whoever hears first, and no clock decides. A thing renamed onto a word began as something else,
 * and a room shared with somebody serves another circle: neither joins.
 *
 * The walk's shape comes from Onomancy (Ink & Switch): an edge holds an id and never a name, a book that has not come differs from a
 * name nobody wrote, and what a page says beside its id never changes where a walk lands.
 *
 * Isomorphic: no node: imports, no DOM, no clock.
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { parseAutomergeUrl, stringifyAutomergeUrl, type AutomergeUrl, type BinaryDocumentId, type DocHandle } from "@automerge/automerge-repo";
import type { LarDoc } from "./base-doc.js";
import { base32Encode } from "./crypto.js";
import { mergeRecord, type MutableLarTiddlerRecord } from "./automerge-doc-store/merge.js";
import { storedRecord } from "./stored-record.js";
import { ownEntry, plainRecordOrNull, storedDeleted } from "./stored-value.js";
import { VerbRefusal } from "./verb-refusal.js";

const LETTERS = "abcdefghijklmnopqrstuvwxyz234567", MARK = "id-", AUTHORITY = "place-book";
/** The names book: one page per id (`lar-book`). */
export const NAMES_BOOK = "$:/lares/names/";

/** A document's id in small letters, one word in every slot: `id-`, then its bytes, five bits a letter. */
export const idOfUrl = (url: AutomergeUrl): string => MARK + base32Encode(parseAutomergeUrl(url).binaryDocumentId);

/** The document an id names, or null where the word spells none. Only the one spelling of an id reads. */
export function urlOfId(id: string): AutomergeUrl | null {
  if (!/^id-[a-z2-7]+$/.test(id)) return null;
  const bytes: number[] = [];
  let held = 0, bits = 0;
  for (const letter of id.slice(MARK.length)) {
    held = (held << 5) | LETTERS.indexOf(letter);
    if ((bits += 5) >= 8) bytes.push((held >> (bits -= 8)) & 255);
    held &= (1 << bits) - 1;
  }
  if (bytes.length !== 32 && bytes.length !== 16) return null;
  const url = stringifyAutomergeUrl({ documentId: Uint8Array.from(bytes) as BinaryDocumentId });
  return idOfUrl(url) === id ? url : null;
}

/** One edge, as its book writes it. */
export interface HolderLink {
  readonly id: string; readonly word: string;
  readonly madeAs?: string; readonly room?: string; readonly joinedTo?: string;
  readonly fields: Readonly<Record<string, unknown>>;
}
type Book = Pick<DocHandle<LarDoc>, "change" | "doc">;

const said = (value: unknown): string | undefined => typeof value === "string" && value !== "" ? value : undefined;

/** Every edge of a book, in id order. A page titled by anything but a document's id (a person's signing id) points nowhere and reads elsewhere. */
export function linksOf(book: LarDoc | null | undefined): readonly HolderLink[] {
  const links: HolderLink[] = [];
  for (const title of Object.keys(book?.tiddlers ?? {}).filter((one) => one.startsWith(NAMES_BOOK)).sort()) {
    const id = title.slice(NAMES_BOOK.length), stored = ownEntry(book!.tiddlers, title);
    const fields = storedDeleted(stored) || urlOfId(id) === null ? null : plainRecordOrNull(stored)?.tiddler, word = said(fields?.["text"]);
    if (!fields || !word) continue;
    const madeAs = said(fields["made-as"]), room = said(fields["room"]), joinedTo = said(fields["joined-to"]);
    links.push({ id, word, ...(madeAs ? { madeAs } : {}), ...(room ? { room } : {}), ...(joinedTo ? { joinedTo } : {}), fields });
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

/** Where a walk lands, or the step it stopped at and why. `ids` names what to ask for, or what to choose between. */
export type Walked =
  | { readonly at: string }
  | { readonly stopped: "no-such-name" | "not-here-yet" | "several"; readonly step: number; readonly ids: readonly string[] };

/**
 * Walk from one place, a word at a time. `open` answers a document that rests here, or null. A word that spells an id points by
 * itself. Each other word gets asked of the one book the walk stands in; a miss there ends the walk, and no other book answers for it.
 */
export function walk(open: (id: string) => LarDoc | null | undefined, start: string, words: readonly string[]): Walked {
  let at = start;
  for (const [step, word] of words.entries()) {
    if (urlOfId(word) !== null) { at = word; continue; }
    const book = open(at);
    if (!book) return { stopped: "not-here-yet", step, ids: [at] };
    const ids = readWord(linksOf(book), word).map((link) => link.id);
    if (ids.length !== 1) return { stopped: ids.length ? "several" : "no-such-name", step, ids };
    at = ids[0]!;
  }
  return { at };
}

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
export const nameThing = (book: Book, thing: { readonly url: AutomergeUrl; readonly word: string; readonly room?: string }): Promise<boolean> =>
  turnPage(book, idOfUrl(thing.url), { text: thing.word, "made-as": thing.word, ...(thing.room ? { room: thing.room } : {}) });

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
