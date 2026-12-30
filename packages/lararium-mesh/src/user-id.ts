/**
 * user-id: the word a face signs its pages by in one wiki.
 *
 * TiddlyWiki stamps each page's author and names each draft from one word, `$:/status/UserName`. A wiki other people read keeps
 * that word for good, so it names a face there and nothing more: twelve hex that everyone may see and nobody can trace to the
 * face's keys, or to the word it signs by in another wiki. What a reader calls that person rests in the reader's own book.
 *
 * It computes from the face's private name (the address secret, `layer-address`), which every device of the face receives sealed at its
 * join and a paper card grows again. So two devices that never met sign alike, and nothing mints a second word.
 *
 *   private name + the wiki's slug, as this face's own catalog holds it  ->  the id
 *
 * THE SLUG NAMES THE WIKI, NEVER THE DOCUMENT ITS PAGES REST IN. A guest stands in the maker's document until the share ends and in its own
 * after, and its pages must go on reading as its own. A handed wiki's slug grows from its maker and its first word (`handedSlugOf`),
 * so no end, leave or return moves it.
 *
 * A place's wiki (the herm, the crossroads) names no writer. A device that holds no private name yet signs nobody.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/user-id
 */
import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { hex, hexToBytes, utf8Bytes } from "./crypto.js";
import { USER_ID_INFO } from "./domains.js";
import { isPlaceWiki } from "./wiki-recipe.js";

export class UserIdRefused extends Error { override readonly name = "UserIdRefused"; }

/** Whether a value has the shape of a person's id in a wiki. */
export const isUserId = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{12}$/.test(value);

/** Whom a face signs as in the wiki its catalog holds under `slug`: twelve hex, or null where it signs nobody. */
export function userIdOf(privateNameHex: string | null | undefined, slug: string): string | null {
  if (!privateNameHex || isPlaceWiki(slug)) return null;
  if (slug.length === 0) throw new UserIdRefused("user-id-blank: no wiki stands under a blank name");
  const secret = hexToBytes(privateNameHex);
  try {
    if (secret.length !== 32) throw new UserIdRefused(`user-id-key: a private name holds 32 bytes, and this one holds ${secret.length}`);
    return hex(hmac(sha256, secret, utf8Bytes(`${USER_ID_INFO}/${slug.normalize("NFC")}`))).slice(0, 12);
  } finally { secret.fill(0); }
}

/** One face as a page may name it: the private name its ids grow from, and the pet names people signed by in words. */
export interface FaceHand { readonly privateName: string | null; readonly petNames: readonly string[] }
/** Every word one face may have signed by in these wikis: its id in each, and its pet names. */
export function handsOf({ privateName, petNames }: FaceHand, slugs: Iterable<string>): ReadonlySet<string> {
  return new Set([...[...slugs].flatMap((slug) => userIdOf(privateName, slug) ?? []), ...petNames.map((name) => name.trim()).filter((name) => name !== "")]);
}
