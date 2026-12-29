/**
 * lar-uri — the operator as a template meets it: `filterTiddlers` on a booted wiki, so the module, its suffix and the plugin that
 * carries it all answer.
 */
import { describe, test, expect, beforeAll } from "vitest";
import { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";

describe.skipIf(wikiSkip)(`lar-uri — the address read through the wiki's filter parser${skipNote}`, () => {
  let engine: TW5Engine;
  beforeAll(async () => { engine = await bootTestWiki(); });
  const bare = (title: string): string[] => engine.$tw.wiki.filterTiddlers(`[[${title}]] +[lar.uri:bare[]]`) as string[];

  test("bare drops the fragment, whatever place the address names; a title without one, or outside the grammar, answers as written", () => {
    for (const at of ["lar:///ha.ka.ba/x", "lar://iris@forge/ha.ka.ba/x", "forge:lar:///notes/x"]) expect([bare(`${at}#/edges/inbound`), bare(at)]).toEqual([[at], [at]]);
    expect(bare("Hello #There")).toEqual(["Hello #There"]);
  });

  test("name, fragment and trail read an address apart, and say nothing of a title outside the grammar", () => {
    const part = (title: string, word: string): string[] => engine.$tw.wiki.filterTiddlers(`[[${title}]] +[lar.uri:${word}[]]`) as string[];
    const at = "forge:lar://iris@camp/ha.ka.ba/a/b#/x/y";
    expect([part(at, "name"), part(at, "fragment")]).toEqual([["b"], ["#/x/y"]]);
    expect(part(at, "trail")).toEqual(["forge:lar://iris@camp/", "forge:lar://iris@camp/ha.ka.ba", "forge:lar://iris@camp/ha.ka.ba/a", "forge:lar://iris@camp/ha.ka.ba/a/b", at]);
    expect([part("forge:lar://iris@camp/", "name"), part("elyncia:lar:///", "name"), part("lar:///", "name"), part("lar:///", "trail")]).toEqual([["forge:iris@camp"], ["elyncia:"], [], ["lar:///"]]);
    for (const word of ["name", "fragment", "trail"]) for (const title of ["Room 4", "$:/a/b", "lar:///a//b"]) expect(part(title, word)).toEqual([]);
  });

  test("a plain page's section answers its page and its slot; a title that only looks like one stays whole", () => {
    const part = (title: string, word: string): string[] => engine.$tw.wiki.filterTiddlers(`[[${title}]] +[lar.uri:${word}[]]`) as string[];
    engine.$tw.wiki.addTiddler({ title: "Soup", text: "stew" });
    expect([bare("Soup#/salt/coarse"), part("Soup#/salt/coarse", "fragment")]).toEqual([["Soup"], ["#/salt/coarse"]]);
    expect([bare("C#/Java"), part("C#/Java", "fragment")]).toEqual([["C#/Java"], []]);
  });

  test("an unknown part refuses rather than returning nothing", () => {
    expect(() => engine.$tw.wiki.filterTiddlers("[[lar:///ha.ka.ba/x]lar.uri:nosuchpart[]]")).toThrow(/no such part; write lar\.uri:bare\[\]/);
  });
});
