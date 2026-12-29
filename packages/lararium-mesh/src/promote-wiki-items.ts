import { parseAutomergeUrl, type AutomergeUrl } from "@automerge/automerge-repo";
import { tiddlerText, type LarDoc } from "./base-doc.js";
import { ownEntry, plainEntries } from "./stored-value.js";
import { isHermWiki, wikiBagUri, wikiSlotUri } from "./wiki-recipe.js";
import { layerDocUrl, wikiAddressKey } from "./layer-address.js";
import { floorSlotTitle } from "./device-daemon-docs.js";
import { promoteDigest } from "./promote.js";
import { stringifyList } from "./field-form.js";
import type { PromoteItem } from "./promote-door.js";

/** A standing tiddler as its approval and its set-aside name it: a list field (`tags`) rides as TW5's own title list, so a StartupAction's tag reads in its code class. */
export function promotableOf(title: string, record: { readonly tiddler: Readonly<Record<string, unknown>> }): { title: string; text: string; fields: Record<string, string> } {
  const fields = Object.fromEntries(Object.entries(record.tiddler).filter(([key, value]) => key !== "title" && key !== "text" && (typeof value === "string" || Array.isArray(value)))
    .map(([key, value]) => [key, Array.isArray(value) ? stringifyList(value) : value])) as Record<string, string>;
  return { title, text: typeof record.tiddler["text"] === "string" ? record.tiddler["text"] : "", fields };
}

/** A wiki's own layers by bag, each at the address the face's secret computes; none where no secret stands here. */
async function ownLayers(wiki: string, addressSecret: () => Promise<Uint8Array | null>): Promise<ReadonlyMap<string, string>> {
  const secret = await addressSecret();
  if (secret === null) return new Map();
  try { return new Map((["personal", "working"] as const).map((kind) => [wikiSlotUri(wiki, kind), layerDocUrl(wikiAddressKey(secret, wiki), kind)])); }
  finally { secret.fill(0); }
}

/**
 * Read a wiki's promotion candidates through its catalog pointers. The herm's working layer belongs to the place, so its pointer reads
 * from the place's daemon document (`floor/slot/herm/working`), whichever face asks. Every other wiki's own layers stand at addresses
 * the face's secret computes (`addressSecret`); a layer another maker handed over stands where the catalog says. The layers read top first, as the wiki stacks them, and a deleted tiddler offers nothing and hides the copy beneath it.
 *
 * IT READS WHAT RESTS AND OPENS NOTHING (`read`): a boot asks before the island names its layers' homes, and a document opened
 * then would wait at the place's home, where the face's own words must never rest.
 */
export function promoteWikiItems(opts: { read: (url: string) => Promise<LarDoc | null>; catalog: () => LarDoc | null | undefined; place: () => Promise<LarDoc | null | undefined>; addressSecret: () => Promise<Uint8Array | null> }): (wiki: string) => Promise<PromoteItem[]> {
  return async wiki => {
    const catalog = opts.catalog();
    const items = new Map<string, PromoteItem>(), seen = new Set<string>();
    const working = wikiSlotUri(wiki, "working"), place = isHermWiki(wiki) ? await opts.place() : null;
    const own = isHermWiki(wiki) ? null : await ownLayers(wiki, opts.addressSecret);
    for (const bag of [wikiSlotUri(wiki, "personal"), working, wikiBagUri(wiki)]) {
      const url = tiddlerText(place && bag === working ? ownEntry(place.tiddlers, floorSlotTitle(wiki, "working")) : ownEntry(catalog?.tiddlers, bag)) ?? own?.get(bag);
      if (!url) continue;
      try {
        parseAutomergeUrl(url as AutomergeUrl);
        const doc = await opts.read(url);
        for (const [title, record] of plainEntries(doc?.tiddlers)) {
          if (seen.has(title)) continue;
          seen.add(title);
          if (record.meta?.deleted === true) continue;
          const item = promotableOf(title, record);
          items.set(title, { ...item, revision: promoteDigest(item), origin: { seat: "", device: "", session: "" } });
        }
      } catch { /* A missing or malformed pointer contributes no items. */ }
    }
    return [...items.values()];
  };
}
