/** The mesh's one table for the slots of an address, run by TiddlyWiki's own module loader, with the shared file packed as a cjs tiddler. */
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { beforeAll, describe, expect, test } from "vitest";
import type * as Shore from "@lararium/mesh/names-at-the-shore";
import { cases, slots } from "../../lararium-mesh/tests/names-at-the-shore.cases.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const TITLE = "$:/test/names-at-the-shore.js", JO = "0123456789ab", TITA = "bf7c7adfb525";
type Loader = { modules: { define(title: string, type: string, code: string): void; execute(title: string): typeof Shore } };

describe.skipIf(wikiSkip)(`one rule reads every slot inside a TiddlyWiki${skipNote}`, () => {
  let shore: typeof Shore, engine: Awaited<ReturnType<typeof bootTestWiki>>;
  beforeAll(async () => {
    const packed = await build({ entryPoints: [fileURLToPath(import.meta.resolve("@lararium/mesh/names-at-the-shore"))], bundle: true, write: false, format: "cjs", platform: "neutral" });
    engine = await bootTestWiki();
    const tw = (engine as unknown as { $tw: Loader }).$tw;
    // TiddlyWiki reads a module off its tiddler, and the house's module gate reads that tiddler too.
    engine.setTiddler({ title: TITLE, type: "application/javascript", "module-type": "library", text: packed.outputFiles[0]!.text });
    tw.modules.define(TITLE, "library", packed.outputFiles[0]!.text);
    shore = tw.modules.execute(TITLE);
  });

  test.each(cases)("%s: %j names %s by its %s", (slot, word, thing, by) => {
    expect({ ...shore.readSlot(word, slots[slot]) }).toEqual({ found: "one", thing, by });
  });

  test("the house's own filters read people by it: an id first, a name in any case, an unknown id shortened", () => {
    engine.setTiddler({ title: `$:/lares/names/${TITA}`, caption: "Tita" });
    engine.setTiddler({ title: "$:/lares/names/81b0e2c8ae58", caption: JO });
    const ask = (filter: string): string[] => engine.wiki.filterTiddlers(filter);
    expect(ask(`[[${TITA}]lar.who.name[]] =[[${JO}]lar.who.name[]] =[[steward]lar.who.name[]]`)).toEqual(["Tita", JO.slice(0, 8), "steward"]);
    expect([ask("[[tita]lar.who.ids[]]"), ask(`[[${JO}]lar.who.ids[]]`), ask("[[nobody]lar.who.ids[]]")]).toEqual([[TITA], [JO], []]);
  });
});
