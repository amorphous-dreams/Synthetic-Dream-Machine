/**
 * A HOUSE STYLESHEET KEEPS ITS DOUBLE HYPHENS. A stylesheet tiddler parses as wikitext, where the dash rule turns `--` into an
 * en dash: `var(--lar-reach)` then reaches the browser as `var(–lar-reach)` and the whole declaration drops. Every house
 * sheet therefore leads with a `\rules only …` pragma, as the core's own sheets do, naming the few rules a sheet needs and never the dash rule.
 */
import { readFileSync, readdirSync } from "node:fs";
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const house = new URL("../tiddlers-lararium/", import.meta.url);
const dirs = ["../tiddlers/", "../tiddlers-lararium/", ...readdirSync(house, { withFileTypes: true }).filter((entry) => entry.isDirectory() && entry.name !== "src").map((entry) => `../tiddlers-lararium/${entry.name}/`)];
const sheets = dirs.flatMap((dir) => readdirSync(new URL(dir, import.meta.url)).filter((name) => name.endsWith(".tid")).map((name) => [name, readFileSync(new URL(dir + name, import.meta.url), "utf8")] as const))
  .filter(([, whole]) => /^tags:.*\$:\/tags\/Stylesheet/m.test(whole.slice(0, whole.indexOf("\n\n"))));

/** A sheet's guard against the dash rule: plain CSS by type, or a leading `\rules only …` that leaves `dash` unnamed. Pure. */
const guarded = (type: string | undefined, body: string): boolean => {
  if (type === "text/css") return true;
  const named = /^\\rules only ([a-z ]+)\n/.exec(body)?.[1]?.split(" ") ?? [];
  return named.length > 0 && !named.includes("dash");
};

describe("the house's stylesheet files", () => {
  test("the census finds the sheets", () => {
    expect(sheets.length).toBeGreaterThan(8);
    expect(sheets.map(([name]) => name)).toEqual(expect.arrayContaining(["style-memetic-gradient.tid", "note-style.tid", "frame-style.tid", "glyph-style.tid"]));
  });

  test("every sheet carries `text/css` or leads its body with a rules pragma that keeps the dash rule out", () => {
    const bare = sheets.filter(([, whole]) => !guarded(/^type:\s*(\S+)/m.exec(whole.slice(0, whole.indexOf("\n\n")))?.[1], whole.slice(whole.indexOf("\n\n") + 2))).map(([name]) => name);
    expect(bare, "house stylesheets the dash rule can reach").toEqual([]);
  });

  test("CONTROL: the guard reads a bare sheet and a sheet naming the dash rule as unguarded", () => {
    expect(guarded(undefined, ".a { color: var(--b); }\n")).toBe(false);
    expect(guarded("text/vnd.tiddlywiki", "\\rules only dash macrocallinline\n.a {}\n")).toBe(false);
    expect(guarded("text/css", ".a { color: var(--b); }\n")).toBe(true);
    expect(guarded(undefined, "\\rules only macrocallinline\n.a {}\n")).toBe(true);
  });

  test("the marks take the core's own fixed-width face, the setting its `code` reads, and name no face of their own", () => {
    const gradient = sheets.find(([name]) => name === "style-memetic-gradient.tid")![1];
    const faces = gradient.match(/font-family:[^;]*;/g)!;
    expect(faces.length).toBeGreaterThan(2);
    expect(faces.every((face) => face === "font-family: {{$:/themes/tiddlywiki/vanilla/settings/codefontfamily}};")).toBe(true);
  });
});

describe.skipIf(wikiSkip)(`the house's sheets in a wiki${skipNote}`, () => {
  let e: TW5Engine;
  // The test wiki loads no theme, so it seats the theme's setting itself.
  const FACE = "ui-monospace, Menlo, monospace";
  beforeAll(async () => { e = await bootTestWiki({ tiddlers: [{ title: "$:/themes/tiddlywiki/vanilla/settings/codefontfamily", text: FACE }] }); });
  const drawn = (title: string): string => e.wiki.renderTiddler("text/plain", title);

  test("no house sheet reaches the page with a dash its file never wrote", () => {
    const house = e.wiki.filterTiddlers("[all[shadows+tiddlers]tag[$:/tags/Stylesheet]prefix[lar:///]]");
    expect(house.length).toBeGreaterThan(8);
    // The shipped census, by tag: a sheet seated from any house folder answers here, whatever file held it.
    expect(house.filter((title) => !guarded(e.wiki.getTiddler(title)!.fields["type"] as string | undefined, e.wiki.getTiddlerText(title)!)), "shipped house stylesheets the dash rule can reach").toEqual([]);
    for (const title of house) {
      const source = e.wiki.getTiddlerText(title)!;
      for (const dash of ["\u2013", "\u2014"]) expect(drawn(title).split(dash).length, `${title} ${dash}`).toBe(source.split(dash).length);
    }
  });

  test("the marks' face reaches the page as the theme's code face", () => {
    expect(drawn("lar:///ha.ka.ba/lararium/tw5/styles/memetic-gradient")).toContain(`.lar-marks {\n\tdisplay: flex;\n\tflex-wrap: wrap;\n\tgap: 0 0.75em;\n\talign-items: baseline;\n\tfont-family: ${FACE};`);
  });
});
