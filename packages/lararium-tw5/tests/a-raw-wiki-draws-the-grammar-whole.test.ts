/**
 * A RAW WIKI DRAWS THE GRAMMAR WHOLE. A raw TiddlyWiki that loads the grammar plugin alone counts as no vessel (the operator,
 * 2026-12-30), so every tiddler the grammar ships asks only for what that wiki holds: each widget it names stands registered,
 * and each tiddler it transcludes by a literal title rests in the wiki. This proof boots the engine itself and walks every
 * grammar shadow's parse tree, where `the-grammar-stands-on-a-raw-wiki` reads the island's text by pattern.
 *
 * Meme: lar:///ha.ka.ba/course/the-grammar-stands-on-a-raw-wiki
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const GRAMMAR = "lar:///ha.ka.ba/lararium/plugins/lares/memetic-wikitext";
type Node = { type?: string; tag?: string; attributes?: Record<string, { type?: string; value?: string }>; children?: Node[] };
type Wiki = TW5Engine["wiki"] & { parseTiddler(title: string): { tree: Node[] } | null; tiddlerExists(title: string): boolean; isShadowTiddler(title: string): boolean };

describe.skipIf(wikiSkip)(`a raw wiki draws the grammar whole${skipNote}`, () => {
  let e: TW5Engine, wiki: Wiki, shadows: string[] = [];
  const walk = (nodes: Node[] | undefined, see: (node: Node) => void): void => { for (const node of nodes ?? []) { see(node); walk(node.children, see); } };
  /** A widget stands when the engine draws it as something other than its own complaint; one that throws for want of an attribute stands too. */
  const stands = (widget: string): boolean => {
    e.setTiddler({ title: "$:/temp/test/probe", type: "text/vnd.tiddlywiki", text: `<$${widget}/>` });
    try { return !String(e.wiki.renderTiddler("text/html", "$:/temp/test/probe") ?? "").includes("Undefined widget"); } catch { return true; }
  };

  beforeAll(async () => {
    e = await bootTestWiki({ skins: "grammar" });
    wiki = e.wiki as Wiki;
    shadows = e.wiki.filterTiddlers(`[[${GRAMMAR}]plugintiddlers[]!type[application/javascript]!type[application/json]]`);
  });

  test("the proof reads real ground: the grammar ships hundreds of tiddlers and the house stands absent", () => {
    expect(shadows.length).toBeGreaterThan(250);
    expect(e.wiki.filterTiddlers("[plugin-type[plugin]]")).not.toContain("lar:///ha.ka.ba/lararium/plugins/lares/lararium");
    expect(stands("list")).toBe(true);
    expect(stands("no-such-widget-anywhere")).toBe(false);
  });

  test("every widget a grammar tiddler names stands registered", () => {
    const named = new Map<string, string[]>();
    for (const title of shadows) walk(wiki.parseTiddler(title)?.tree, (node) => {
      if (node.tag?.startsWith("$") && node.type) named.set(node.type, [...(named.get(node.type) ?? []), title]);
    });
    const absent = [...named].filter(([widget]) => !stands(widget)).map(([widget, titles]) => `<$${widget}> in ${[...new Set(titles)].join(" · ")}`);
    expect(absent).toEqual([]);
  });

  test("every tiddler a grammar tiddler transcludes by a literal lar: title rests in the wiki", () => {
    const dangling: string[] = [];
    for (const title of shadows) walk(wiki.parseTiddler(title)?.tree, (node) => {
      if (node.type !== "transclude") return;
      const at = node.attributes?.["$tiddler"] ?? node.attributes?.["tiddler"];
      if (at?.type === "string" && at.value?.startsWith("lar:///") && !wiki.tiddlerExists(at.value) && !wiki.isShadowTiddler(at.value)) dangling.push(`${title} -> ${at.value}`);
    });
    expect(dangling).toEqual([]);
  });

  test("every dotted filter operator a grammar tiddler asks answers on a wiki with no house", () => {
    const asked = new Map<string, string[]>();
    for (const title of shadows) {
      const text = String(e.wiki.getTiddler(title)?.fields.text ?? "");
      for (const hit of text.matchAll(/(?:\]|\[|!)(lar(?:es)?\.[a-z][a-z.-]*)(?=[\[<{:])/g)) asked.set(hit[1]!, [...(asked.get(hit[1]!) ?? []), title]);
    }
    expect(asked.size).toBeGreaterThan(10);
    // The engine answers an undefined dotted operator with nothing and no complaint (it reads the name as a function nobody wrote),
    // so the proof asks what the wiki defines: a filter operator module, or a `\\function` some tiddler of the wiki declares.
    const operators = new Set(Object.keys((e.wiki as unknown as { getFilterOperators(): Record<string, unknown> }).getFilterOperators()));
    const functions = new Set(e.wiki.filterTiddlers("[all[shadows+tiddlers]]").flatMap((title) => [...String(e.wiki.getTiddler(title)?.fields.text ?? "").matchAll(/^\\function\s+([a-z][a-z.-]*)\(/gm)].map((hit) => hit[1]!)));
    const fails = (operator: string): boolean => !operators.has(operator) && !functions.has(operator);
    const absent = [...asked].filter(([operator]) => fails(operator)).map(([operator, titles]) => `${operator} in ${[...new Set(titles)].map((t) => t.split("/").slice(-2).join("/")).join(" · ")}`);
    expect(absent).toEqual([]);
  });

  test("a section reads and edits with no house, and no note mark shows beside it", () => {
    const SECTION = "lar:///ha.ka.ba/tests/raw#/entry", AHU = "lar:///ha.ka.ba/lararium/templates/ahu/html";
    const draw = (): string => {
      e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}<$let currentTiddler="${SECTION}" storyTiddler="${SECTION}"><$transclude $tiddler="${AHU}" $mode="block"/></$let>` });
      return String(e.wiki.renderTiddler("text/html", "$:/temp/test/draws"));
    };
    e.setTiddler({ title: SECTION, type: "text/vnd.tiddlywiki", text: "The entry's own words." });
    const read = draw();
    expect(read).toContain("The entry's own words.");
    expect(read).toContain("lar-ahu-body");
    expect(read).not.toMatch(/lar-margin|lar-note|dynannotate/);
    e.setTiddler({ title: `Draft of '${SECTION}'`, "draft.of": SECTION, "draft.title": SECTION, type: "text/vnd.tiddlywiki", text: "The entry's words, mended." });
    const edits = draw();
    expect(edits).toContain("lar-ahu-edit");
    expect(edits).toContain("<textarea");
    expect(edits).not.toMatch(/lar-margin|lar-note|dynannotate/);
  });
});
