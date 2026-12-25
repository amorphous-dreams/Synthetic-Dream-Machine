/**
 * canon-standing — WHAT THE HERM'S ANSWER HOLDS OF CANON, once for every reader: a read door, a page's record port.
 *
 * Git says (lar:///ha.ka.ba/memory/rulings/git-says-what-canon-holds): canon's own record answers whether canon holds a page, and the two
 * CIDs whether the page still says canon's words. `$origin-bag`, stamped on the wiki's copy, decides nothing here, since any write may drop
 * it. The word rides beside a record and never as a field of it: a field would travel back in a save and land as part of the page.
 */
import { rootAddressOf } from "@lararium/mesh/family";
import { floorEnvelopeCid } from "@lararium/mesh/floor-envelope";
import { floorEntryOf } from "@lararium/mesh/floor-manifest";
import type { CompositeStore } from "@lararium/mesh/composite-store";
import { canonFloorOf, FLOOR_BAG, HERM_WIKI_SLUG, isHermWiki } from "@lararium/mesh/wiki-recipe";

/** The bags canon reads from in the herm: the floor's own, which carries every page the canon cut lays, and the live canon bag. */
export const HERM_CANON: readonly string[] = [FLOOR_BAG, ...canonFloorOf(HERM_WIKI_SLUG)];

/** `held`: canon's own words. `edited`: a page whose edit rests in the herm until residency carries it back into canon. */
export type CanonWord = "held" | "edited";

/**
 * What the herm's page at `title` holds of canon; nothing for a page canon never held, and for any other wiki. `whole` weighs the whole
 * meme: one slot edited, added or taken away makes an edited meme.
 */
export async function canonStanding(
  composite: Pick<CompositeStore, "resolveAll" | "resolveLayered" | "listVisible" | "storeForBag">, slug: string, title: string, whole = false,
): Promise<{ readonly canon?: CanonWord }> {
  if (!isHermWiki(slug)) return {};
  const root = rootAddressOf(title);
  const canonOf = async (page: string) => (await composite.resolveAll(page)).find(({ bagId }) => HERM_CANON.includes(bagId)) ?? null;
  if (await canonOf(root) === null && await canonOf(title) === null) return {};
  const cid = (page: string, record: Parameters<typeof floorEntryOf>[1]): string | null => { const entry = floorEntryOf(page, record); return entry && floorEnvelopeCid(entry); };
  const pages = new Set([title]);
  if (whole) {
    pages.add(root);
    for (const store of [composite, ...HERM_CANON.map((bag) => composite.storeForBag(bag))]) {
      for (const page of await store?.listVisible(`${root}#`) ?? []) if (page.startsWith(`${root}#`)) pages.add(page);
    }
  }
  for (const page of pages) {
    const top = await composite.resolveLayered(page);
    if (top !== null && HERM_CANON.includes(top.bagId)) continue;
    if (cid(page, top?.record) !== cid(page, (await canonOf(page))?.record)) return { canon: "edited" };
  }
  return { canon: "held" };
}
