import { parseAutomergeUrl, type AutomergeUrl, type Repo } from "@automerge/automerge-repo";
import { tiddlerText, type LarDoc } from "./base-doc.js";
import { ownEntry, plainEntries } from "./stored-value.js";
import { isHermWiki, wikiBagUri, wikiSlotUri } from "./wiki-recipe.js";
import { floorSlotTitle } from "./device-daemon-docs.js";
import { findOrThrow } from "./find-or-throw.js";
import { promoteDigest } from "./promote.js";
import { stringifyList } from "./field-form.js";
import type { PromoteItem } from "./promote-door.js";

/**
 * Read a wiki's promotion candidates through its catalog pointers. The herm's working layer belongs to the place, so its pointer reads
 * from the place's daemon document (`floor/slot/herm/working`), whichever face asks. The layers read top first, as the wiki stacks them,
 * and a deleted tiddler offers nothing and hides the copy beneath it.
 */
export function promoteWikiItems(opts: { repo: Repo; catalog: () => LarDoc | null | undefined; place: () => Promise<LarDoc | null | undefined> }): (wiki: string) => Promise<PromoteItem[]> {
  return async wiki => {
    const catalog = opts.catalog();
    const items = new Map<string, PromoteItem>(), seen = new Set<string>();
    const working = wikiSlotUri(wiki, "working"), place = isHermWiki(wiki) ? await opts.place() : null;
    for (const bag of [wikiSlotUri(wiki, "draft"), working, wikiBagUri(wiki)]) {
      const url = tiddlerText(place && bag === working ? ownEntry(place.tiddlers, floorSlotTitle(wiki, "working")) : ownEntry(catalog?.tiddlers, bag));
      if (!url) continue;
      try {
        parseAutomergeUrl(url as AutomergeUrl);
        const handle = await findOrThrow(opts.repo, url, bag);
        for (const [title, record] of plainEntries(handle.doc()?.tiddlers)) {
          if (seen.has(title)) continue;
          seen.add(title);
          if (record.meta?.deleted === true) continue;
          // A list field (`tags`) rides as TW5's own title list, so a StartupAction's tag reads in its code class.
          const fields = Object.fromEntries(Object.entries(record.tiddler).filter(([key, value]) => key !== "title" && key !== "text" && (typeof value === "string" || Array.isArray(value)))
            .map(([key, value]) => [key, Array.isArray(value) ? stringifyList(value) : value])) as Record<string, string>;
          const item = { title, text: typeof record.tiddler.text === "string" ? record.tiddler.text : "", fields };
          items.set(title, { ...item, revision: promoteDigest(item), origin: { seat: "", device: "", session: "" } });
        }
      } catch { /* A missing or malformed pointer contributes no items. */ }
    }
    return [...items.values()];
  };
}
