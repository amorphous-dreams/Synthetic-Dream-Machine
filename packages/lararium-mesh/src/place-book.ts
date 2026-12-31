/**
 * place-book: every place holds a book, and one walk reads them all.
 *
 *   place   whatever holds a book: a face's daemon wiki, a device's herm, a realm, a wiki
 *   edge    one page of a book, titled by a thing's id, with the holder's word in its text and what it names in `names`
 *   walk    open the book, find the word, hop to the thing it names
 *
 * A THING OUTLIVES ITS DOCUMENTS. Its id comes by chance, once, at its making (`mintThing`), and holds no word. Each layer's address
 * computes from a circle's address secret, that id and the layer's role (`layer-address`). So a page holds an id and a word and no address: it rests
 * on disk in plain text, a founding pours it back, and the same id then leads to documents of the house that stands.
 *
 * WHOSE BOOK DECIDES WHAT A WORD MEANS. In my own book a word serves as my pet name; in a place's book it serves as the handle that
 * place offers. One kind of edge carries both, and the walk asks the one book it stands in, never another on its behalf.
 *
 * GATHERING OPENS NOTHING. A realm's book lists things, and the circle on each page says whose secret finds it. So a wiki may move from one
 * realm's book to another with its page as it stands.
 *
 * A REALM AND ITS STARTING PLACE SHARE ONE WORD, so each edge says what it names and each step of a walk asks for one kind.
 *
 * A SHARED BOOK LISTS, AND MY OWN BOOK VOUCHES. A page in a book that others read holds an id, a kind and a word (`listThing`), and nothing
 * else: a circle's id on two such pages would tell a reader of both that one maker stands behind them. Whoever holds a thing keeps the
 * rest on a page of their private book, a share brings it beside the secret, and a reader opens by that page alone (`livingLink` over
 * their own book), never by the one they walked across. So an editor of a shared book turns no circle.
 *
 * A page of a private book also carries:
 *   circle     the id of the circle whose address secret finds this thing: the holder's own, or one that others join. It names a circle and nobody
 *              in it. The secret never rests on a page, so a page that reaches a reader without it reads "not here yet"
 *   seed       the chance its id digests beside that circle: a page that fails to give its id back opens nothing
 *   made-as    the word at its making, until the first rename: two edges made as one word tell of one wish, made on two devices apart
 *   joined-to  the id that goes on for this one; the older id goes on leading there
 *
 * MADE TWICE, ONE THING. Two devices of one holder that each make "camp" write two pages. `settleTwins` lets the id that sorts first
 * go on, so every device settles alike whoever hears first, and no clock decides. A renamed thing wears its word by
 * choice, and a thing of another circle serves other people: neither joins.
 *
 * The walk's shape comes from Onomancy (Ink & Switch): an edge holds an id and never a name, and a book that has not come differs from a
 * name nobody wrote.
 *
 * THE BOOK READS; ITS WIKI WRITES. Each act answers the page to save, and whoever stands in that wiki saves it by the wiki's own road,
 * where fields merge one by one. So a name takes no second way into a document.
 *
 * Pure: no document, no disk, no DOM, no clock, no import, so it rides in a TiddlyWiki module as it stands.
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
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

/** What an edge names. */
export type ThingKind = "realm" | "wiki" | "bag" | "circle";
const KINDS: ReadonlySet<unknown> = new Set<ThingKind>(["realm", "wiki", "bag", "circle"]);

/** One edge, as its book writes it. */
export interface HolderLink {
  readonly title: string; readonly id: string; readonly names: ThingKind; readonly word: string;
  readonly seed?: string; readonly madeAs?: string; readonly circle?: string; readonly joinedTo?: string;
  readonly fields: Page;
}

const said = (value: unknown): string | undefined => typeof value === "string" && value !== "" ? value : undefined;

/** Every edge of a book, in id order. A page that names a person reads elsewhere. Where a reader names a thing their place also lists, their own page answers. */
export function linksOf(book: PlaceBook): readonly HolderLink[] {
  const links = new Map<string, HolderLink>();
  for (const title of [...book.titles()].filter((one) => idAt(one) !== null).sort((a, b) => (idAt(a)! < idAt(b)! ? -1 : idAt(a)! > idAt(b)! ? 1 : a.startsWith(NAMES_BOOK) ? 1 : -1))) {
    const id = idAt(title)!, fields = book.page(title), word = said(fields?.["text"]), names = fields?.["names"];
    if (!fields || !word || !KINDS.has(names)) continue;
    const seed = said(fields["seed"]), madeAs = said(fields["made-as"]), circle = said(fields["circle"]), joinedTo = said(fields["joined-to"]);
    links.set(id, { title, id, names: names as ThingKind, word, ...(seed ? { seed } : {}), ...(madeAs ? { madeAs } : {}), ...(circle ? { circle } : {}), ...(joinedTo ? { joinedTo } : {}), fields });
  }
  return [...links.values()];
}

