/**
 * handed-wiki — ANOTHER FACE'S WIKI AS ITS READER'S CATALOG HOLDS IT.
 *
 * A wiki stays under its own word where its maker runs it. Where a share hands it over, the reader's catalog names it under one word
 * computed from its key (`handedSlugOf`: the maker's relation and the word), whether that word stands free or taken. So a reader's own
 * wiki of the same word never meets it, and two devices of one reader that hear of it apart name it alike.
 *
 * The word its maker chose and the maker's relation rest in the entries' meta (`shareWord`, `shareMaker`): the shore reads them to show
 * a name (`derivedIslandLabels`), and nothing inside the runtime asks for them. No petname rides here: which word a person calls the
 * maker by stays on each device.
 *
 * A house canon wiki keeps its word under every face: the house made it, and no face did.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-share-config
 */
import type { LarDoc } from "./base-doc.js";
import { handedSlugOf, type HandedWiki } from "./island.js";
import { bagUri, recipeUri, wikiUri } from "./lar-uris.js";
import { WIKI_WORD } from "./realm-prefix.js";
import { plainRecordOrNull, type StoredLarRecord } from "./stored-value.js";
import type { LarTiddlerRecord } from "./tiddler-store.js";
import { unnamedFloorPlugins } from "./wiki-recipe.js";

export { handedSlugOf, type HandedWiki };

/** A catalog title of a wiki (its canon bag's entry, its recipe entry) under another slug; any other title as it stands. */
export function wikiEntryTitle(title: string, from: string, to: string): string {
  if (title === bagUri(from)) return bagUri(to);
  return title === recipeUri("catalog", from) ? recipeUri("catalog", to) : title;
}

/** One catalog entry of a wiki, said again under another slug: its title, and each bag of the wiki's own its recipe names. */
export function wikiEntryUnder(entry: LarTiddlerRecord, from: string, to: string): LarTiddlerRecord {
  if (from === to) return entry;
  const own = [bagUri(from), wikiUri(from)], under = [bagUri(to), wikiUri(to)];
  const said = (uri: string): string => { const at = own.findIndex((one) => uri === one || uri.startsWith(`${one}/`)); return at < 0 ? uri : `${under[at]}${uri.slice(own[at]!.length)}`; };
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

/** The handed wiki one catalog entry names, or null where the entry names none: an own wiki, a bag, a house canon wiki. */
export function handedWikiOf(slug: string, entry: StoredLarRecord | LarTiddlerRecord | null | undefined): HandedWiki | null {
  const plain = entry ? plainRecordOrNull(entry as StoredLarRecord) : null, meta = plain?.meta as { shareWord?: unknown; shareMaker?: unknown; deleted?: unknown } | undefined;
  if (!plain || meta?.deleted === true || typeof meta?.shareWord !== "string" || typeof meta.shareMaker !== "string") return null;
  return { slug, word: meta.shareWord, maker: meta.shareMaker };
}

/** Every wiki another face handed over, as a catalog's own entries (its canon bag's, its recipe's) name them, by slug. */
export function handedWikisOf(catalog: LarDoc | null | undefined): HandedWiki[] {
  const heads = [recipeUri("catalog", ""), bagUri("")], out = new Map<string, HandedWiki>();
  for (const [title, entry] of Object.entries(catalog?.tiddlers ?? {})) {
    const head = heads.find((one) => title.startsWith(one)), handed = head === undefined ? null : handedWikiOf(title.slice(head.length), entry as StoredLarRecord);
    if (handed && WIKI_WORD.test(handed.word) && handed.slug === handedSlugOf(handed.maker, handed.word)) out.set(handed.slug, handed);
  }
  return [...out.values()].sort((a, b) => (a.slug < b.slug ? -1 : 1));
}
