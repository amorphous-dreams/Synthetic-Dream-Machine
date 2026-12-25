/**
 * title-indexer: A PREFIX READS ONLY THE TITLES IT NAMES, in the engine's own order, for the wiki and for a reader's view of it.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const ITERATORS = ["each", "eachShadow", "eachTiddlerPlusShadows", "eachShadowPlusTiddlers"] as const;

describe.skipIf(wikiSkip)(`the title index${skipNote}`, () => {
  let engine: TW5Engine;
  beforeAll(async () => { engine = await bootTestWiki({}); }, 60_000);

  /** What the core's walk answers, against what the index does, for each source a filter may open on. */
  const agree = (prefix: string): void => {
    for (const iterator of ITERATORS) {
      const walked: string[] = [];
      engine.wiki[iterator]((_tiddler: unknown, title: string) => { if (title.startsWith(prefix)) walked.push(title); });
      expect((engine.wiki[iterator] as unknown as { byPrefix(prefix: string): string[] }).byPrefix(prefix), `${iterator} ${prefix}`).toEqual(walked);
    }
  };

  test("RED: it answers as the walk does while titles land, change, shadow and leave", () => {
    const put = (title: string) => engine.setTiddler({ title, text: "x" });
    for (const title of ["pre/b", "pre/A", "pre/a", "pre/a-1", "pre", "prez", "Pre/a"]) put(title);
    agree("pre/");
    put("pre/é"); put("pre/a"); put("$:/core/ui/PageTemplate");
    for (const prefix of ["pre/", "pre", "$:/core/ui/", "nothing", "zz"]) agree(prefix);
    engine.wiki.deleteTiddler("pre/a"); engine.wiki.deleteTiddler("$:/core/ui/PageTemplate");
    for (const prefix of ["pre/", "$:/core/ui/"]) agree(prefix);
  });

  test("RED: the filter reads the index and walks nothing; a negated or caseless one still reads its input", () => {
    const { wiki } = engine, each = wiki.each;
    let walks = 0;
    wiki.each = Object.assign(((callback: Parameters<typeof each>[0]) => { walks++; each.call(wiki, callback); }) as typeof each, each);
    try {
      expect(wiki.filterTiddlers("[prefix[pre/]]")).toEqual(wiki.filterTiddlers("[all[tiddlers]prefix[pre/]]"));
      expect([walks, wiki.filterTiddlers("[prefix[pre/]]").length > 2]).toEqual([0, true]);
      expect(wiki.filterTiddlers("[prefix:caseinsensitive[PRE/a]]")).toContain("Pre/a");
      expect(wiki.filterTiddlers("[enlist[pre/a-1 other]!prefix[pre/]]")).toEqual(["other"]);
      expect(walks).toBe(1);
    } finally { wiki.each = each; }
  });

});
