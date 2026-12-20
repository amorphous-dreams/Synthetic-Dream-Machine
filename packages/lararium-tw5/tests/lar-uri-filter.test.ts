/**
 * lar-uri — the operator as a template meets it: `filterTiddlers` on a booted wiki, so the module, its suffix and the plugin that
 * carries it all answer.
 */
import { describe, test, expect, beforeAll } from "vitest";
import { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";

describe.skipIf(wikiSkip)(`lar-uri — the address read through the wiki's filter parser${skipNote}`, () => {
  let engine: TW5Engine;
  beforeAll(async () => { engine = await bootTestWiki(); }, 60_000);
  const bare = (title: string): string[] => engine.$tw.wiki.filterTiddlers(`[[${title}]] +[lar-uri:bare[]]`) as string[];

  test("bare drops the fragment, whatever place the address names; a title without one, or outside the grammar, answers as written", () => {
    for (const at of ["lar:///ha.ka.ba/x", "lar://iris@forge/ha.ka.ba/x", "forge:lar:///notes/x"]) expect([bare(`${at}#/edges/inbound`), bare(at)]).toEqual([[at], [at]]);
    expect(bare("Hello #There")).toEqual(["Hello #There"]);
  });

  test("an unknown part refuses rather than returning nothing", () => {
    expect(() => engine.$tw.wiki.filterTiddlers("[[lar:///ha.ka.ba/x]lar-uri:nosuchpart[]]")).toThrow(/no such part/);
  });
});
