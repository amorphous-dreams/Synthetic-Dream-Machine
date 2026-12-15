/**
 * spirit-shrine/title-slug — A title only proposes: the slug a pet name takes and whether an entry names a title.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

import { PET_NAME } from "./words.js";

/** The longest slug a pet name holds. */
export const SLUG_CHARS = 62;
/**
 * A SPIRIT-NAME TITLE NAMES ITS PET BEFORE THE FIRST `:` (lar:///ha.ka.ba/memory/rulings/session-names-carry-no-at-host):
 * `ahi-nalu:familiar/house.learns.forgetting` reads as `ahi-nalu`, and a turn frame's `lar://<pet>:<grant>@<host>/<bearing>`
 * the same way. Any other title reads whole. The hooks' `petPart` (lares-spirit-core.mjs) reads by the same pattern.
 */
export const petPart = (title: string): string => {
  const text = title.trim();
  const m = /^(?:lar:\/\/)?([^\s:/@]+):[^\s:/@]+(?:@[^\s/]+)?\/\S*$/.exec(text);
  return m ? m[1]! : text;
};
/** A title's whole slug, uncut: a slug past `SLUG_CHARS` would collide once cut, so it names no familiar. */
export const rawSlug = (title: string): string => petPart(title).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
/** A slug of a title, as a pet name reads; null where none forms, or where it runs past a pet name's length. */
export const titleSlug = (title: string): string | null => {
  const slug = rawSlug(title);
  return slug.length <= SLUG_CHARS && PET_NAME.test(slug) ? slug : null;
};
/** Does a record name this title as its own: its `aliases` field, or a recognition line in its #/intent body (`named by`, `renames`, `alias`)? */
export function namesTitleIn(fields: Readonly<Record<string, string>>, entryBody: string, title: string): boolean {
  const want = title.trim().toLowerCase();
  if ((fields["aliases"] ?? "").split(/[,;\n]/).some((a) => a.trim().toLowerCase() === want)) return true;
  return entryBody.split("\n").some((line) => /named by|renames?|alias/i.test(line) && line.toLowerCase().includes(want));
}
