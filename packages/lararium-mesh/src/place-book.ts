/**
 * place-book: every place holds a book, and one walk reads them all.
 *
 *   place   whatever holds a book: a face's daemon wiki, a device's herm, a realm, a wiki
 *   edge    one page of a book, titled by a thing's id: the holder's word in `caption`, what it names in `names`, and `text` free for notes
 *   walk    open the book, find the word, hop to the thing it names
 *
 * A THING OUTLIVES ITS DOCUMENTS. Its id comes by chance, once, at its making (`mintThing`), and holds no word. Each layer's address
 * computes from its maker's private name, that id and the layer's role (`layer-address`). So a page holds an id and a word and no address: it rests
 * on disk in plain text, a founding pours it back, and the same id then leads to documents of the house that stands.
 *
 * WHOSE BOOK DECIDES WHAT A WORD MEANS. In my own book a word serves as my pet name; in a place's book it serves as the handle that
 * place offers. One kind of edge carries both, and the walk asks the one book it stands in, never another on its behalf.
 *
 * LISTING OPENS NOTHING. A realm's book lists things, and each lock says who may read them. So another realm may list a wiki with its page
 * as it stands.
 *
 * A REALM LEADS, AND HAS ITS HOME WIKI (the operator, 1 January 2027: "Realm as controlling entity that #has a stack of affordances"). One
 * page names the realm, and its home wiki goes by that same id and word. So the page answers whoever asks for the realm and whoever asks for
 * the wiki, and a rename moves one word. A wiki gets made IN a realm its maker chooses, keeps a page of its own and answers for no realm.
 *
 * A SHARED BOOK LISTS, AND MY OWN BOOK VOUCHES. A page in a book that others read holds an id, a kind and a word (`listThing`), and nothing
 * else: one maker's id on two such pages would tell a reader of both that one maker stands behind them. Whoever holds a thing keeps the
 * rest on a page of their private book. So no edit of a shared book turns what a thing was found by.
 *
 * A page of a private book also carries:
 *   found-by   the id of the face that made this thing, whose private name finds it. It never changes. It names nobody, yet it stands alike
 *              on everything one face makes, so no list and no share carries it. A face's own page carries the word `face` here
 *   seed       the chance its id digests beside `found-by`: a page that fails to give its id back opens nothing
 *   made-as    the word at its making, until the first rename: two edges made as one word tell of one wish, made on two devices apart
 *   wore       each word it went by before, as a title list: where nothing answers to one any more, it still leads here (`thing-at`)
 *   joined-to  the id that goes on for this one; the older id goes on leading there
 *   joined-by  "holder" where the holder said so; without it a matching word alone gathered them, and nobody's share follows
 *
 * MADE TWICE, ONE THING. Two devices of one holder that each make "camp" write two pages. `settleTwins` (`gather-twins`) gathers
 * both into a third whose id grows from theirs, so every device settles alike whoever hears first, and no clock decides. A renamed thing
 * wears its word by choice, and a realm serves the people who joined it: neither joins.
 *
 * The walk runs in our fork of Onomancy (Ink & Switch, `onomancy-walk`): an edge holds an id and never a name, and a book that has not come
 * differs from a name nobody wrote. This module says what each book answers; the walk decides what follows.
 *
 * THE BOOK READS; ITS WIKI WRITES. Each act answers the page to save, and whoever stands in that wiki saves it by the wiki's own road,
 * where fields merge one by one. So a name takes no second way into a document.
 *
 * Pure: no document, no disk, no DOM, no clock, so it rides in a TiddlyWiki module as it stands.
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { parseTitleList } from "./field-form.js";
import { walkBooks } from "./onomancy-walk.js";

/** What a page's `joined-by` says where its holder joined the two. */
export const JOINED_BY_HOLDER = "holder";
/** What opens every thing's id, so no word a person writes reads as one by chance. */
export const ID_MARK = "id-";
/** The reader's own names, one page per id (`lar-book`). Every page here saves to that reader's private layer (`lar-kind`), whichever wiki it stands in. */
export const NAMES_BOOK = "$:/lares/names/";
/** What a place lists for everybody who reads it, one page per id. A page here saves where the place's other shared pages do. */
export const LISTED_BOOK = "$:/lares/listed/";
/** The id a page's title carries on either shelf, or null. */
const idAt = (title: string): string | null => {
  const shelf = [NAMES_BOOK, LISTED_BOOK].find((one) => title.startsWith(one)), id = shelf && title.slice(shelf.length);
  return id && ID.test(id) ? id : null;
};
const ID = /^id-[a-z2-7]{26}$/;
/** Whether a word spells a thing's id. */
export const spellsId = (word: string): boolean => ID.test(word);

