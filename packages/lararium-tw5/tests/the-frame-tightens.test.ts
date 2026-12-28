/**
 * THE FRAME TIGHTENS. Three small things the first pictures of the whole design showed (lar:///ha.ka.ba/course/the-view-frame-fits-the-dreamdom):
 * the glyphs that open a trail drew near ten pixels and a page's own icon drew twice in view; a section's crumb read faint in
 * italics; and at a phone's width a toolbar button and a draft dial's stop sat under a thumb's reach.
 */
import { beforeAll, describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const read = (name: string): string => readFileSync(new URL(`../tiddlers/${name}`, import.meta.url).pathname, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const rule = (sheet: string, selector: string): string => { const at = sheet.indexOf(`${selector} {`); return at < 0 ? "" : sheet.slice(at, sheet.indexOf("}", at)); };
const phoneOf = (sheet: string): string => [...sheet.matchAll(/@media \(max-width: 600px\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)].map((m) => m[1]!).join("\n");

describe("the trail's glyphs and a section's crumb, in the sheets", () => {
  const edit = read("frame-edit-style.tid"), frame = read("frame-style.tid");
  test("a trail glyph draws taller than the words beside it, with air after it", () => {
    const glyph = rule(edit, ".lar-trail .lar-trail-glyph svg,\n.lar-trail .lar-address-mark svg");
    expect(glyph).toMatch(/width:\s*1\.25em/);
    expect(glyph).toMatch(/height:\s*1\.25em/);
    expect(rule(edit, ".lar-trail > .lar-address-mark")).toMatch(/margin-right:\s*0\.6em/);
  });
  test("a section's crumb stands upright, and its § wears the rubric's ink", () => {
    expect(rule(frame, ".lar-trail .lar-trail-fragment")).not.toMatch(/italic/);
    expect(rule(edit, ".lar-trail-section")).toMatch(/color:\s*<<colour rubric-foreground>>/);
  });
});

describe("thumb sizes at a phone's width, in the sheet", () => {
  const phone = phoneOf(read("frame-grain-style.tid"));
  test("a toolbar button gives a thumb room, in a view frame and in a draft", () => {
    expect(rule(phone, ".tc-tiddler-frame .tc-tiddler-controls button")).toMatch(/min-width:\s*32px/);
    expect(rule(phone, ".tc-tiddler-frame .tc-tiddler-controls button")).toMatch(/min-height:\s*32px/);
  });
  test("a card's toolbar takes a line of its own above the name, and stays drawn", () => {
    const bar = rule(phone, ".tc-tiddler-view-frame .tc-titlebar > .tc-tiddler-controls");
    expect(bar).toMatch(/float:\s*none/);
    expect(bar).toMatch(/display:\s*flex/);
  });
  test("a draft dial's stop widens under a thumb", () => {
    expect(rule(phone, ".tc-tiddler-edit-frame .tc-tiddler-controls .lar-dial button.lar-dial-stop")).toMatch(/padding:\s*0 6px/);
  });
});

describe.skipIf(wikiSkip)(`a page's own icon draws once in view${skipNote}`, () => {
  let e: TW5Engine;
  const PAGE = "lar:///ha.ka.ba/garden/notes/starred", DRAFT = `Draft of '${PAGE}'`;
  const draws = (title: string, template: string): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$tiddler tiddler="${title}"><$transclude $tiddler="${template}" $mode="block"/></$tiddler>` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  beforeAll(async () => {
    e = await bootTestWiki();
    e.setTiddler({ title: PAGE, icon: "$:/core/images/star-filled", text: "seed" });
    e.setTiddler({ title: DRAFT, "draft.of": PAGE, "draft.title": PAGE, icon: "$:/core/images/star-filled", text: "seed" });
    e.setTiddler({ title: "lar:///ha.ka.ba/garden/notes/bare", text: "seed" });
  });
  test("the trail leaves the mark to the title where the page names an icon, and draws it where the page names none", () => {
    const trail = (title: string): string => draws(title, "$:/core/ui/ViewTemplate").split(`<div class="lar-trail`)[1] ?? "";
    expect(trail(PAGE)).not.toContain("lar-address-mark");
    expect(draws(PAGE, "$:/core/ui/ViewTemplate")).toContain("tc-image-star-filled");
    expect(trail("lar:///ha.ka.ba/garden/notes/bare")).toContain("lar-address-mark");
  });
  test("a draft has no title icon, so its address line keeps the page's own", () => {
    expect(draws(DRAFT, "$:/core/ui/EditTemplate")).toMatch(/lar-address-mark[\s\S]*?tc-image-star-filled/);
  });
});
