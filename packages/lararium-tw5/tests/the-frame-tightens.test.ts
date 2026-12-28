/**
 * THE FRAME TIGHTENS. Three small things the first pictures of the whole design showed (lar:///ha.ka.ba/course/the-view-frame-fits-the-dreamdom):
 * the glyphs that open a trail drew near ten pixels; a section's crumb read faint in
 * italics; and at a phone's width a toolbar button and a draft dial's stop sat under a thumb's reach.
 */
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";

const read = (name: string): string => readFileSync(new URL(`../tiddlers/${name}`, import.meta.url).pathname, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const rule = (sheet: string, selector: string): string => { const at = sheet.indexOf(`${selector} {`); return at < 0 ? "" : sheet.slice(at, sheet.indexOf("}", at)); };
const phoneOf = (sheet: string): string => [...sheet.matchAll(/@media \(max-width: 600px\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)].map((m) => m[1]!).join("\n");

describe("the trail's glyphs and a section's crumb, in the sheets", () => {
  const edit = read("frame-edit-style.tid"), frame = read("frame-style.tid");
  test("a trail glyph draws taller than the words beside it, with air after it", () => {
    const glyph = rule(edit, ".lar-trail .lar-trail-glyph svg");
    expect(glyph).toMatch(/width:\s*1\.25em/);
    expect(glyph).toMatch(/height:\s*1\.25em/);
  });
  test("a section's crumb stands upright, and its § wears the rubric's ink", () => {
    expect(rule(frame, ".lar-trail .lar-trail-fragment")).not.toMatch(/italic/);
    expect(rule(edit, ".lar-trail-section")).toMatch(/color:\s*<<colour rubric-foreground>>/);
  });
});

describe("a folded trail on a phone keeps the wiki's glyph", () => {
  const frame = read("frame-style.tid"), line = read("frame-nav-line.tid");
  test("the fold spares a crumb that wears the wiki's glyph", () => {
    expect(phoneOf(frame)).toContain(".lar-trail:not(.lar-trail-open) > .lar-trail-crumb:nth-last-child(n+4):not(:has(.lar-trail-wiki))");
  });
  test("the … that unfolds the trail follows the first crumb, so the wiki's glyph leads the line", () => {
    expect(line.indexOf("<<lar-trail-crumb>>\n</span>")).toBeGreaterThan(-1);
    expect(line.indexOf("lar-trail-more")).toBeGreaterThan(line.indexOf("<<lar-trail-crumb>>\n</span>"));
  });
  test("a character glyph draws at the size of the pictures beside it", () => {
    expect(line).toMatch(/\$variable="glyph" of=<<trail-glyph>> size="1\.25em"/);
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
