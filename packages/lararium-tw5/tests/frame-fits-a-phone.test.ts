/**
 * THE FRAME FITS A PHONE, AND A NARROW PANE. Where a page's title bar runs narrow, its toolbar takes a line of its own above the
 * name, so the name runs the whole width and breaks between words. The rule asks the title bar's own width (a container query),
 * never the screen's: a phone, a floating window and a split pane each get the same calm head. The sheet changes nothing where
 * the title bar runs wide.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const SHEET = "lar:///ha.ka.ba/lararium/tw5/styles/frame-narrow";
const whole = readFileSync(new URL("../tiddlers/frame-narrow-style.tid", import.meta.url), "utf8");
const css = whole.slice(whole.indexOf("\n\n", whole.indexOf("\\rules")) + 2).replace(/\/\*[\s\S]*?\*\//g, "");

describe("the narrow frame's sheet", () => {
  test("the title bar stands as the container and takes no position, so its dropdowns still hang from the frame unclipped", () => {
    const bar = css.match(/\.tc-tiddler-view-frame \.tc-tiddler-title > \.tc-titlebar \{([^}]*)\}/)![1]!;
    expect(bar).toMatch(/container-type:\s*inline-size/);
    expect(bar).toMatch(/container-name:\s*lar-titlebar/);
    expect(bar).not.toMatch(/position|z-index|overflow/);
  });

  test("every other rule rests inside one query on that container's width, and none asks the screen", () => {
    const outside = css.replace(/@container lar-titlebar \(max-width: 560px\) \{[\s\S]*\n\}/, "").replace(/\.tc-tiddler-view-frame \.tc-tiddler-title > \.tc-titlebar \{[^}]*\}/, "");
    expect(css).toMatch(/@container lar-titlebar \(max-width: 560px\) \{/);
    expect(outside.trim()).toBe("");
    expect(css).not.toMatch(/@media/);
  });

  test("the toolbar leaves the float and takes its own line at the right", () => {
    const controls = css.match(/\n\t\.tc-tiddler-controls \{([^}]*)\}/)![1]!;
    expect(controls).toMatch(/float:\s*none/);
    expect(controls).toMatch(/display:\s*flex/);
    expect(controls).toMatch(/justify-content:\s*flex-end/);
  });

  test("it names no colour and runs no clock", () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|<<colou?r|transition|animation/i);
  });
});

describe.skipIf(wikiSkip)(`the narrow frame in a wiki${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki(); });

  test("the sheet ships as a stylesheet, and the core's title bar still seats its toolbar inside `tc-titlebar` ahead of the name", () => {
    expect(e.wiki.filterTiddlers("[all[shadows]tag[$:/tags/Stylesheet]]")).toContain(SHEET);
    const title = e.wiki.getTiddlerText("$:/core/ui/ViewTemplate/title")!;
    expect(title.indexOf(`<div class="tc-titlebar">`)).toBeGreaterThan(-1);
    expect(title.indexOf(`<span class="tc-tiddler-controls">`)).toBeGreaterThan(title.indexOf(`<div class="tc-titlebar">`));
    expect(title.indexOf(`<span class="tc-tiddler-controls">`)).toBeLessThan(title.indexOf("<$link>"));
  });
});
