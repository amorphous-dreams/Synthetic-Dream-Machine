/**
 * face-wikis — THE WIKIS A FACE REACHES: the slugs a recipe plane stands, and what one face's catalog and names book say together.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { recipeUri } from "@lararium/mesh/lar-uris";
import { PLACE_WIKIS, recipeRecordStands, type RecipePlane } from "@lararium/mesh/recipe-planes";
import { ownEntry, plainRecordOrNull, type StoredTiddlers } from "@lararium/mesh/stored-value";
import type { HandedWiki } from "@lararium/mesh/handed-wiki";
import type { PlaceBook } from "@lararium/mesh/place-book";

/** The wiki slugs one recipe plane's document stands a recipe for; the floor's always hold the wikis the place holds (`PLACE_WIKIS`). */
export function recipeSlugsOf(tiddlers: Readonly<StoredTiddlers> | null | undefined, plane: RecipePlane): string[] {
  const prefix = recipeUri(plane, "");
  const out: string[] = plane === "floor" ? [...PLACE_WIKIS] : [];
  for (const title of Object.keys(tiddlers ?? {})) {
    if (!title.startsWith(prefix)) continue;
    const slug = title.slice(prefix.length);
    if (slug === "" || slug.includes("/") || out.includes(slug)) continue;
    if (recipeRecordStands(plainRecordOrNull(ownEntry(tiddlers, title)))) out.push(slug);
  }
  return out;
}

/** What one face names: every wiki its catalog holds, those somebody handed over, its own names book (null until it came), and the words that book calls its wikis. */
export interface FaceWikis { readonly slugs: readonly string[]; readonly handed: readonly HandedWiki[]; readonly mine?: PlaceBook | null; readonly words?: ReadonlyMap<string, string> }
