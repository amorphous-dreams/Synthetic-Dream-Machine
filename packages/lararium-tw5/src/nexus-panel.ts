/**
 * nexus-panel: a face's ways to other people's Nexuses, as state tiddlers a page draws from.
 *
 * `$:/temp/lares/nexuses` lists one tiddler for each Nexus (`stands`: asked · answered · open; `answer`: the text to hand its keeper; `nym`: the face's name there; `link`), and each of those lists the
 * books its realm shares (`bag`, `doc`, `kept-by`, `pen`: yes · asked · no).
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/nexus-panel
 */
import type { TW5Engine } from "./tw5-vm.js";

export const NEXUS_STATE_TITLE = "$:/temp/lares/nexuses";
interface PaintedBook { readonly bag: string; readonly doc: string; readonly keptBy: readonly string[]; readonly pen: string }
interface PaintedWay { readonly nexus: string; readonly stands: string; readonly answer: string | null; readonly nym: string | null; readonly link: string; readonly books: readonly PaintedBook[] }

/** Draw every way anew. A way or a book that left takes its tiddler with it. An answer of another shape paints nothing. */
export function paintNexusWays(tw5: Pick<TW5Engine, "$tw" | "setTiddler">, { ways }: Readonly<Record<string, unknown>>): void {
  if (!Array.isArray(ways)) return;
  const { wiki } = tw5.$tw, drawn = new Map<string, Record<string, string | string[]>>(), tops: string[] = [];
  for (const { nexus, stands, answer, nym, link, books } of ways as readonly PaintedWay[]) {
    const title = `${NEXUS_STATE_TITLE}/${nexus}`, shelf = books.map(({ bag }) => `${title}/${bag}`);
    tops.push(title); drawn.set(title, { nexus, stands, answer: answer ?? "", nym: nym ?? "", link, list: shelf });
    for (const { bag, doc, keptBy, pen } of books) drawn.set(`${title}/${bag}`, { nexus, bag, doc, "kept-by": keptBy.join(" "), pen });
  }
  for (const title of wiki.filterTiddlers(`[all[tiddlers]prefix[${NEXUS_STATE_TITLE}/]]`)) if (!drawn.has(title)) wiki.deleteTiddler(title);
  for (const [title, fields] of drawn) tw5.setTiddler({ title, ...fields });
  tw5.setTiddler({ title: NEXUS_STATE_TITLE, list: tops });
}