/** A page's fields, as any wiki reads them. */
export type Page = Readonly<Record<string, unknown>>;
/** A book as its reader holds it: the pages of one wiki, by title. */
export interface PlaceBook { titles(): Iterable<string>; page(title: string): Page | null | undefined }
/** A page for the book's own wiki to save. */
export type PageToSave = Readonly<Record<string, string>> & { readonly title: string };

/** `face` opens a holder's own book. `circle` names a list of people its holder alone keeps, and no thing stands at it. */
export type ThingKind = "face" | "realm" | "wiki" | "bag" | "circle";
const KINDS: ReadonlySet<unknown> = new Set<ThingKind>(["face", "realm", "wiki", "bag", "circle"]);
/** What stands in a holder's private book alone: a list others read that names one tells nobody anything. */
const HOLDERS_ALONE: ReadonlySet<unknown> = new Set<ThingKind>(["face", "circle"]);

/** Whether a page answers for a thing of this kind: its own, and a realm for the home wiki it has. */
export const answersFor = (link: { readonly names: ThingKind }, kind: ThingKind): boolean => link.names === kind || (kind === "wiki" && link.names === "realm");

/** One edge, as its book writes it. */
export interface HolderLink {
  readonly title: string; readonly id: string; readonly names: ThingKind; readonly word: string;
  readonly seed?: string; readonly madeAs?: string; readonly foundBy?: string; readonly joinedTo?: string; readonly oneSpace?: true;
  readonly wore: readonly string[];
  readonly fields: Page;
}

/** Words as one field holds them, each with a space in it bracketed. */
export const titleList = (words: readonly string[]): string => words.map((word) => (/\s/.test(word) ? `[[${word}]]` : word)).join(" ");
const said = (value: unknown): string | undefined => typeof value === "string" && value !== "" ? value : undefined;

/**
 * Every edge of a book, in id order; a page whose word stands blank answers by its id alone, with `word` blank. A page that names a person reads elsewhere. Where a reader names a thing their place also lists, their own page answers.
 */
export function linksOf(book: PlaceBook): readonly HolderLink[] {
  const links = new Map<string, HolderLink>();
  for (const title of [...book.titles()].filter((one) => idAt(one) !== null).sort((a, b) => (idAt(a)! < idAt(b)! ? -1 : idAt(a)! > idAt(b)! ? 1 : a.startsWith(NAMES_BOOK) ? 1 : -1))) {
    const id = idAt(title)!, fields = book.page(title), word = said(fields?.["caption"]) ?? "", names = fields?.["names"];
    if (!fields || !KINDS.has(names) || (title.startsWith(LISTED_BOOK) && HOLDERS_ALONE.has(names))) continue;
    const seed = said(fields["seed"]), madeAs = said(fields["made-as"]), foundBy = said(fields["found-by"]), joinedTo = said(fields["joined-to"]);
    links.set(id, { title, id, names: names as ThingKind, word, wore: (parseTitleList(fields["wore"]) ?? []).map(String), ...(seed ? { seed } : {}), ...(madeAs ? { madeAs } : {}), ...(foundBy ? { foundBy } : {}), ...(joinedTo ? { joinedTo } : {}), ...(joinedTo && fields["joined-by"] === JOINED_BY_HOLDER ? { oneSpace: true as const } : {}), fields });
  }
  return [...links.values()];
}

/** The ids a book holds a page for and cannot read whole: its word stands blank, or its kind stands blank or unknown. */
export function unreadIn(book: PlaceBook): readonly string[] {
  const read = new Set(linksOf(book).filter((link) => link.word !== "").map((link) => link.id));
  return [...new Set([...book.titles()].map(idAt).filter((id): id is string => id !== null && !read.has(id)))].sort();
}

/**
 * A holder's own book, or null where it has not come. A DEVICE THAT JUST JOINED holds the private layer blank before its pages travel, and
 * a blank book reads like one that lists nothing: a person would hear "no such name" for a wiki they own, and make it twice. Whoever
 * founds a private book writes their own face's page first, so a book without one waits. No mark and no clock says so.
 */
export const comeBook = (book: PlaceBook | null | undefined, own: (link: HolderLink) => boolean): PlaceBook | null =>
  book && linksOf(book).some((link) => link.names === "face" && own(link)) ? book : null;

/**
 * The thing an id leads to: itself, or the one that goes on for it, however many joins lie between. A join to an id this book lacks
 * leads nowhere, so its thing reads as itself. Joins that run in a ring read as the id that sorts first there, alike on every device.
 */
