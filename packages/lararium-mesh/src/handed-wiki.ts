/**
 * handed-wiki — ANOTHER FACE'S WIKI AS ITS READER'S CATALOG HOLDS IT.
 *
 * A wiki stays under its own word where its maker runs it. Where a share hands it over, the reader's catalog names it under one word
 * computed from its key (`handedSlugOf`: the maker's relation and the word), whether that word stands free or taken. So a reader's own
 * wiki of the same word never meets it, and two devices of one reader that hear of it apart name it alike.
 *
 * The word its maker chose and the maker's relation rest in the entries' meta (`shareWord`, `shareMaker`): the shore reads them to show
 * a name (`derivedIslandLabels`), and nothing inside the runtime asks for them. The name its maker published rides beside them
 * (`shareHandle`), and readers see that one; the slug goes on growing from the word. No petname rides here: which word a person calls the
 * maker by stays on each device.
 *
 * EVERY BAG WORD IN A HANDED RECIPE GOES ON MEANING ITS MAKER'S (`stackedUnder`). A recipe names each bag it stacks by a word, and a word
 * means something beside whoever said it. So a hand-over says each of the maker's own bags under its computed slug, the one name a share
 * of that bag lands it under (`handedBagOf`). The reader's own bag of the word never stands in, and a bag nobody shared stays absent.
 *
 * What the house made keeps its word under every face: no face made it.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-share-config
 */
import type { LarDoc } from "./base-doc.js";
import { calledOf, handedSlugOf, handleWord, houseKeeps, type HandedWiki } from "./island.js";
import { isHouseCanonBag, PUBLIC_BOARD_SLUGS } from "./house-canon.js";
import { bagUri, CATALOG_DOC_URI, FLOOR_DOC_URI, LIBRARY_DOC_URI, recipeUri, wikiUri } from "./lar-uris.js";
import { WIKI_WORD } from "./realm-prefix.js";
import { ownEntry, plainRecordOrNull, storedDeleted, type StoredLarRecord } from "./stored-value.js";
import type { LarTiddlerRecord } from "./tiddler-store.js";
import { namesTw5Docs } from "./tw5-docs-name.js";
import { unnamedFloorPlugins } from "./wiki-recipe.js";

export { calledOf, handedSlugOf, handleWord, houseKeeps, type HandedWiki };

/** A catalog title of a wiki (its canon bag's entry, its recipe entry) under another slug; any other title as it stands. */
export function wikiEntryTitle(title: string, from: string, to: string): string {
  if (title === bagUri(from)) return bagUri(to);
  return title === recipeUri("catalog", from) ? recipeUri("catalog", to) : title;
}

/** How a computed slug ends (`handedSlugOf`). */
const COMPUTED = /-[0-9a-f]{10}$/;

/** The slug a bag's address names, or null where it names no bag of a word. */
const bagWordOf = (uri: string): string | null => { const slug = uri.startsWith(bagUri("")) ? uri.slice(bagUri("").length) : ""; return WIKI_WORD.test(slug) ? slug : null; };

/** The bags every house lays under one word, its canon apart: the floor, the catalog, the library realm's shelves. */
const HOUSE_LAID: ReadonlySet<string> = new Set([FLOOR_DOC_URI, CATALOG_DOC_URI, LIBRARY_DOC_URI]);

/** The word of a bag some face made, or null where the house made it or the address names no bag. */
export function faceBagWord(uri: string): string | null {
  const slug = bagWordOf(uri);
  return slug === null || HOUSE_LAID.has(uri) || isHouseCanonBag(uri) || PUBLIC_BOARD_SLUGS.includes(slug) || namesTw5Docs(slug) ? null : slug;
}

/**
 * How a hand-over says each bag a maker's recipe stacks. A bag the maker made goes under the slug its maker and word compute. A house bag
 * keeps its word, and so does a bag the maker holds by another face's hand-over: that slug came computed, and the maker's own catalog says so.
 * `ofRealm` says whether a realm names the bag where the maker's catalog does not; such a bag means one thing to every face.
 */
export function stackedUnder(catalog: LarDoc | null | undefined, maker: string, ofRealm: (uri: string) => boolean = () => false): (uri: string) => string {
  return (uri) => {
    const slug = faceBagWord(uri);
    if (slug === null) return uri;
    const held = ownEntry(catalog?.tiddlers, uri) as StoredLarRecord | undefined, stands = held !== undefined && !storedDeleted(held);
    // A bag another face shared, whose share ended or which its reader left, stands in no entry: its slug alone still says it came computed.
    const computed = stands ? typeof (plainRecordOrNull(held)?.meta as { shareMaker?: unknown } | undefined)?.shareMaker === "string" : COMPUTED.test(slug) || ofRealm(uri);
    return computed ? uri : bagUri(handedSlugOf(maker, slug));
  };
}
/**
 * One catalog entry of a wiki, said again under another slug: its title, and each bag of the wiki's own its recipe names. `stacked` says
 * every other bag of the recipe (`stackedUnder`).
 */
