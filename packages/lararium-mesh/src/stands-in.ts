/**
 * stands-in: which realm a wiki or a bag stands in, as its holder's own book says it.
 *
 * A wiki gets made IN a realm its maker chooses (the operator, 1 January 2027: "What Realm has she chosen to make the wiki IN?"). The
 * wiki's page then wears the realm's page as a tag, so TiddlyWiki draws each realm with `[tag[...]]` and keeps its order. The page says where
 * its holder's files go. What a realm shows its members rests on the list they share (`listThing`), by a later act.
 *
 * TWO MOVES MADE APART BOTH STAY. A tag edits its list member by member, so two devices that each moved one wiki leave two realms on its page, and
 * the book names both for a person to settle. Whoever writes the page names the version they read, or one of the moves vanishes.
 *
 * Pure: no document, no disk, no clock.
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { parseTitleList } from "./field-form.js";
import { linksOf, livingLink, NAMES_BOOK, renameThing, titleList as text, wordKey, type HolderLink, type PageToSave, type PlaceBook } from "./place-book.js";

const tagsOn = (link: Pick<HolderLink, "fields">): readonly string[] => (parseTitleList(link.fields["tags"]) ?? []).map(String);

/** The tag a page wears to stand in a realm. */
export const realmTag = (realm: string): string => NAMES_BOOK + realm;
/** Every realm a page wears, once each, in id order. */
export const realmsWorn = (link: Pick<HolderLink, "fields">): readonly string[] =>
  [...new Set(tagsOn(link).filter((tag) => tag.startsWith(NAMES_BOOK)).map((tag) => tag.slice(NAMES_BOOK.length)))].sort();

/** The realm a thing stands in, null where its page names none, and every one where two devices moved it apart. A home wiki goes by its realm's own id. */
export function realmOf(book: PlaceBook, id: string): { readonly realm: string | null } | { readonly several: readonly string[] } {
  const link = livingLink(linksOf(book), id);
  if (link?.names === "realm") return { realm: link.id };
  const worn = link ? realmsWorn(link) : [];
  return worn.length > 1 ? { several: worn } : { realm: worn[0] ?? null };
}

/** The page that stands a thing in a realm, its other tags kept; null where it stands there already, or the book names no such wiki or bag. */
export function standIn(book: PlaceBook, id: string, realm: string): PageToSave | null {
  const link = livingLink(linksOf(book), id), worn = link ? realmsWorn(link) : [];
  if (!link || (link.names !== "wiki" && link.names !== "bag") || (worn.length === 1 && worn[0] === realm)) return null;
  return { ...link.fields as Record<string, string>, title: link.title, tags: text([...tagsOn(link).filter((tag) => !tag.startsWith(NAMES_BOOK)), realmTag(realm)]) };
}

/**
 * Turn a place: the word its holder calls it by, the realm a wiki stands in, or both, as ONE page, so no reader meets half of it. Null where it
 * reads so already, or the book holds no such thing.
 */
export function turnThing(book: PlaceBook, id: string, to: { readonly word?: string; readonly realm?: string }): PageToSave | null {
  const moved = to.realm === undefined ? null : standIn(book, id, to.realm), link = livingLink(linksOf(book), id);
  if (!link || to.word === undefined || to.word === link.word) return moved;
  return renameThing(moved === null ? book : { titles: () => book.titles(), page: (title) => title === moved.title ? moved : book.page(title) }, id, to.word);
}

/**
 * The first page a holder writes for a wiki or a bag somebody handed them: their own word for it, and the realm of theirs it stands in. It names no
 * finder, since somebody else began it, so nothing here ever takes it for one this holder made.
 */
export const callHanded = (thing: { readonly id: string; readonly names: "wiki" | "bag"; readonly word: string; readonly realm?: string }): PageToSave =>
  ({ title: NAMES_BOOK + thing.id, caption: thing.word, names: thing.names, ...(thing.realm === undefined ? {} : { tags: realmTag(thing.realm) }) });

/** The tag several things joined into one wear on together: their realm where all stand in the same one, and none where they differ. */
export function tagsOfAll(links: readonly Pick<HolderLink, "fields">[]): { readonly tags?: string } {
  const worn = new Set(links.map((link) => realmsWorn(link).join(" ")));
  const [realms] = worn;
  return worn.size === 1 && realms ? { tags: text(realms.split(" ").map(realmTag)) } : {};
}

/** What their holder calls the realm each wiki stands in, by the wiki's id: every one where two devices moved it apart, none where its page names none. A home wiki answers its realm's own word. */
export function realmWordsOf(book: PlaceBook | null): ReadonlyMap<string, readonly string[]> {
  const links = book === null ? [] : linksOf(book), called = (id: string): string => livingLink(links, id)?.word || id;
  return new Map(links.filter((link) => (link.names === "wiki" || link.names === "realm") && livingLink(links, link.id) === link)
    .map((link) => [link.id, (link.names === "realm" ? [link.id] : realmsWorn(link)).map(called)]));
}

/**
 * The one realm word each wiki's FOLDER may follow: none where its page names no realm or several, and none where two realms wear that word, since a
 * folder name parts no two realms and their files would blur into one. Each folder then rests where it stands, and the page alone tells them apart.
 */
export function foldersFollow(stands: ReadonlyMap<string, readonly string[]>, realms: readonly string[]): Readonly<Record<string, string>> {
  const worn = realms.map((id) => wordKey(stands.get(id)?.[0] ?? "")), twice = new Set(worn.filter((word, at) => worn.indexOf(word) !== at));
  return Object.fromEntries([...stands].flatMap(([id, words]) => words.length === 1 && !twice.has(wordKey(words[0]!)) ? [[id, words[0]!]] : []));
}
