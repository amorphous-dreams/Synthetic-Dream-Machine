/**
 * A SECTION WEARS A BRACKET IN THE LEFT GUTTER. Each ahu section draws one square bracket beside its words, from its opening
 * mark down to its closing mark, in the stroke and the colour name the bands' hairline uses. The bracket rests faint and wakes
 * under a hand on its own section; a section with no closing mark draws an open bracket, and a section whose record does not
 * stand draws a broken stem.
 *
 * The bracket rides the stylesheet alone: the section's own element paints it, so the template gains no element and no draw
 * asks the store.
 */
import { readFileSync, readdirSync } from "node:fs";
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const SHEET = "lar:///ha.ka.ba/lararium/tw5/styles/frame-bracket";
const file = (name: string): string => readFileSync(new URL(`../tiddlers/${name}`, import.meta.url), "utf8");

/** Each rule of a sheet as `selector -> declarations`, comments and at-rule wrappers aside. */
const rules = (css: string): Map<string, string> => {
  const found = new Map<string, string>();
  for (const hit of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}@]+)\{([^{}]*)\}/g)) found.set(hit[1]!.trim().replace(/\s+/g, " "), `${found.get(hit[1]!.trim().replace(/\s+/g, " ")) ?? ""}${hit[2]!}`);
  return found;
};

describe("the section bracket's sheet", () => {
  const whole = file("frame-bracket-style.tid"), sheet = whole.slice(whole.indexOf("\n\n", whole.indexOf("\\rules")) + 2), drawn = rules(sheet);

  test("the section's own element paints the bracket into the gutter and its words keep their column", () => {
    const section = drawn.get(".lar-ahu")!;
    expect(section).toMatch(/margin-left:\s*calc\(-1 \* var\(--lar-bracket-reach\)\)/);
    expect(section).toMatch(/padding-left:\s*var\(--lar-bracket-reach\)/);
    expect(section).toMatch(/background:/);
    expect(section).not.toMatch(/position\s*:/);
  });

  test("the stroke takes the bands' hairline: one pixel of `rubric-rule`, and no colour of its own", () => {
    expect(sheet).toContain("<<colour rubric-rule>>");
    expect(sheet.match(/<<colou?r ([a-z0-9-]+)>>/g)!.every((name) => name === "<<colour rubric-rule>>")).toBe(true);
    expect(sheet).toMatch(/--lar-bracket-stroke:\s*1px/);
    expect(sheet).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });

  test("it rests faint, holds a middle strength where no pointer hovers, and wakes on its own section", () => {
    expect(drawn.get(".lar-ahu")).toMatch(/--lar-bracket-strength:\s*var\(--lar-bracket-rest\)/);
    expect([...drawn.keys()].some((selector) => /^\.lar-ahu:hover,\s*\.lar-ahu:focus-within$/.test(selector))).toBe(true);
    expect(sheet).toMatch(/@media \(hover: none\)/);
    expect(sheet).not.toMatch(/transition|animation/);
  });

  test("a section with no closing mark draws an open bracket, and a missing record a broken stem", () => {
    expect([...drawn.keys()].some((selector) => selector.includes(".lar-ahu:not(:has(> .lar-ahu-close))"))).toBe(true);
    expect([...drawn.keys()].some((selector) => selector.includes(`.lar-ahu[data-slot-state="unresolved"]`))).toBe(true);
  });
});

describe("house stylesheets and the two palettes", () => {
  const named = (shade: string): Set<string> => {
    const palette = readFileSync(new URL(`../tiddlers-lararium/glass/gruvbox-${shade}-palette.tid`, import.meta.url), "utf8");
    return new Set(palette.slice(palette.indexOf("\n\n") + 2).split("\n").filter((line) => line.includes(":")).map((line) => line.slice(0, line.indexOf(":"))));
  };
  const walk = (dir: URL): URL[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? walk(new URL(`${entry.name}/`, dir)) : entry.name.endsWith(".tid") ? [new URL(entry.name, dir)] : []);

  test.each(["dark", "light"])("gruvbox-%s sets every colour name a house tiddler asks for", (shade) => {
    const palette = named(shade), asked = new Map<string, string>();
    for (const root of ["../tiddlers/", "../tiddlers-lararium/", "../tiddlers-forge/"]) for (const at of walk(new URL(root, import.meta.url))) for (const hit of readFileSync(at, "utf8").matchAll(/<<colou?r\s+"?([a-z0-9-]+)"?\s*>>/g)) asked.set(hit[1]!, at.pathname.slice(at.pathname.lastIndexOf("/") + 1));
    expect(asked.size, "the house's colour asks read").toBeGreaterThan(20);
    expect([...asked].filter(([name]) => !palette.has(name))).toEqual([]);
  });
});

describe.skipIf(wikiSkip)(`the section bracket in a wiki${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki(); });

  test("the sheet ships as a stylesheet, the palette's colour lands in it, and its custom properties keep their two hyphens", () => {
    expect(e.wiki.filterTiddlers("[all[shadows]tag[$:/tags/Stylesheet]]")).toContain(SHEET);
    for (const shade of ["dark", "light"]) {
      e.setTiddler({ title: "$:/palette", text: `lar:///ha.ka.ba/lararium/tw5/palette/gruvbox-${shade}#/palette` });
      e.setTiddler({ title: "$:/temp/test/sheet", type: "text/vnd.tiddlywiki", text: `\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$transclude $tiddler="${SHEET}" $mode="block"/>` });
      const css = e.wiki.renderTiddler("text/plain", "$:/temp/test/sheet");
      expect(css).not.toContain("<<colour");
      expect(css, shade).toMatch(/--lar-bracket-ink:\s*#[0-9a-f]{6};/);
      expect(css).toContain("var(--lar-bracket-reach)");
    }
  });
});
