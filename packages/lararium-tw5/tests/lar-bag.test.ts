/** `lar.bag[]`: a title answers with its bag's address, asked of the layers and carried by no tiddler. */
import { beforeEach, describe, expect, test } from "vitest";
import { CANON, DAEMON, only, rig, type Rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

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

  test("a face that cannot read a bag hears nothing of the titles in it", async () => {
    const heard = async (by?: typeof only): Promise<string> => JSON.stringify(await r.filter({ filter: "Law [[Room 4]] +[lar.bag[]]" }, by));
    expect(await heard()).toMatch(new RegExp(`${CANON}[^]*${DAEMON}`));
    expect(await heard(only)).toContain(DAEMON);
    expect(await heard(only)).not.toContain(CANON);
  });
});
