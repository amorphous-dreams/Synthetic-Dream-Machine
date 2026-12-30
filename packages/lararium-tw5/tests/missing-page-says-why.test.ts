/**
 * A page whose bag still travels says so: the reader at the page and the asker at a door hear the same, and it draws once it lands.
 */
import { describe, expect, test } from "vitest";
import { PAGE_AWAITED, standArriving } from "../src/floor-arriving.js";
import { ARRIVING_PREFIX, floorBag, floorHold } from "@lararium/mesh/floor-bag";
import { rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const PAGE = "lar:///ha.ka.ba/lares/docs/on-its-way", ELSEWHERE = "lar:///ha.ka.ba/lares/docs/nobody-wrote", BAG = "lar:///ha.ka.ba/bags/lares";

describe.skipIf(wikiSkip)(`a page still on its way${skipNote}`, () => {
  test("the page and the door both name the bag it travels with, a page nobody wrote reads as before, and arrival draws the page", async () => {
    const r = await rig();
    const tw = r.wiki as any;
    // The herm's offer reads which wiki this copy serves.
    tw.addTiddler({ title: "lar:///ha.ka.ba/lararium/config/current-wiki-temp", text: "lar:///ha.ka.ba/wikis/daemon/temp" });
    tw.addTiddler({ title: `${ARRIVING_PREFIX}${BAG}`, list: [PAGE], text: "One page has not arrived yet." });
    const body = (title: string) => {
      const doc = r.engine.$tw.fakeDocument as any, box = doc.createElement("div");
      const widget = tw.makeWidget(tw.parseText("text/vnd.tiddlywiki", "<$transclude $tiddler='$:/core/ui/ViewTemplate' $mode='block'/>"), { document: doc, variables: { currentTiddler: title, storyTiddler: title } });
      widget.render(box, null);
      tw.addEventListener("change", (changes: unknown) => widget.refresh(changes));
      return () => String(box.innerHTML);
    };
    const page = body(PAGE), absent = body(ELSEWHERE);
    expect(page()).toContain(`This page has not arrived yet. It travels with ${BAG}`);
    expect(page()).not.toMatch(/look for it there|to create it/);
    expect(absent()).not.toContain("has not arrived yet");
    expect(absent()).toContain("look for it there");

    const asked: string[] = [];
    tw.addEventListener(PAGE_AWAITED, (title: string) => asked.push(title));
    expect((await r.get({ title: PAGE }))["miss"]).toMatchObject({ arriving: BAG });
    expect((await r.get({ title: PAGE, meme: true }))["miss"]).toMatchObject({ arriving: BAG });
    expect((await r.get({ title: ELSEWHERE }))["miss"]).not.toHaveProperty("arriving");
    expect(asked).toEqual([PAGE, PAGE]);

    // An older copy that stands (a plugin's own, say) draws, and says a newer one still travels.
    tw.addTiddler({ title: PAGE, text: "the older words" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(page()).toMatch(/A newer version of this page has not arrived yet\.[^]*the older words/);
    expect((await r.get({ title: PAGE }))["note"]).toBe(`a newer version of this page has not arrived yet; ${BAG} carries it`);

    tw.addTiddler({ title: PAGE, text: "the words themselves" });
    tw.deleteTiddler(`${ARRIVING_PREFIX}${BAG}`);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(page()).toContain("the words themselves");
    expect(page()).not.toContain("has not arrived yet");
    expect(await r.get({ title: PAGE })).not.toHaveProperty("note");
  });

  test("a page the house got asked for and lacks reads apart from one still travelling, and leaves the list once it comes", async () => {
    const r = await rig(), tw = r.wiki as any, SPACED = "A page with spaces";
    const temp = { put: async (record: any) => { tw.addTiddler(record.tiddler); }, remove: async (title: string) => { tw.deleteTiddler(title); } };
    const waits = (titles: string[], lacked?: string[]) => [floorBag("lares", {}, {}, async () => null, { version: "v", titles, ...(lacked ? { lacked } : {}) })];
    const hold = floorHold(waits([PAGE, SPACED]));
    standArriving(temp as never, hold);
    const lacked = (title: string): string[] => tw.filterTiddlers(`[all[tiddlers]prefix[${ARRIVING_PREFIX}]contains:lacked[${title}]removeprefix[${ARRIVING_PREFIX}]]`);
    expect([lacked(PAGE), lacked(SPACED)]).toEqual([[], []]);
    hold.swap(waits([PAGE, SPACED], [SPACED]));
    expect([lacked(PAGE), lacked(SPACED)]).toEqual([[], [BAG]]);
    hold.swap(waits([PAGE]));
    expect(lacked(SPACED)).toEqual([]);
    hold.swap([]);
    expect(tw.tiddlerExists(`${ARRIVING_PREFIX}${BAG}`)).toBe(false);
  });
  test("the page says which of the two holds: still travelling, or asked of a house that lacks it; the lack speaks first and promises no arrival", async () => {
    const r = await rig(), tw = r.wiki as any, LACKED = "lar:///ha.ka.ba/lares/docs/the-house-lacks";
    tw.addTiddler({ title: "lar:///ha.ka.ba/lararium/config/current-wiki-temp", text: "lar:///ha.ka.ba/wikis/daemon/temp" });
    // A lacked title stands in `list` and in `lacked` both, as `floor-arriving` writes it.
    tw.addTiddler({ title: `${ARRIVING_PREFIX}${BAG}`, list: [PAGE, LACKED], lacked: r.engine.$tw.utils.stringifyList([LACKED]), text: "Two pages have not arrived yet." });
    const body = (title: string) => {
      const doc = r.engine.$tw.fakeDocument as any, box = doc.createElement("div");
      const widget = tw.makeWidget(tw.parseText("text/vnd.tiddlywiki", "<$transclude $tiddler='$:/core/ui/ViewTemplate' $mode='block'/>"), { document: doc, variables: { currentTiddler: title, storyTiddler: title } });
      widget.render(box, null);
      tw.addEventListener("change", (changes: unknown) => widget.refresh(changes));
      return () => String(box.textContent);
    };
    const lacked = body(LACKED), travelling = body(PAGE);
    expect(lacked()).toContain(`The house you asked for ${BAG} does not hold this page's words. It may gain them later; nothing you wrote stands at risk.`);
    expect(lacked()).not.toMatch(/has not arrived yet|as soon as it lands|look for it there|to create it/);
    expect(travelling()).toContain(`This page has not arrived yet. It travels with ${BAG}`);
    expect(travelling()).not.toContain("does not hold this page's words");
    // A later answer that brings the page takes it off `lacked`: the page reads as travelling until it lands.
    tw.addTiddler({ title: `${ARRIVING_PREFIX}${BAG}`, list: [PAGE, LACKED], text: "Two pages have not arrived yet." });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(lacked()).toContain("This page has not arrived yet");
  });
});
