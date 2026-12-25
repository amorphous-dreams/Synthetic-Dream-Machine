/**
 * carried-canon — the canon carriers the house skin packs as shadows, read off `bags/` while the build runs.
 *
 * The herm holds the canon (lar:///ha.ka.ba/memory/rulings/the-herm-answers-for-canon), and a page to read gets asked of it. A
 * template that draws a wiki's own live records must stand where those records rest, so it travels in the plugin every wiki loads.
 * The carrier in `bags/` stays the one source: the pack writes no copy beside it, and a canon record or a layer's own answers above
 * the shadow.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { deserializeCarrier } from "../src/deserializer.js";

/** The waking card, and the weave it folds into itself: a wake draws both over a spirit's own records. */
const WAKING: readonly string[] = ["lar:///ha.ka.ba/lares/templates/waking-card", "lar:///ha.ka.ba/lares/api/pono/weave"];

const GLASS = "lar:///ha.ka.ba/lararium/tw5/ui/glass";
/**
 * The page's chrome: TiddlyWiki gathers each by a system tag (a page control, a toolbar button, an info tab, a control panel
 * tab, a stylesheet, a palette command, a palette), and each acts on the records of the wiki it stands in. The untagged
 * carriers travel with the tagged one that opens them. The herm hands another wiki `$:/` titles alone, so these reach a wiki
 * by the plugin or never.
 */
export const CARRIED_CHROME: readonly string[] = Object.freeze([
  // The herm pulled out as a window: its button, the window, and the two tabs the window lists beside the wiki switcher.
  `${GLASS}/herm-button`, `${GLASS}/herm-window`, `${GLASS}/herm-vessel`, `${GLASS}/herm-waits`, `${GLASS}/palette-herm-window`,
  // A title's layers: the info tab, the page that reads a title hidden here, the button that hides one.
  `${GLASS}/layers`, `${GLASS}/hidden-here`, `${GLASS}/palette-layers`, `${GLASS}/kapae-button`,
  // Where windows rest on each device: the control panel tab and the stylesheet that reads its choice.
  `${GLASS}/layout-settings`, `${GLASS}/dock-styles`,
  // A spirit's streams drawn as a graph, and the dry raise: both read this wiki's own records.
  `${GLASS}/spirit-graph`, `${GLASS}/palette-spirit-graph`, `${GLASS}/palette-kukulu-preview`,
  // The house's acts: the list, which reads this wiki and the herm beside it, and the command that opens it.
  `${GLASS}/house-acts`, `${GLASS}/palette-house-acts`,
  // The house palettes: a wiki's `$:/palette` names the `#/palette` slot of one.
  "lar:///ha.ka.ba/lararium/tw5/palette/gruvbox-dark", "lar:///ha.ka.ba/lararium/tw5/palette/gruvbox-light",
]);

export const CARRIED_CANON: readonly string[] = Object.freeze([...WAKING, ...CARRIED_CHROME]);

/** A list field as TiddlyWiki writes one: its loader takes a file of tiddlers only where every field reads as a string. */
const worded = (value: unknown): string => (Array.isArray(value) ? value.map((v) => (/[\s[\]]/.test(String(v)) ? `[[${String(v)}]]` : String(v))).join(" ") : String(value));

/** Each carried carrier's records, as the floor cut reads a carrier. */
export function carriedCanon(repoRoot: string): Array<Record<string, string>> {
  return CARRIED_CANON.flatMap((title) => {
    const { records } = deserializeCarrier(readFileSync(path.join(repoRoot, "bags/lararium", `${title.slice("lar:///".length)}.mem`), "utf8"), { title });
    return (records as Array<Record<string, unknown>>).map((r) => Object.fromEntries(Object.entries(r).map(([name, value]) => [name, worded(value)])));
  });
}
