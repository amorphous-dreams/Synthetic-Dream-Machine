/**
 * THE EDIT FRAME LEADS WITH THE TEXT. A draft opens on its words; the address rests beneath them on one small line. No word
 * stands before the editor, as TiddlyWiki sets none before a title: the core's own permalink image leads the line and says what the
 * line holds on its hover. The core's own title editor draws that line, so its rename warnings and its relink choice stand unchanged.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const PAGE = "lar:///ha.ka.ba/garden/notes/first-seed", DRAFT = `Draft of '${PAGE}'`;

describe.skipIf(wikiSkip)(`the edit frame${skipNote}`, () => {
  let e: TW5Engine;
  const frame = (draft: string): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$tiddler tiddler="${draft}"><$transclude $tiddler="$:/core/ui/EditTemplate" $mode="block"/></$tiddler>` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  const ask = (filter: string): string[] => e.wiki.filterTiddlers(filter) as string[];

  beforeAll(async () => {
    e = await bootTestWiki();
    e.setTiddler({ title: PAGE, text: "seed words" });
    e.setTiddler({ title: DRAFT, "draft.of": PAGE, "draft.title": PAGE, text: "seed words" });
  });

  test("the words' box stands above the address, and the tags beneath both", () => {
    const html = frame(DRAFT);
    const body = html.indexOf("<textarea"), rests = html.indexOf(`<div class="lar-rests-at">`), address = html.indexOf(`<input class="tc-titlebar`), tags = html.indexOf(`<div class="tc-edit-tags">`);
    for (const [word, at] of Object.entries({ body, rests, address, tags })) expect(at, word).toBeGreaterThan(-1);
    expect(body).toBeLessThan(rests);
    expect(rests).toBeLessThan(address);
    expect(address).toBeLessThan(tags);
  });

  test("the address line wears no key: a pressable mark with a hover (the core's permalink image here) leads exactly one title editor", () => {
    const html = frame(DRAFT);
    expect(html).not.toContain("rests at<");
    expect(html).not.toContain("lar-rests-at-label");
    expect(html.match(/<input class="tc-titlebar/g)).toHaveLength(1);
    expect(html).toMatch(/<span class="lar-rests-at-mark"><button[^>]*class="[^"]*lar-address-press[^"]*"[^>]*><span[^>]*class="lar-address-mark"[^>]*><svg[^>]*tc-image-permalink-button[\s\S]*?<\/svg><\/span><\/button>[\s\S]*?<\/span><input class="tc-titlebar[^>]*value="lar:\/\/\/ha\.ka\.ba\/garden\/notes\/first-seed"/);
    expect(html).toMatch(/<span[^>]*class="lar-address-mark"[^>]*title="[^"]+"/);
  });

  test("every segment the core's edit frame lists still draws, each once, and the title segment draws the core's own editor", () => {
    const order = ask("[all[shadows+tiddlers]tag[$:/tags/EditTemplate]!has[draft.of]]");
    for (const segment of ["controls", "title", "tags", "shadow", "body", "type", "fields"]) expect(order.filter((title) => title === `$:/core/ui/EditTemplate/${segment}`), segment).toHaveLength(1);
    expect(order).toContain("$:/core/ui/ViewTemplate/classic");
    expect(order.indexOf("$:/core/ui/EditTemplate/body")).toBeLessThan(order.indexOf("$:/core/ui/EditTemplate/title"));
    expect(e.wiki.getTiddlerText("$:/core/ui/EditTemplate/title")).toContain(`$subtiddler="$:/core/ui/EditTemplate/title"`);
  });

  test("a draft that takes another address still warns where that address holds a page", () => {
    e.setTiddler({ title: "lar:///ha.ka.ba/garden/notes/taken", text: "held" });
    e.setTiddler({ title: "Draft of 'moving'", "draft.of": PAGE, "draft.title": "lar:///ha.ka.ba/garden/notes/taken", text: "seed words" });
    expect(frame("Draft of 'moving'")).toContain("tc-message-box");
  });
});
