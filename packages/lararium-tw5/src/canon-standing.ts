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
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { canonFloorOf, FLOOR_BAG, HERM_WIKI_SLUG, isHermWiki } from "@lararium/mesh/wiki-recipe";

import type { CanonOf, CanonWord } from "./bag-of.js";
import { CARRIAGE_PARTS, carriageUri } from "./deserializer.js";
import { ownCalls } from "./meme-ast/ahu-scan.js";

export type { CanonWord } from "./bag-of.js";

/** The bags canon reads from in the herm: the floor's own, which carries every page the canon cut lays, and the live canon bag. */
export const HERM_CANON: readonly string[] = [FLOOR_BAG, ...canonFloorOf(HERM_WIKI_SLUG)];

/**
 * What the herm's pages hold of canon, asked of its layers at once: nothing for a page canon never held, for any other wiki, and for a
 * layer that cannot answer in this breath. A page's text names its sections, canon's own text and the copy that shows alike, so a meme reads
 * `edited` where any of them differs, stands added, or stands hidden.
 */
export function canonOfLayers(layers: Pick<CompositeStore, "standsNow" | "storeForBag" | "layerIds">, slug: string): CanonOf {
  if (!isHermWiki(slug)) return () => undefined;
  type Now = { readNow?(title: string): { record: LarTiddlerRecord | null } };
  const canonNow = (title: string): LarTiddlerRecord | null => {
    for (const bag of [...layers.layerIds].reverse()) {
      if (!HERM_CANON.includes(bag)) continue;
      const record = (layers.storeForBag(bag) as Now | null)?.readNow?.(title).record ?? null;
      if (record !== null && record.meta?.deleted !== true) return record;
    }
    return null;
  };
  const cid = (title: string, record: LarTiddlerRecord | null): string | null => { const entry = floorEntryOf(title, record); return entry && floorEnvelopeCid(entry); };
  const own = (title: string): CanonWord | undefined => {
    const top = layers.standsNow(title);
    if (top === undefined) return undefined;
    const canon = canonNow(title);
    if (canon === null && (top === null || canonNow(rootAddressOf(title)) === null)) return undefined;
    return top !== null && HERM_CANON.includes(top.bagId) || cid(title, top?.record ?? null) === cid(title, canon) ? "held" : "edited";
  };
  return (title, alone = false) => {
    const word = own(title);
    if (alone || word !== "held") return word;
    const pages = new Set([title]);
    for (const page of pages) {
      if (page !== title && own(page) === "edited") return "edited";
      const record = canonNow(page), text = record?.tiddler.text;
      if (record === null) continue;
      if (typeof text === "string") for (const { slot } of ownCalls(page, text)) pages.add(rootAddressOf(page) + slot);
      for (const part of CARRIAGE_PARTS) if (canonNow(carriageUri(page, part)) !== null) pages.add(carriageUri(page, part));
    }
    return word;
  };
}

/** The same word for a door's answer, beside the record; `whole` answers for the meme the title belongs to. */
export function canonStanding(layers: Parameters<typeof canonOfLayers>[0], slug: string, title: string, whole = false): { readonly canon?: CanonWord } {
  const canonOf = canonOfLayers(layers, slug);
  const word = whole ? (title === rootAddressOf(title) ? undefined : canonOf(title, true)) === "edited" ? "edited" : canonOf(rootAddressOf(title)) ?? canonOf(title) : canonOf(title, true);
  return word === undefined ? {} : { canon: word };
}
