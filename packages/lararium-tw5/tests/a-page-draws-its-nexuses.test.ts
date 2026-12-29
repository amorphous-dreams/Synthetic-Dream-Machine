/** A page draws a face's ways to other people's Nexuses: one tiddler for each Nexus and book, and none for a way that left. */
import { expect, test } from "vitest";
import { bootGenesisWiki, genesisNote, genesisSkip } from "./genesis-boot.harness.js";
import { NEXUS_STATE_TITLE, paintNexusWays } from "../src/nexus-panel.js";

test.skipIf(genesisSkip)(`each way and book stands as a tiddler, and leaves with its way${genesisNote}`, async () => {
  const engine = await bootGenesisWiki();
  const wiki = engine.$tw.wiki, listed = (title: string): string[] => wiki.filterTiddlers(`[list[${title}]]`), at = `${NEXUS_STATE_TITLE}/nexus-ford`, book = { bag: "lar:///ha.ka.ba/bags/ford", doc: "automerge:x", keptBy: ["aa", "bb"], pen: "asked" };
  paintNexusWays(engine, { ways: [{ nexus: "nexus-ford", stands: "asked", answer: "sig.card", nym: "cc", link: "none", books: [] }] });
  expect(wiki.getTiddler(at)!.fields).toMatchObject({ stands: "asked", answer: "sig.card", nym: "cc" });
  paintNexusWays(engine, { ways: [{ nexus: "nexus-ford", stands: "open", answer: null, nym: "cc", link: "connected", books: [book] }] });
  expect(listed(NEXUS_STATE_TITLE)).toEqual([at]);
  expect(listed(at)).toEqual([`${at}/${book.bag}`]);
  expect(wiki.getTiddler(`${at}/${book.bag}`)!.fields).toMatchObject({ bag: book.bag, "kept-by": "aa bb", pen: "asked" });
  paintNexusWays(engine, { ways: [] });
  expect([listed(NEXUS_STATE_TITLE), wiki.tiddlerExists(at), wiki.tiddlerExists(`${at}/${book.bag}`)]).toEqual([[], false, false]);
});
