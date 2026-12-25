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

/** The waking card, the hearing it shows and the weave it folds into itself: a wake draws all three over a spirit's own records. */
export const CARRIED_CANON: readonly string[] = Object.freeze([
  "lar:///ha.ka.ba/lares/templates/waking-card",
  "lar:///ha.ka.ba/lares/templates/hearing",
  "lar:///ha.ka.ba/lares/api/pono/weave",
]);

/** A list field as TiddlyWiki writes one: its loader takes a file of tiddlers only where every field reads as a string. */
const worded = (value: unknown): string => (Array.isArray(value) ? value.map((v) => (/[\s[\]]/.test(String(v)) ? `[[${String(v)}]]` : String(v))).join(" ") : String(value));

/** Each carried carrier's records, as the floor cut reads a carrier. */
export function carriedCanon(repoRoot: string): Array<Record<string, string>> {
  return CARRIED_CANON.flatMap((title) => {
    const { records } = deserializeCarrier(readFileSync(path.join(repoRoot, "bags/lararium", `${title.slice("lar:///".length)}.mem`), "utf8"), { title });
    return (records as Array<Record<string, unknown>>).map((r) => Object.fromEntries(Object.entries(r).map(([name, value]) => [name, worded(value)])));
  });
}
