/** `lar.bag[]`: a title answers with its bag's address, asked of the layers and carried by no tiddler. */
import { beforeEach, describe, expect, test } from "vitest";
import { CANON, DAEMON, only, rig, type Rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { seatLayerAnswers } from "../src/bag-of.js";
import { canonOfLayers, HERM_CANON } from "../src/canon-standing.js";

let r: Rig;
const ask = (filter: string): string[] => (r.wiki as unknown as { filterTiddlers(filter: string): string[] }).filterTiddlers(filter);

describe.skipIf(wikiSkip)(`lar.bag[]${skipNote}`, () => {
  beforeEach(async () => {
    r = await rig({ shore: true });
    await r.seat(CANON, { title: "Law", text: "canon" }, { title: "Room 4", text: "canon" });
    await r.seat(DAEMON, { title: "Room 4", text: "mine" });
  });

  test("the copy that shows names its bag, and a page moves its answer when it moves", async () => {
    expect(ask("Law [[Room 4]] +[lar.bag[]]")).toEqual([CANON, DAEMON]);
    await r.del({ title: "Room 4", mode: "reveal" });
    expect(ask("[[Room 4]lar.bag[]]")).toEqual([CANON]);
  });

  test("a stamp on the tiddler says nothing: the layers answer", () => {
    r.wiki.addTiddler({ ...r.wiki.getTiddler("Law")!.fields, "$origin-bag": "lar:///ha.ka.ba/bags/elsewhere" });
    expect(ask("[[Law]lar.bag[]]")).toEqual([CANON]);
  });

  test("the engine's own, a title nobody holds, and a layer that cannot answer yet say nothing", () => {
    expect(ask("[[$:/core]] Nowhere +[lar.bag[]]")).toEqual([]);
    Object.assign(r.wiki, { bagOf: () => undefined });
    expect(ask("[[Law]lar.bag[]]")).toEqual([]);
  });

  test("`lar.canon[]` beside it: the page's mark draws the herm's word, and draws nothing where the herm has none", () => {
    Object.assign(r.wiki, { canonOf: (title: string) => (title === "Law" ? "edited" : undefined) });
    const drawn = (title: string): string => (r.wiki as unknown as { renderText(to: string, from: string, text: string): string }).renderText("text/html", "text/vnd.tiddlywiki", `{{${title}||lar:///ha.ka.ba/lararium/tw5/ui/canon-mark}}`);
    expect(drawn("Law")).toContain('data-lar-canon="edited"');
    expect(drawn("Room 4")).not.toContain("data-lar-canon");
  });

  test("`lar.canon[]` answers at a vessel's own engine: the shore seats every answer, and the layers weigh canon by its own calls", async () => {
    expect(typeof (r.wiki as { canonOf?: unknown }).canonOf).toBe("function");
    const origin = { kind: "canon-hydrate", receipt: "system" } as const, layers = new CompositeStore();
    const floor = new MemoryTiddlerStore(HERM_CANON[0]!), mine = new MemoryTiddlerStore("lar:///ha.ka.ba/wikis/herm/working");
    const meme = "<<~ kahea ahu slot=`#/a`>>\n\n<<~ kahea ahu slot=`#/b`>>";
    for (const [title, text] of [["Meme", meme], ["Meme#/a", "a"], ["Meme#/b", "b"], ["Whole", "w"]] as const) await floor.put({ tiddler: { title, text } }, origin);
    await mine.put({ tiddler: { title: "Meme#/a", text: "mine" } }, origin);
    await mine.put({ tiddler: { title: "Mine", text: "mine" } }, origin);
    await layers.addLayer({ bagId: HERM_CANON[0]!, store: floor, writable: false }); await layers.addLayer({ bagId: "lar:///ha.ka.ba/wikis/herm/working", store: mine, writable: true });
    const said = (slug: string): string[] => {
      const unseat = seatLayerAnswers(r.wiki, { bagOf: () => null, canonOf: canonOfLayers(layers, slug) });
      try { return ["Meme", "Meme#/a", "Meme#/b", "Whole", "Mine"].map((title) => ask(`[[${title}]lar.canon[]]`)[0] ?? "-"); } finally { unseat(); }
    };
    expect(said("herm")).toEqual(["edited", "edited", "held", "held", "-"]);
    expect(said("daemon")).toEqual(["-", "-", "-", "-", "-"]);
    await mine.put({ tiddler: { title: "Meme#/a", text: "a" } }, origin);
    expect(said("herm")).toEqual(["held", "held", "held", "held", "-"]);
    await mine.tombstone("Meme#/b", origin);
    expect(said("herm")).toEqual(["edited", "held", "edited", "held", "-"]);
  });

  test("a face that cannot read a bag hears nothing of the titles in it", async () => {
    const heard = async (by?: typeof only): Promise<string> => JSON.stringify(await r.filter({ filter: "Law [[Room 4]] +[lar.bag[]]" }, by));
    expect(await heard()).toMatch(new RegExp(`${CANON}[^]*${DAEMON}`));
    expect(await heard(only)).toContain(DAEMON);
    expect(await heard(only)).not.toContain(CANON);
  });
});
