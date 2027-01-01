/**
 * left-wiki — A HANDED WIKI ITS READER LISTS NO MORE, as the reader's own catalog records it.
 *
 * Two hands may take a handed wiki off a reader's list, and one record says which. `by: guest`: the reader left it, so no later
 * landing of the share writes into this catalog. `by: maker`: the share ended and the reader had saved no word there; a word that
 * arrives late from another of the reader's devices stands the wiki again.
 *
 * THE RECORD TAKES A TITLE OF ITS OWN beside the wiki's stores, never a field of an entry a landing writes, so a leave on one device
 * and a landing on another both stand and the leave decides. It rests in the reader's own catalog, which only that face's devices
 * read, and no answer of a landing speaks of it.
 *
 * It keeps the recipe entry as it stood, with whatever the reader added there, so a return gives it back.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-share-config
 */
import { tiddlerText, type LarDoc } from "./base-doc.js";
import { calledOf, handedWikiOf, handedWikisOf } from "./handed-wiki.js";
import { bagUri, recipeUri, wikiUri } from "./lar-uris.js";
import { ownEntry, plainField, plainRecordOrNull, storedDeleted, type StoredLarRecord } from "./stored-value.js";
import type { LarTiddlerRecord } from "./tiddler-store.js";

/** Whose act took the wiki off the list. */
export type LeftBy = "guest" | "maker";
export interface LeftWiki { readonly slug: string; readonly by: LeftBy; readonly word: string; readonly maker: string | null; readonly handle?: string; readonly recipe: LarTiddlerRecord | null }

export const leftWikiUri = (slug: string): string => `${wikiUri(slug)}/left`;

/** The record of a handed wiki leaving the list. */
export function leftWikiRecord({ slug, by, word, maker, handle, recipe }: LeftWiki): LarTiddlerRecord {
  const title = leftWikiUri(slug);
  return { tiddler: { title, text: recipe ? JSON.stringify(recipe) : "", kind: "left-wiki", by, word, ...(maker ? { maker } : {}), ...(handle ? { handle } : {}) }, meta: { authority: "lares-leave-wiki" } } as unknown as LarTiddlerRecord;
}

/** What the catalog records of one wiki's leaving, or null. */
export function leftWikiOf(catalog: LarDoc | null | undefined, slug: string): LeftWiki | null {
  const held = ownEntry(catalog?.tiddlers, leftWikiUri(slug)) as StoredLarRecord | undefined;
  if (held === undefined || storedDeleted(held) || plainField(held, "kind") !== "left-wiki") return null;
  const word = plainField(held, "word"), maker = plainField(held, "maker"), handle = plainField(held, "handle");
  let recipe: LarTiddlerRecord | null = null;
  try { recipe = JSON.parse(tiddlerText(held) || "null") as LarTiddlerRecord | null; } catch { /* a torn copy gives no recipe back; the next landing brings one */ }
  // Two devices that said different things apart: the reader's own act decides, and only a clear `maker` reads as the share's end.
  return { slug, by: plainField(held, "by") === "maker" ? "maker" : "guest", word: typeof word === "string" ? word : slug, maker: typeof maker === "string" ? maker : null, ...(typeof handle === "string" ? { handle } : {}), recipe };
}

/** Every handed wiki that left the list, by slug. */
export function leftWikisOf(catalog: LarDoc | null | undefined): LeftWiki[] {
  const [head, tail] = leftWikiUri("\u0000").split("\u0000") as [string, string];
  return Object.keys(catalog?.tiddlers ?? {}).filter((title) => title.startsWith(head) && title.endsWith(tail)).sort()
    .flatMap((title) => leftWikiOf(catalog, title.slice(head.length, -tail.length)) ?? []);
}

/** Whether the reader left this wiki by its own act, so a landing writes nothing of it here. */
export const hasLeftWiki = (catalog: LarDoc | null | undefined, slug: string): boolean => leftWikiOf(catalog, slug)?.by === "guest";

/** Whether a catalog entry stands for a wiki whose share ended: its reader's own words alone answer there. */
export const isEndedShare = (held: StoredLarRecord | null | undefined): boolean =>
  held != null && (plainRecordOrNull(held)?.meta as { shareEnded?: unknown } | undefined)?.shareEnded === "yes";

/**
 * The slugs of handed wikis a person means by one word: that very slug where a share put it here, else each handed wiki of that word.
 * A wiki the reader made under the word means its own, so none.
 */
export function handedSlugsMeant(catalog: LarDoc | null | undefined, said: string): string[] {
  const left = leftWikisOf(catalog), entry = (title: string) => ownEntry(catalog?.tiddlers, title) as StoredLarRecord | undefined;
  const own = [bagUri(said), recipeUri("catalog", said)].map(entry).filter((held) => held !== undefined && !storedDeleted(held));
  if (left.some((one) => one.slug === said)) return [said];
  if (own.length > 0) return own.some((held) => handedWikiOf(said, held) !== null || typeof (plainRecordOrNull(held!)?.meta as { shareHanded?: unknown } | undefined)?.shareHanded === "string") ? [said] : [];
  return [...new Set([...handedWikisOf(catalog), ...left].filter((one) => calledOf(one) === said).map((one) => one.slug))].sort();
}
