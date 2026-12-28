/**
 * A LIST READS A SECTION BY ITS PAGE.
 *
 * ── WHY ──────────────────────────────────────────────────────────────
 * A search for one word answers a page and each of its sections, and twenty entries that all begin alike read as a wall
 * (seen 2026-12-27: `island-seeding#/anti-patterns`, `#/arrival`, `#/canon` …). The page's name leads and its section
 * follows in quieter ink, so the eye finds the page first. The beat's line sat ten pixels left of the name it belongs to,
 * since the core pads a dropdown's link and nothing else.
 *
 * ── WHAT THIS HOLDS ──────────────────────────────────────────────────────────
 * A section's entry draws one link: its page's name, then its section in a span of its own; the words read together as
 * the name `lar.name` answers. The address reader decides what counts as a section, never a title's shape. A section that
 * declares a name of its own draws that name whole. The beat's line takes the pad the core gives a dropdown's link.
 */
import { beforeAll, describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const PAGE = "lar:///ha.ka.ba/garden/notes/first-seed", NAMED = "lar:///ha.ka.ba/garden/ledger/first-frost";

describe.skipIf(wikiSkip)(`a list reads a section by its page${skipNote}`, () => {
  let e: TW5Engine;
  const item = (title: string): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$tiddler tiddler="${title}"><$transclude $tiddler="$:/core/ui/ListItemTemplate"/></$tiddler>` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  const words = (html: string): string => html.replace(/<[^>]*>/g, "").trim();

  beforeAll(async () => {
    e = await bootTestWiki();
    e.setTiddler({ title: PAGE, text: "The compost warms." });
    e.setTiddler({ title: `${PAGE}#/entry`, text: "The entry's own words." });
    e.setTiddler({ title: NAMED, "lar-name": "First Frost", text: "x" });
    e.setTiddler({ title: `${NAMED}#/entry`, text: "y" });
    e.setTiddler({ title: `${PAGE}#/called`, "lar-name": "The Calling", text: "z" });
    e.setTiddler({ title: "Room #/4", text: "a plain title that only looks like a section" });
  });

  test("a section draws its page's name, then its section in a span of its own, inside one link", () => {
    const html = item(`${PAGE}#/entry`);
    expect(html).toMatch(/<a[^>]*>first-seed<span class="lar-list-slot">#\/entry<\/span><\/a>/);
    expect(html.match(/<a\b/g)!.length).toBe(1);
    expect(words(html)).toBe(e.wiki.filterTiddlers(`[[${PAGE}#/entry]lar.name[]]`)[0]);
  });

  test("a page that declares a name lends it to its sections", () => {
    expect(item(`${NAMED}#/entry`)).toMatch(/<a[^>]*>First Frost<span class="lar-list-slot">#\/entry<\/span><\/a>/);
  });

  test("a section that declares its own name draws that name whole, and a page draws as before", () => {
    const called = item(`${PAGE}#/called`);
    expect(called).not.toContain("lar-list-slot");
    expect(words(called)).toBe("The Calling");
    expect(item(PAGE)).toMatch(/<a[^>]*>first-seed<\/a>/);
  });

  test("the address reader decides: a plain title holding the marks draws whole", () => {
    const html = item("Room #/4");
    expect(html).not.toContain("lar-list-slot");
    expect(words(html)).toBe("Room #/4");
  });

  test("the beat's line takes the pad the core gives a dropdown's link", () => {
    const sheet = readFileSync(new URL("../tiddlers/frame-chrome-style.tid", import.meta.url).pathname, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const rule = (selector: string): string | undefined => [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((m) => m[1]!.split(",").map((x) => x.trim()).includes(selector))?.[2];
    expect(rule(".tc-block-dropdown .lar-list-said")).toMatch(/padding:\s*0 14px/);
    expect(rule(".tc-block-dropdown.tc-search-drop-down .lar-list-said")).toMatch(/padding:\s*0 10px/);
  });
});