/** The ids a book holds a page for and cannot read as an edge: its word or its kind stands blank or unknown. */
export function unreadIn(book: PlaceBook): readonly string[] {
  const read = new Set(linksOf(book).map((link) => link.id));
  return [...new Set([...book.titles()].map(idAt).filter((id): id is string => id !== null && !read.has(id)))].sort();
}

/**
 * A holder's own book, or null where it has not come. A DEVICE THAT JUST JOINED holds the private layer blank before its pages travel, and
 * a blank book reads like one that lists nothing: a person would hear "no such name" for a wiki they own, and make it twice. Whoever
 * founds a private book writes their own circle's page first, so a book without one waits. No mark and no clock says so.
 */
export const comeBook = (book: PlaceBook | null | undefined, own: (link: HolderLink) => boolean): PlaceBook | null =>
  book && linksOf(book).some((link) => link.names === "circle" && own(link)) ? book : null;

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

const fold = (word: string): string => word.toLowerCase();
/** Every living thing of one kind this holder calls `word`, whatever its capitals: one as a rule, more where two things wear it, none where nothing does. */
export const readWord = (links: readonly HolderLink[], names: ThingKind, word: string): readonly HolderLink[] =>
  links.filter((l) => l.names === names && fold(l.word) === fold(word) && livingLink(links, l.id) === l);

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
  let route: readonly string[] = [start];
  for (const [step, { names, word }] of steps.entries()) {
    const book = open(route), links = book ? linksOf(book) : [];
    if (!book && !spellsId(word)) return { stopped: "not-here-yet", step, route, ids: [] };
    const ids = spellsId(word) ? [livingLink(links, word)?.id ?? word] : readWord(links, names, word).map((link) => link.id);
    const unread = book && ids.length === 0 ? unreadIn(book) : [];
    if (unread.length > 0) return { stopped: "unread-page", step, route, ids: unread };
    if (ids.length !== 1) return { stopped: ids.length ? "several" : "no-such-name", step, route, ids };
    route = [...route, ids[0]!];
  }
  return { route };
}

const saves = (title: string, page: Page, turned: Readonly<Record<string, string>>): PageToSave => ({ ...page as Record<string, string>, ...turned, title });

/** The page that names a thing in its holder's private book, at its making or as a share brings it. */
export const nameThing = (thing: { readonly id: string; readonly seed: string; readonly names: ThingKind; readonly word: string; readonly circle: string }): PageToSave =>
  saves(NAMES_BOOK + thing.id, {}, { text: thing.word, names: thing.names, circle: thing.circle, seed: thing.seed, "made-as": thing.word });

/** The page that lists a thing in a book others read: its id, its kind and the word this place offers, and nothing of who holds it. */
export const listThing = (thing: { readonly id: string; readonly names: ThingKind; readonly word: string }): PageToSave =>
  saves(LISTED_BOOK + thing.id, {}, { text: thing.word, names: thing.names });

/** The page that calls a thing by another word, or null where the book names no such thing. Its id and every address that names it stand. */
export function renameThing(book: PlaceBook, id: string, word: string): PageToSave | null {
  const link = livingLink(linksOf(book), id);
  return link && saves(link.title, link.fields, { text: word, ...(link.madeAs ? { "made-as": "" } : {}) });
}

/** One join two devices owe: `from` goes on inside `into`, and `page` says so in the book. */
export interface TwinJoin { readonly into: string; readonly from: string; readonly page: PageToSave }

/**
 * Settle each word one holder made on two devices apart. The id that sorts first goes on; the caller saves each page and joins each
 * layer of `from` into the same layer of `into` (`joinLayer`), and again whenever a late word reaches `from`. `own` says which
 * circles stand as this holder's own (`ownCircle`), since two devices may each have begun one and one private name finds both.
 * `apart` says which things stay apart: one that
 * somebody else reads, or one a person put away. Such a one settles with nothing, so no page says a join that no layer made (`joinTwin`).
 */
export function settleTwins(book: PlaceBook, own: (circle: string) => boolean, apart: (id: string) => boolean = () => false): readonly TwinJoin[] {
  const wishes = new Map<string, HolderLink[]>();
  const links = linksOf(book);
  for (const link of links) {
    if (link.names === "circle" || link.circle === undefined || livingLink(links, link.id) !== link || link.madeAs === undefined || link.word !== link.madeAs || apart(link.id)) continue;
    const wish = JSON.stringify([link.names, fold(link.madeAs), own(link.circle) || link.circle]);
    wishes.set(wish, [...(wishes.get(wish) ?? []), link]);
  }
  return [...wishes.values()].flatMap(([into, ...rest]) =>
    rest.map((from) => ({ into: into!.id, from: from.id, page: saves(from.title, from.fields, { "joined-to": into!.id }) })));
}
