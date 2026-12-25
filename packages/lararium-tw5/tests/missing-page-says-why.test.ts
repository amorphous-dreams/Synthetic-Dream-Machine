/**
 * A page whose bag still travels says so: the reader at the page and the asker at a door hear the same, and it draws once it lands.
 */
import { describe, expect, test } from "vitest";
import { ARRIVING_PREFIX } from "@lararium/mesh/floor-bag";
import { DAEMON, rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const PAGE = "lar:///ha.ka.ba/lares/docs/on-its-way", ELSEWHERE = "lar:///ha.ka.ba/lares/docs/nobody-wrote", BAG = "lar:///ha.ka.ba/bags/lares";

describe.skipIf(wikiSkip)(`a page still on its way${skipNote}`, () => {
  test("the page and the door both name the bag it travels with, a page nobody wrote reads as before, and arrival draws the page", async () => {
    const r = await rig();
    const tw = r.wiki as any;
    // The herm's offer reads which wiki this copy serves.
    tw.addTiddler({ title: "lar:///ha.ka.ba/lararium/config/current-wiki-draft", text: "lar:///ha.ka.ba/wikis/daemon/working" });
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
    tw.addEventListener("lazyLoad", (title: string) => asked.push(title));
    expect((await r.get({ title: PAGE }))["miss"]).toMatchObject({ arriving: BAG });
    expect((await r.get({ title: PAGE, meme: true }))["miss"]).toMatchObject({ arriving: BAG });
    expect((await r.get({ title: ELSEWHERE }))["miss"]).not.toHaveProperty("arriving");
    expect(asked).toEqual([PAGE, PAGE]);

    // An older copy that stands (a plugin's own, say) draws, and says a newer one still travels.
    tw.addTiddler({ title: PAGE, text: "the older words", "$origin-bag": DAEMON });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(page()).toMatch(/A newer version of this page has not arrived yet\.[^]*the older words/);
    expect((await r.get({ title: PAGE }))["note"]).toBe(`a newer version of this page has not arrived yet; ${BAG} carries it`);

    tw.addTiddler({ title: PAGE, text: "the words themselves", "$origin-bag": DAEMON });
    tw.deleteTiddler(`${ARRIVING_PREFIX}${BAG}`);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(page()).toContain("the words themselves");
    expect(page()).not.toContain("has not arrived yet");
    expect(await r.get({ title: PAGE })).not.toHaveProperty("note");
  }, 60_000);
});
