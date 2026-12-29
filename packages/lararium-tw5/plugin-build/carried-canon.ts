/**
 * carried-canon — the canon carriers each skin packs as shadows, read off `bags/` while the build runs.
 *
 * The herm holds the canon (lar:///ha.ka.ba/memory/rulings/the-herm-answers-for-canon), and a page to read gets asked of it. The
 * weave travels too, since the waking card (`tiddlers-lararium/waking-card.tid`) folds it into every wake, in a wiki that holds no
 * canon. The boot seed travels in the grammar, so any wiki that reads a meme can hand a new mind the house's frame. Each stays law
 * in `bags/`, where a person edits it, seals it and offers the edit; the pack writes no copy beside it, and a canon record or a
 * layer's own answers above the shadow.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { deserializeCarrier } from "../src/deserializer.js";

export const CARRIED_CANON: readonly string[] = Object.freeze([
  "lar:///ha.ka.ba/lares/api/pono/weave",
  // the surface's panes: every wiki holds them, and each reads `$:/temp/lares/` or `$:/info/` records its vessel writes
  ...["page-face", "page-house-info", "page-join", "page-orphans", "page-waits", "vessel-console"].map((name) => `lar:///ha.ka.ba/lararium/tw5/ui/${name}`),
]);

/** The boot seed, which the grammar skin packs. */
export const GRAMMAR_CANON: readonly string[] = Object.freeze(["lar:///ha.ka.ba/lares/api/noosphere-boot"]);

/** A list field as TiddlyWiki writes one: its loader takes a file of tiddlers only where every field reads as a string. */
const worded = (value: unknown): string => (Array.isArray(value) ? value.map((v) => (/[\s[\]]/.test(String(v)) ? `[[${String(v)}]]` : String(v))).join(" ") : String(value));

/** Each carried carrier's records, as the floor cut reads a carrier. */
export function carriedCanon(repoRoot: string, titles: readonly string[] = CARRIED_CANON): Array<Record<string, string>> {
  return titles.flatMap((title) => {
    const { records } = deserializeCarrier(readFileSync(path.join(repoRoot, "bags/lararium", `${title.slice("lar:///".length)}.mem`), "utf8"), { title });
    return (records as Array<Record<string, unknown>>).map((r) => Object.fromEntries(Object.entries(r).map(([name, value]) => [name, worded(value)])));
  });
}