export function livingLink(links: readonly HolderLink[], id: string): HolderLink | null {
  const held = (one: string | undefined): HolderLink | undefined => links.find((l) => l.id === one);
  const path: HolderLink[] = [];
  for (let at = held(id); at; at = held(at.joinedTo)) {
    const met = path.indexOf(at);
    if (met >= 0) return path.slice(met).reduce((first, l) => (l.id < first.id ? l : first));
    path.push(at);
  }
  return path.at(-1) ?? null;
}

/** A word as it compares, for every reader of a name: `Kitchen` and `kitchen` name one thing, and so does `kīnā` however its keyboard writes the accents. */
export const wordKey = (word: string): string => word.trim().normalize("NFC").toLowerCase();
/** Every id a list of words calls `word`, by that one compare, for a reader who holds the words and no book. */
export const idsCalled = (words: Iterable<readonly [id: string, word: string]>, word: string): readonly string[] =>
  [...words].filter(([, said]) => wordKey(said) === wordKey(word)).map(([id]) => id);
/** Every living thing of one kind this holder calls `word`, whatever its capitals: one as a rule, more where two things wear it, none where nothing does. */
export const readWord = (links: readonly HolderLink[], names: ThingKind, word: string): readonly HolderLink[] =>
  links.filter((l) => answersFor(l, names) && l.word !== "" && wordKey(l.word) === wordKey(word) && livingLink(links, l.id) === l);

/** One step of a walk: what it asks for, and the word or the id an address holds there. */
export interface Step { readonly names: ThingKind; readonly word: string }
/** Where a walk lands: every id it stood at, from its start on, so whoever reads on knows which book named each one. */
export type Walked =
  | { readonly route: readonly string[] }
  | { readonly stopped: "no-such-name" | "not-here-yet" | "several" | "unread-page"; readonly step: number; readonly route: readonly string[]; readonly ids: readonly string[] };

/**
 * Walk from one place, a step at a time. `open` answers the book at the end of a route, or null where it does not rest here. A miss ends
 * the walk, and no other book answers for it. A miss in a book that holds pages it cannot read says so and names them, since the word may
 * rest on one, and a person told "no such name" would make the thing twice. An id points by itself; where the book knows it joined another thing, the walk follows.
 */
export function walk(open: (route: readonly string[]) => PlaceBook | null | undefined, start: string, steps: readonly Step[]): Walked {
  const [route, stopped, step, ids] = walkBooks(start, steps.length, (route, at) => {
    const { names, word } = steps[at]!, book = open(route), links = book ? linksOf(book) : [];
    if (!book && !spellsId(word)) return null;
    const named = spellsId(word) ? [livingLink(links, word)?.id ?? word] : readWord(links, names, word).map((link) => link.id);
    const unread = book && named.length === 0 ? unreadIn(book) : [];
    return unread.length > 0 ? ["unread", ...unread] : ["", ...named];
  }) as [string[], Extract<Walked, { stopped: string }>["stopped"] | undefined, number, string[]];
  return stopped === undefined ? { route } : { stopped, step, route, ids };
}

const saves = (title: string, page: Page, turned: Readonly<Record<string, string>>): PageToSave => ({ ...page as Record<string, string>, ...turned, title });

/** The page that names a thing in its holder's private book, at its making or as a share brings it. */
export const nameThing = (thing: { readonly id: string; readonly seed: string; readonly names: ThingKind; readonly word: string; readonly foundBy: string }): PageToSave =>
  saves(NAMES_BOOK + thing.id, {}, { caption: thing.word, names: thing.names, "found-by": thing.foundBy, seed: thing.seed, "made-as": thing.word });

/** The page that lists a thing in a book others read: its id, its kind and the word this place offers, and nothing of who holds it. */
export const listThing = (thing: { readonly id: string; readonly names: Exclude<ThingKind, "face" | "circle">; readonly word: string }): PageToSave =>
  saves(LISTED_BOOK + thing.id, {}, { caption: thing.word, names: thing.names });

/**
 * The page that calls a thing by another word, or null where the book names no such thing. Its id and every address that names it stand.
 * A private page keeps the word it leaves, so an address somebody typed by word outlives the rename. A list others read keeps none.
 */
export function renameThing(book: PlaceBook, id: string, word: string): PageToSave | null {
  const link = livingLink(linksOf(book), id);
  if (!link) return null;
  const wore = [...new Map([...link.wore, link.word].filter((one) => one !== "" && wordKey(one) !== wordKey(word)).map((one) => [wordKey(one), one])).values()];
  const keeps = link.title.startsWith(NAMES_BOOK) && (wore.length > 0 || link.wore.length > 0);
  return saves(link.title, link.fields, { caption: word, ...(link.madeAs ? { "made-as": "" } : {}), ...(keeps ? { wore: titleList(wore) } : {}) });
}
