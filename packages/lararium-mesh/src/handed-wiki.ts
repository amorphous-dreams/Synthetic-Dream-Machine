/**
 * handed-wiki — ANOTHER FACE'S WIKI AS ITS READER'S CATALOG HOLDS IT.
 *
 * A WIKI GOES BY ONE ID ON BOTH SIDES: the one its maker's book gave it. The reader's catalog names it so, and so does every recipe
 * that stacks it, hence a hand-over turns no address. An id holds no word, and a reader's own wiki never meets it.
 *
 * The maker's relation rests in the entries' meta (`shareMaker`) beside the name they published (`shareHandle`), and a reader sees that
 * name. The word the maker keeps for it stays in the maker's own book, and which word a person calls the maker by stays on each device.
 *
 * What the house made keeps its word under every face: no face made it.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-share-config
 */
import type { LarDoc } from "./base-doc.js";
import { calledOf, handleWord, type HandedWiki } from "./island.js";
import { houseLays, isHouseCanonBag } from "./house-canon.js";
import { bagUri, recipeUri } from "./lar-uris.js";
import { WIKI_WORD } from "./realm-prefix.js";
import { plainRecordOrNull, type StoredLarRecord } from "./stored-value.js";
import type { LarTiddlerRecord } from "./tiddler-store.js";

export { calledOf, handleWord, type HandedWiki };

/** The slug a bag's address names, or null where it names no bag of a word. */
const bagWordOf = (uri: string): string | null => { const slug = uri.startsWith(bagUri("")) ? uri.slice(bagUri("").length) : ""; return WIKI_WORD.test(slug) ? slug : null; };

/** The word of a bag some face made, or null where the house made it or the address names no bag. */
export function faceBagWord(uri: string): string | null {
  const slug = bagWordOf(uri);
  return slug === null || houseLays(slug) || isHouseCanonBag(uri) ? null : slug;
}

/** Whether a catalog entry reached its holder by a hand-over (it bears the stamp), so its holder never minted it. */
export function wasHanded(held: StoredLarRecord | undefined): boolean {
  return typeof (held ? (plainRecordOrNull(held)?.meta as { shareHanded?: unknown } | undefined)?.shareHanded : undefined) === "string";
}

/** What another face handed over, as one catalog entry says it; null where none did, or where its maker unsaid it. */
function handedAt(slug: string | null, entry: StoredLarRecord | LarTiddlerRecord | null | undefined, kind: "wiki" | "bag"): HandedWiki | null {
  const plain = entry ? plainRecordOrNull(entry as StoredLarRecord) : null;
  const meta = plain?.meta as { shareMaker?: unknown; shareKind?: unknown; shareHandle?: unknown; shareWore?: unknown; shareEnded?: unknown; deleted?: unknown } | undefined;
  if (slug === null || !plain || meta?.deleted === true || typeof meta?.shareMaker !== "string" || isHouseCanonBag(bagUri(slug))) return null;
  if (kind === "wiki" ? meta.shareKind === "bag" : meta.shareEnded === "yes") return null;
  return { slug, maker: meta.shareMaker, ...(typeof meta.shareHandle === "string" ? { handle: meta.shareHandle } : {}), ...(typeof meta.shareWore === "string" && meta.shareWore !== "" ? { wore: meta.shareWore.split(" ") } : {}) };
}
/** The bag another face handed over that one catalog entry names, a wiki's canon or a bag shared alone. */
export const handedBagOf = (uri: string, entry: StoredLarRecord | LarTiddlerRecord | null | undefined): HandedWiki | null => handedAt(bagWordOf(uri), entry, "bag");

/** Each bag other faces handed this reader under one published name. */
export function handedBagsMeant(catalog: LarDoc | null | undefined, word: string): string[] {
  return Object.entries(catalog?.tiddlers ?? {}).filter(([title, entry]) => { const one = handedBagOf(title, entry as StoredLarRecord); return one !== null && calledOf(one) === word; }).map(([title]) => title).sort();
}

/** The handed wiki one catalog entry names, or null where the entry names none: an own wiki, a bag shared alone, a house canon wiki. */
export const handedWikiOf = (slug: string, entry: StoredLarRecord | LarTiddlerRecord | null | undefined): HandedWiki | null => handedAt(slug, entry, "wiki");

/** What a person calls the wiki an entry stands for: its published name's word where a share put it here, else its own slug. */
export const calledHere = (slug: string, held: Parameters<typeof handedWikiOf>[1]): string => { const from = handedWikiOf(slug, held); return from === null ? slug : calledOf(from); };

/** Every wiki another face handed over, as a catalog's own entries (its canon bag's, its recipe's) name them, by slug. */
export function handedWikisOf(catalog: LarDoc | null | undefined): HandedWiki[] {
  const heads = [recipeUri("catalog", ""), bagUri("")], out = new Map<string, HandedWiki>();
  for (const [title, entry] of Object.entries(catalog?.tiddlers ?? {})) {
    const head = heads.find((one) => title.startsWith(one)), handed = head === undefined ? null : handedWikiOf(title.slice(head.length), entry as StoredLarRecord);
    if (handed && WIKI_WORD.test(handed.slug)) out.set(handed.slug, handed);
  }
  return [...out.values()].sort((a, b) => (a.slug < b.slug ? -1 : 1));
}
