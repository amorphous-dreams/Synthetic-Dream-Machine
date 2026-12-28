/**
 * A WAITING DRAFT WEARS QUIET INK, AND A DATE WITH NO TRAIL HANGS RIGHT.
 *
 * ── WHY ──────────────────────────────────────────────────────────────
 * The core draws each waiting draft as a tab in its dirty-indicator red at the page's lower left. A section edited in place
 * holds its draft outside the river, so that tab stands for as long as the editor does, and red reads as a fault where
 * nothing went wrong (seen 2026-12-27). The rubric's own ink says "the house acts here" without alarm. A page with no trail
 * (a plain title) drew its date at the left under its name while every neighbour hung it at the right.
 *
 * ── WHAT THIS HOLDS ──────────────────────────────────────────────────────────
 * The drafts list's tab takes the rubric's ground, ink and rule, and swaps ground and ink under a pointer; no rule there
 * names the core's dirty-indicator colour. The core's subtitle line in a view frame aligns right at the trail date's weight.
 */
import { describe, test, expect } from "vitest";
import { readFileSync } from "node:fs";

const sheet = readFileSync(new URL("../tiddlers/frame-chrome-style.tid", import.meta.url).pathname, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const rule = (selector: string): string | undefined =>
  [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((m) => m[1]!.split(",").map((x) => x.trim()).includes(selector))?.[2];

describe("a waiting draft wears quiet ink", () => {
  test("the tab takes the rubric's ground, ink and rule", () => {
    const tab = rule("div.tc-drafts-list a");
    expect(tab).toMatch(/background:\s*<<colour rubric-background>>/);
    expect(tab).toMatch(/color:\s*<<colour rubric-foreground>>/);
    expect(tab).toMatch(/border-color:\s*<<colour rubric-rule>>/);
    expect(sheet).not.toContain("dirty-indicator");
  });
  test("a pointer swaps ground and ink", () => {
    const over = rule("div.tc-drafts-list a:hover");
    expect(over).toMatch(/background:\s*<<colour rubric-foreground>>/);
    expect(over).toMatch(/color:\s*<<colour rubric-background>>/);
  });
  test("a date with no trail hangs at the right, at the trail date's weight", () => {
    const date = rule(".tc-tiddler-view-frame .tc-subtitle");
    expect(date).toMatch(/text-align:\s*right/);
    expect(date).toMatch(/font-weight:\s*300/);
  });
});
