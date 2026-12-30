/**
 * floor-arriving — A BAG STILL TRAVELLING SAYS SO, IN ONE TIDDLER. While records of a floor bag have not reached this island, its
 * temp layer holds `$:/temp/lares/arriving/<bag address>`: `list` names the titles that lack (none named: the whole bag travels),
 * `version` the index they come from, and the text says it in a sentence. `lacked` (a title list) names those of them the house got asked for and does
 * not hold: the page speaks from its own asking, for the door that closed on it says nothing of why. It leaves as the bag stands whole. The missing-page
 * template and the read door ask these tiddlers alone, so a page still on its way never reads as a page nobody wrote.
 *
 * Meme: lar:///ha.ka.ba/course/canon-arrives-whole
 */
import { ARRIVING_PREFIX, type FloorHold } from "@lararium/mesh/floor-bag";
import { stringifyList } from "@lararium/mesh/field-form";
import { bagUri } from "@lararium/mesh/lar-uris";
import type { ChangeOrigin, LarTiddlerRecord, LarTiddlerStore } from "@lararium/mesh/tiddler-store";

/** The wiki event a reader raises, with the title, when it meets a page still on its way: the island asks for its bytes once more. */
export const PAGE_AWAITED = "lares-page-awaited";

const ORIGIN: ChangeOrigin = { kind: "canon-hydrate", receipt: "floor-arriving" };

/** Keep `temp` saying what `hold` still waits for, from now on. */
export function standArriving(temp: LarTiddlerStore, hold: FloorHold): void {
  let said = new Set<string>();
  const say = (): void => {
    const now = new Set<string>();
    for (const { slug, arriving } of hold.arriving()) {
      const bag = bagUri(slug), title = `${ARRIVING_PREFIX}${bag}`, { version, titles, lacked } = arriving!;
      const text = titles.length === 0 ? `${bag} has not arrived yet.` : `${titles.length === 1 ? "One page" : `${titles.length} pages`} of ${bag} ${titles.length === 1 ? "has" : "have"} not arrived yet.`;
      now.add(title);
      void temp.put({ tiddler: { title, bag, version, list: [...titles], ...(lacked ? { lacked: stringifyList(lacked) } : {}), text } } as unknown as LarTiddlerRecord, ORIGIN);
    }
    for (const title of said) if (!now.has(title)) void temp.remove(title, ORIGIN);
    said = now;
  };
  hold.onArriving(say);
  say();
}

/** The bags still travelling to this wiki, whichever of their pages lack. */
export const arrivingBags = (wiki: { filterTiddlers(filter: string): string[] }): string[] =>
  wiki.filterTiddlers(`[all[tiddlers]prefix[${ARRIVING_PREFIX}]removeprefix[${ARRIVING_PREFIX}]]`);

/** The bag whose arriving tiddler lists `title` in this wiki, or null: the question the missing-page template asks. */
export function arrivingBagOf(wiki: { filterTiddlers(filter: string): string[] }, title: string): string | null {
  if (/[[\]]/.test(title)) return null;
  return wiki.filterTiddlers(`[all[tiddlers]prefix[${ARRIVING_PREFIX}]contains:list[${title}]removeprefix[${ARRIVING_PREFIX}]]`)[0] ?? null;
}
