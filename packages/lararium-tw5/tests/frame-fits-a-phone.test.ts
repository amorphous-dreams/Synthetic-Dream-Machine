/**
 * THE FRAME FITS A PHONE. At a phone's width the page's toolbar takes a line of its own above the name, so the name runs the
 * whole width and breaks between words. The sheet changes nothing on a wide screen: every rule rests inside one width query.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const SHEET = "lar:///ha.ka.ba/lararium/tw5/styles/frame-narrow";
const whole = readFileSync(new URL("../tiddlers/frame-narrow-style.tid", import.meta.url), "utf8");
const css = whole.slice(whole.indexOf("\n\n", whole.indexOf("\\rules")) + 2).replace(/\/\*[\s\S]*?\*\//g, "");

describe("the narrow frame's sheet", () => {
  test("every rule rests inside one query for a phone's width", () => {
    const outside = css.replace(/@media \(max-width: 600px\) \{[\s\S]*\n\}/, "");
    expect(css).toMatch(/@media \(max-width: 600px\) \{/);
    expect(outside.trim()).toBe("");
  });

  test("the toolbar leaves the float and takes its own line at the right", () => {
    const controls = css.match(/\.tc-tiddler-frame \.tc-titlebar > \.tc-tiddler-controls \{([^}]*)\}/)![1]!;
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
