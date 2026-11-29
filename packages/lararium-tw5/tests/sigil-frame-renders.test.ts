/**
 * THE TURN FRAME AND THE FIVE TOOLS RENDER AS WORDS: `<<~ set …>>` reads as one line of keys, never a link to a
 * tiddler named after them, and `<<~ mu>>` carries the boot seed's defaults (the Arcana and what it holds), so a
 * bare call reads `mu Arcana holds […]` and a named tool still names itself.
 */
import { describe, test, expect, beforeAll } from "vitest";
import { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, renderWikitext, wikiSkip, skipNote } from "./test-wiki.js";

describe.skipIf(wikiSkip)(`the turn frame and the five tools render as words${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki(); }, 60_000);
  const r = (t: string) => renderWikitext(e, t);

  test("RED: a set firing renders its keys as text, in the firing's order, and links nothing", () => {
    const html = r("<<~ set lares=`aim` mode=`build` from=`lar:///a.b.c/x` drift-ward=`a pull`>>");
    expect(html).not.toContain("tc-tiddlylink");
    expect(html).toContain("~ set lares=`aim` from=`lar:///a.b.c/x` mode=`build` drift-ward=`a pull`");
  });

  test("RED: a note trails the keys as text", () => {
    const html = r("<<~ set note=`a hand-off`>>");
    expect(html).not.toContain("tc-tiddlylink");
    expect(html).toContain("note=`a hand-off`");
  });

  test("RED: a bare mu reads the Arcana and what it holds, as the boot seed declares", () => {
    expect(r("<<~ mu>>")).toContain("mu Arcana holds [ascii/0 glyph/🜍 element/Orichalcum pull/reset mu/unask-the-question]");
  });

  test("CONTROL: a named tool with its params names itself", () => {
    expect(r("<<~ mu name=`Wand` params=`ascii/* glyph/🜂 element/Fire feed/Visual pull/ignition`>>")).toContain("mu Wand holds [ascii/* glyph/🜂 element/Fire feed/Visual pull/ignition]");
  });
});
