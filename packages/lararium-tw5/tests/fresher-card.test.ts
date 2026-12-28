/** `lar:///carriage.fresher.reads` draws a wiki's working copies whose canon moved past their base, off the wiki's own layers. */
import { beforeAll, describe, expect, test } from "vitest";
import { carrierHashOf } from "@lararium/mesh/carrier-form";
import { seatFresher } from "../src/override-bases.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { callRig, only, restCarrier, rig, type CallRig, type Rig } from "./door-rig.js";
import { houseCarrier, skipNote, wikiSkip } from "./test-wiki.js";

const CARD = "lar:///carriage.fresher.reads", BOOK = "lar:///ha.ka.ba/bags/shelf", WORKING = "lar:///ha.ka.ba/wikis/shelf/working";
const hash = (title: string, text: string): string => carrierHashOf({ title, text });
const short = (whole: string): string => `${whole.slice(0, 23)}…`;

describe.skipIf(wikiSkip)(`the fresher page${skipNote}`, () => {
  let r: CallRig, shelf: Rig;
  const said = async (params: Record<string, unknown> = {}, surface = "mcp"): Promise<string> => String((await r.on(surface, CARD, params))["human"]);
  const copy = async (title: string, canon: string | null, mine: string, base?: string): Promise<void> => {
    if (canon !== null) await shelf.seat(BOOK, { title, text: canon });
    await shelf.composite.storeForBag(WORKING)!.put({ tiddler: { title, text: mine }, meta: base === undefined ? {} : { overrideBase: base } }, shelf.ORIGIN);
    shelf.wiki.addTiddler({ title, text: mine } as never);
  };
  beforeAll(async () => {
    shelf = await rig({ as: "fresher shelf" });
    shelf.composite.addLayer({ bagId: BOOK, store: new MemoryTiddlerStore(BOOK), writable: false });
    shelf.composite.addLayer({ bagId: WORKING, store: new MemoryTiddlerStore(WORKING), writable: true });
    r = await callRig({ cards: [CARD], wikis: { shelf }, plain: true });
    await r.seatCanon(shelf, CARD);
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    for (const at of [r, shelf]) seatFresher(at.wiki, at.composite);
  });

  test("a wiki whose copies all hold their base says so, and a plain page never counts", async () => {
    await copy("held", "canon says", "mine says", hash("held", "canon says"));
    await copy("mine alone", null, "only a hand wrote this");
    await copy("same", "one text", "one text");
    for (const surface of ["cli", "mcp", "console", "tw5"]) expect(await said({ title: "lar://shelf/" }, surface)).toBe("fresher: no working copy here shadows a fresher canon record");
    expect(await said()).toBe("fresher: no working copy here shadows a fresher canon record");
  });

  test("each copy canon moved past names both hashes, and a copy with no base stands for review", async () => {
    await copy("moved on", "canon's new words", "mine", hash("moved on", "canon's old words"));
    await copy("canon let go", null, "mine", hash("canon let go", "once"));
    await copy("no base", "canon differs", "mine");
    expect((await said({ title: "lar://shelf/" })).split("\n")).toEqual([
      "fresher: working copies that shadow a fresher canon record, 2 (base -> canon now):",
      `  canon let go  ${short(hash("canon let go", "once"))} -> (none)`,
      `  moved on  ${short(hash("moved on", "canon's old words"))} -> ${short(hash("moved on", "canon's new words"))}`,
      "fresher: working copies that name no base and differ from canon, 1 (review each, it may hide fresher canon):",
      `  no base  base unknown -> ${short(hash("no base", "canon differs"))}`,
    ]);
    const cut = await said({ title: "lar://shelf/", limit: 1 });
    expect(cut).toContain("1 more stand unshown");
    expect(cut).not.toContain("  moved on");
    expect(await said(), "the daemon wiki answers for its own copies alone").not.toContain("moved on");
  });

  test("a reader with no reach on either layer hears no hash of it", async () => {
    expect((await shelf.filter({ filter: "[all[tiddlers]lar.fresher[]jsonget[title]]" })).titles).toEqual(["canon let go", "moved on", "no base"]);
    expect((await shelf.filter({ filter: "[[moved on]lar.fresher[]]" }, only)).titles).toEqual([]);
  });

  test("a layer that cannot answer now counts aloud, never as a copy that holds", async () => {
    await restCarrier(shelf, WORKING, CARD, houseCarrier(CARD));
    const store = shelf.composite.storeForBag(BOOK)!;
    Object.defineProperty(store, "readNow", { value: undefined, configurable: true });
    try { expect(await said({ title: "lar://shelf/" })).toMatch(/title\(s\) rest on a layer that cannot answer in this breath/); }
    finally { delete (store as unknown as Record<string, unknown>)["readNow"]; }
  });
});
