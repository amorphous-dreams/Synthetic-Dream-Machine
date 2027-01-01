/** ONE PRESS OPENS A LENT WIKI: the house makes the wiki, lays the book once the wiki stands in the switcher, then opens it. */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { openLent, lentSlug } from "../src/modules/open-lent-wiki.js";
import { paintNexusWays } from "../src/nexus-panel.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const VERB = "lar:///lararium.local.vm/verb/", BAG = "lar:///ha.ka.ba/bags/ford", SWITCHER = "$:/temp/lares/switcher";
const turn = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
const way = (nexus: string) => ({ nexus, stands: "open", answer: null, nym: "n", link: "none", books: [{ bag: BAG, doc: "automerge:x", keptBy: [], pen: "no" }] });

describe.skipIf(!!wikiSkip)(`a lent wiki opens${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki(); });

  test("the slug stands apart from the lent book's own name, and apart for two Nexuses that lend one name", () => {
    paintNexusWays(e, { ways: [way("nexus-a"), way("nexus-b")] });
    expect([lentSlug(e.wiki as never, BAG, "nexus-a"), lentSlug(e.wiki as never, BAG, "nexus-b")]).toEqual(["ford-shore", "ford-shore-2"]);
    paintNexusWays(e, { ways: [] });
  });

  test("the book is laid only once the wiki stands, and the wiki opens after", async () => {
    const tw = e.$tw as any, opened: string[] = [];
    paintNexusWays(e, { ways: [way("nexus-a")] });
    e.setTiddler({ title: SWITCHER, list: [] });
    await turn();
    openLent(tw, { bag: BAG, nexus: "nexus-a" }, (word) => opened.push(word));
    expect({ ...e.wiki.getTiddler(`${VERB}init-wiki`)!.fields }).toMatchObject({ verb: "init-wiki", "lares-dispatch": "1", "arg-slug": "ford-shore", "arg-new-realm": "ford-shore" });
    await turn();
    expect([e.wiki.tiddlerExists(`${VERB}add-bag`), opened]).toEqual([false, []]);
    e.setTiddler({ title: SWITCHER, list: ["ford-shore"] });
    await turn();
    expect({ ...e.wiki.getTiddler(`${VERB}add-bag`)!.fields }).toMatchObject({ verb: "add-bag", "lares-dispatch": "1", "arg-slug": "ford-shore", "arg-bagUrl": BAG });
    expect(opened).toEqual(["ford-shore"]);
  });
});
