/**
 * THE GRAMMAR STANDS ON A RAW WIKI. A raw TiddlyWiki that loads the grammar plugin alone holds no vessel: no face, no door, no
 * store behind a shore, no house notice (the operator, 2026-12-30: raw TiddlyWiki instances count as no Lararium vessels). So a
 * tiddler that rests in the grammar island names nothing only a house provides: no house widget, no house tiddler, no house state.
 * The build already refuses a grammar MODULE that requires a house module (`plugin-build/skins.ts`); this fence holds the same line
 * for the hand-written tiddlers, which class by the island they rest in.
 *
 * Meme: lar:///ha.ka.ba/course/the-grammar-stands-on-a-raw-wiki
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { GRAMMAR_SKIN, LARARIUM_MODULES, LARARIUM_SKIN } from "../plugin-build/skins.js";

const HERE = path.dirname(fileURLToPath(import.meta.url)), PACKAGE = path.resolve(HERE, "..");
/** Every hand-written `.tid` under an island, its generated `src/` aside. */
const tids = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const at = path.join(dir, name);
  if (statSync(at).isDirectory()) return name === "src" ? [] : tids(at);
  return name.endsWith(".tid") ? [at] : [];
});
const titleOf = (file: string): string => /^title: (.+)$/m.exec(readFileSync(file, "utf8"))?.[1]?.trim() ?? "";

/** What only a house provides, as a grammar tiddler could name it. */
/** A house tiddler that covers a core or third-party title names nothing of its own, so it stands aside. */
const houseTitles = tids(path.join(PACKAGE, LARARIUM_SKIN.tiddlersDir)).map(titleOf).filter((title) => title !== "" && !title.startsWith("$:/core/") && !title.startsWith("$:/plugins/") && !title.startsWith("$:/language/") && !title.startsWith("$:/tags/"));
// A `$:/tags/…` title names a place: the grammar may offer the place by its tag while the house holds the tag's own tiddler (its order).
const houseWidgets = LARARIUM_MODULES.flatMap((title) => { const m = /\/widgets\/([a-z0-9-]+)$/.exec(title); return m ? [`<$${m[1]}`] : []; });
/**
 * What only a house writes: its own standing, its notices, a far save's wait, the faces it wears. A tiddler's own interface state
 * (an open panel, a chosen grain) rests under `$:/temp/lares/` and `$:/state/lares/` on any wiki and passes.
 */
const HOUSE_STATE = ["$:/status/lares/", "$:/temp/lares/alert/", "$:/temp/lares/far-waits/", "$:/temp/lares/canon/", "$:/temp/lares/hand/", "$:/temp/lares/faces/", "$:/temp/lares/glass/"];

/** The house things one grammar tiddler names, each once. */
const reaches = (file: string): string[] => {
  const text = readFileSync(file, "utf8");
  return [
    ...houseWidgets.filter((tag) => new RegExp(`${tag.replace(/[$]/g, "\\$")}[\\s/>]`).test(text)),
    ...HOUSE_STATE.filter((prefix) => text.includes(prefix)),
    ...houseTitles.filter((title) => text.includes(title)),
  ];
};

describe("the grammar stands on a raw wiki", () => {
  test("the fence reads real ground: the house island holds titles and widgets to refuse", () => {
    expect(houseTitles.length).toBeGreaterThan(100);
    expect(houseWidgets).toContain("<$action-call");
  });

  test("no tiddler of the grammar island names a house widget, a house tiddler or house state", () => {
    const island = path.join(PACKAGE, GRAMMAR_SKIN.tiddlersDir);
    const offenders = tids(island).flatMap((file) => { const found = reaches(file); return found.length ? [`${path.relative(island, file)} -> ${found.join(" · ")}`] : []; });
    expect(offenders).toEqual([]);
  });

  test("every place a grammar tiddler asks stands named on the grammar's own page of places", () => {
    const island = path.join(PACKAGE, GRAMMAR_SKIN.tiddlersDir), page = readFileSync(path.join(island, "places-a-house-fills.tid"), "utf8");
    const asked = new Set(tids(island).flatMap((file) => [...readFileSync(file, "utf8").matchAll(/tag\[(\$:\/tags\/lares\/[A-Za-z]+)\]/g)].map((hit) => hit[1]!)));
    expect(asked.size).toBeGreaterThan(6);
    expect([...asked].filter((tag) => !page.includes(`\`${tag}\``))).toEqual([]);
  });
});
