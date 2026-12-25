/**
 * canon-standing — THE HERM SAYS WHAT ITS ANSWER HOLDS OF CANON, once for every reader: a read door, a page's record port.
 *
 * No reader guesses from a layer's name (a meme's answer names none). The word rides beside a record and never as a field of it, since a
 * field would travel back in a save and land as part of the page.
 */
import { rootAddressOf } from "@lararium/mesh/family";
import { canonFloorOf, FLOOR_BAG, HERM_WIKI_SLUG, isHermWiki } from "@lararium/mesh/wiki-recipe";

/** The bags canon reads from in the herm: the floor's own, which stamps every page the canon cut lays, and the live canon bag. */
export const HERM_CANON: readonly string[] = [FLOOR_BAG, ...canonFloorOf(HERM_WIKI_SLUG)];

/** `held`: canon's own page. `edited`: a page whose edit rests in the herm until residency carries it back into canon. */
export type CanonWord = "held" | "edited";

/** What the herm's record of `title`, answered from `bag`, holds of canon; nothing for a page canon never held, and for any other wiki. */
export async function canonStanding(
  composite: { resolveAll(title: string): Promise<readonly { readonly bagId: string }[]> }, slug: string, bag: string | null, title: string,
): Promise<{ readonly canon?: CanonWord }> {
  if (!isHermWiki(slug) || bag === null) return {};
  if (HERM_CANON.includes(bag)) return { canon: "held" };
  return (await composite.resolveAll(rootAddressOf(title))).some(({ bagId }) => HERM_CANON.includes(bagId)) ? { canon: "edited" } : {};
}