export function wikiEntryUnder(entry: LarTiddlerRecord, from: string, to: string, stacked: (uri: string) => string): LarTiddlerRecord {
  const own = [bagUri(from), wikiUri(from)], under = [bagUri(to), wikiUri(to)];
  const said = (uri: string): string => { const at = own.findIndex((one) => uri === one || uri.startsWith(`${one}/`)); return at < 0 ? stacked(uri) : `${under[at]}${uri.slice(own[at]!.length)}`; };
  const fields: Record<string, unknown> = { ...entry.tiddler, title: wikiEntryTitle(String(entry.tiddler.title), from, to) };
  for (const field of ["bag-stack", "writable-bag"]) if (typeof fields[field] === "string") fields[field] = (fields[field] as string).split(/\s+/).map(said).join(" ");
  // The floor plugins a recipe leaves unsaid follow its word, so a recipe under another slug says them.
  if (fields["title"] === recipeUri("catalog", to) && fields["floor-plugins"] === undefined && unnamedFloorPlugins(from).length !== unnamedFloorPlugins(to).length) {
    fields["floor-plugins"] = unnamedFloorPlugins(from).map((title) => /\s/.test(title) ? `[[${title}]]` : title).join(" ");
  }
  return { ...entry, tiddler: fields } as unknown as LarTiddlerRecord;
}

/** Whether a catalog entry reached its holder by a hand-over (it bears the stamp), so its holder never minted it. */
export function wasHanded(held: StoredLarRecord | undefined): boolean {
  return typeof (held ? (plainRecordOrNull(held)?.meta as { shareHanded?: unknown } | undefined)?.shareHanded : undefined) === "string";
}

/** The word a slug shows where no entry says it: a computed slug's own word, as far as the slug kept it, else the slug. */
export const wordUnder = (slug: string): string => slug.replace(COMPUTED, "");

/** The bag another face handed over that one catalog entry names, a wiki's canon or a bag shared alone; null where none did. */
export function handedBagOf(uri: string, entry: StoredLarRecord | LarTiddlerRecord | null | undefined): HandedWiki | null {
  const slug = bagWordOf(uri), plain = entry ? plainRecordOrNull(entry as StoredLarRecord) : null;
  const meta = plain?.meta as { shareWord?: unknown; shareMaker?: unknown; shareEnded?: unknown; deleted?: unknown } | undefined;
  if (slug === null || !plain || meta?.deleted === true || meta?.shareEnded === "yes" || typeof meta?.shareWord !== "string" || typeof meta.shareMaker !== "string") return null;
  return { slug, word: meta.shareWord, maker: meta.shareMaker };
}

/** Each bag of one word that other faces handed this reader. */
export function handedBagsMeant(catalog: LarDoc | null | undefined, word: string): string[] {
  return Object.entries(catalog?.tiddlers ?? {}).filter(([title, entry]) => handedBagOf(title, entry as StoredLarRecord)?.word === word).map(([title]) => title).sort();
}

/** The handed wiki one catalog entry names, or null where the entry names none: an own wiki, a bag shared alone, a house canon wiki. */
export function handedWikiOf(slug: string, entry: StoredLarRecord | LarTiddlerRecord | null | undefined): HandedWiki | null {
  const plain = entry ? plainRecordOrNull(entry as StoredLarRecord) : null, meta = plain?.meta as { shareWord?: unknown; shareMaker?: unknown; shareKind?: unknown; shareHandle?: unknown; shareWore?: unknown; deleted?: unknown } | undefined;
  if (!plain || meta?.deleted === true || meta?.shareKind === "bag" || typeof meta?.shareWord !== "string" || typeof meta.shareMaker !== "string") return null;
  return { slug, word: meta.shareWord, maker: meta.shareMaker, ...(typeof meta.shareHandle === "string" ? { handle: meta.shareHandle } : {}), ...(typeof meta.shareWore === "string" && meta.shareWore !== "" ? { wore: meta.shareWore.split(" ") } : {}) };
}

/** What a person calls the wiki an entry stands for: its published name's word where a share put it here, else its own slug. */
export const calledHere = (slug: string, held: Parameters<typeof handedWikiOf>[1]): string => { const from = handedWikiOf(slug, held); return from === null ? slug : calledOf(from); };

/** Every wiki another face handed over, as a catalog's own entries (its canon bag's, its recipe's) name them, by slug. */
export function handedWikisOf(catalog: LarDoc | null | undefined): HandedWiki[] {
  const heads = [recipeUri("catalog", ""), bagUri("")], out = new Map<string, HandedWiki>();
  for (const [title, entry] of Object.entries(catalog?.tiddlers ?? {})) {
    const head = heads.find((one) => title.startsWith(one)), handed = head === undefined ? null : handedWikiOf(title.slice(head.length), entry as StoredLarRecord);
    if (handed && WIKI_WORD.test(handed.word) && handed.slug === handedSlugOf(handed.maker, handed.word)) out.set(handed.slug, handed);
  }
  return [...out.values()].sort((a, b) => (a.slug < b.slug ? -1 : 1));
}
