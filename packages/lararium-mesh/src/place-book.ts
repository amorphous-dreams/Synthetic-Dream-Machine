/**
 * place-book: every place holds a book, and one walk reads them all.
 *
 *   place   whatever holds a book: a face's daemon wiki, a device's herm, a realm, a wiki
 *   edge    one page of a book, titled by a thing's id, with the holder's word in its text and what it names in `names`
 *   walk    open the book, find the word, hop to the thing it names
 *
 * A THING OUTLIVES ITS DOCUMENTS. Its id comes by chance, once, at its making (`mintThing`), and holds no word. Each layer's address
 * computes from a circle's key, that id and the layer's role (`layer-address`). So a page holds an id and a word and no address: it rests
 * on disk in plain text, a founding pours it back, and the same id then leads to documents of the house that stands.
 *
 * WHOSE BOOK DECIDES WHAT A WORD MEANS. In my own book a word serves as my pet name; in a place's book it serves as the handle that
 * place offers. One kind of edge carries both, and the walk asks the one book it stands in, never another on its behalf.
 *
 * A REALM AND ITS STARTING PLACE SHARE ONE WORD, so each edge says what it names and each step of a walk asks for one kind.
 *
 * An edge's page also carries:
 *   seed       the chance its id digests, beside the circle it stands in: a page that no longer gives its id back opens nothing
 *   made-as    the word at its making, until the first rename: two edges made as one word tell of one wish, made on two devices apart
 *   room       the id of the circle this thing stands in, where it differs from the holder's own. It names a room and nobody in it; the
 *              key comes with the share and never rests on a page, so a page poured back without its share reads "not here yet"
 *   joined-to  the id that goes on for this one; the older id goes on leading there
 *
 * MADE TWICE, ONE THING. Two devices of one holder that each make "camp" write two pages. `settleTwins` lets the id that sorts first
 * go on, so every device settles alike whoever hears first, and no clock decides. A renamed thing wears its word by
 * choice, and a room shared with somebody serves another circle: neither joins.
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
/** The names book: one page per id (`lar-book`). */
export const NAMES_BOOK = "$:/lares/names/";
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
export type ThingKind = "realm" | "wiki" | "bag";
const KINDS: ReadonlySet<unknown> = new Set<ThingKind>(["realm", "wiki", "bag"]);

/** One edge, as its book writes it. */
export interface HolderLink {
  readonly id: string; readonly names: ThingKind; readonly word: string;
  readonly seed?: string; readonly madeAs?: string; readonly room?: string; readonly joinedTo?: string;
  readonly fields: Page;
}

const said = (value: unknown): string | undefined => typeof value === "string" && value !== "" ? value : undefined;

/** Every edge of a book, in id order. A page that names a person reads elsewhere. */
export function linksOf(book: PlaceBook): readonly HolderLink[] {
  const links: HolderLink[] = [];
  for (const title of [...book.titles()].filter((one) => one.startsWith(NAMES_BOOK)).sort()) {
    const id = title.slice(NAMES_BOOK.length), fields = spellsId(id) ? book.page(title) : null, word = said(fields?.["text"]), names = fields?.["names"];
    if (!fields || !word || !KINDS.has(names)) continue;
    const seed = said(fields["seed"]), madeAs = said(fields["made-as"]), room = said(fields["room"]), joinedTo = said(fields["joined-to"]);
    links.push({ id, names: names as ThingKind, word, ...(seed ? { seed } : {}), ...(madeAs ? { madeAs } : {}), ...(room ? { room } : {}), ...(joinedTo ? { joinedTo } : {}), fields });
  }
  return links;
}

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
/** Where a walk lands: every id it stood at, from its start on, so whoever opens the last one knows whose circle it stands in. */
export type Walked =
  | { readonly route: readonly string[] }
  | { readonly stopped: "no-such-name" | "not-here-yet" | "several"; readonly step: number; readonly route: readonly string[]; readonly ids: readonly string[] };

/**
 * Walk from one place, a step at a time. `open` answers the book at the end of a route, or null where it does not rest here. A miss ends
 * the walk, and no other book answers for it. An id points by itself; where the book knows it joined another thing, the walk follows.
 */
export function walk(open: (route: readonly string[]) => PlaceBook | null | undefined, start: string, steps: readonly Step[]): Walked {
  let route: readonly string[] = [start];
  for (const [step, { names, word }] of steps.entries()) {
    const book = open(route), links = book ? linksOf(book) : [];
    if (!book && !spellsId(word)) return { stopped: "not-here-yet", step, route, ids: [] };
    const ids = spellsId(word) ? [livingLink(links, word)?.id ?? word] : readWord(links, names, word).map((link) => link.id);
    if (ids.length !== 1) return { stopped: ids.length ? "several" : "no-such-name", step, route, ids };
    route = [...route, ids[0]!];
  }
  return { route };
}

const saves = (id: string, page: Page, turned: Readonly<Record<string, string>>): PageToSave => ({ ...page as Record<string, string>, ...turned, title: NAMES_BOOK + id });

/** The page that names a thing at its making. */
export const nameThing = (thing: { readonly id: string; readonly seed: string; readonly names: ThingKind; readonly word: string; readonly room?: string }): PageToSave =>
  saves(thing.id, {}, { text: thing.word, names: thing.names, seed: thing.seed, "made-as": thing.word, ...(thing.room ? { room: thing.room } : {}) });

/** The page that calls a thing by another word, or null where the book names no such thing. Its id and every address that names it stand. */
export function renameThing(book: PlaceBook, id: string, word: string): PageToSave | null {
  const link = livingLink(linksOf(book), id);
  return link && saves(link.id, link.fields, { text: word, "made-as": "" });
}

/** One join two devices owe: `from` goes on inside `into`, and `page` says so in the book. */
export interface TwinJoin { readonly into: string; readonly from: string; readonly page: PageToSave }

/**
 * Settle each word one holder made on two devices apart. The id that sorts first goes on; the caller saves each page and joins each
 * layer of `from` into the same layer of `into` (`joinLayer`), and again whenever a late word reaches `from`.
 */
export function settleTwins(book: PlaceBook): readonly TwinJoin[] {
  const wishes = new Map<string, HolderLink[]>();
  const links = linksOf(book);
  for (const link of links) {
    if (livingLink(links, link.id) !== link || link.madeAs === undefined || link.word !== link.madeAs) continue;
    const wish = JSON.stringify([link.names, fold(link.madeAs), link.room ?? null]);
    wishes.set(wish, [...(wishes.get(wish) ?? []), link]);
  }
  return [...wishes.values()].flatMap(([into, ...rest]) =>
    rest.map((from) => ({ into: into!.id, from: from.id, page: saves(from.id, from.fields, { "joined-to": into!.id }) })));
}
