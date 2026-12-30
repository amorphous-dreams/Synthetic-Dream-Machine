/**
 * The official markdown plugin stands in every wiki, whole. It draws a Markdown page laid out, and two things around it hold still: a file on
 * disk keeps its own words and the name its `.meta` gives it, and a meme draws as it drew before.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { makeTw5Deserializer } from "../src/action-handler.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { REPO, bootTestWiki, renderWikitext, skipNote, wikiSkip } from "./test-wiki.js";

const plugin = (): Record<string, unknown> => JSON.parse(readFileSync(join(REPO, "packages/lararium-tw5/plugins/tiddlywiki-markdown.json"), "utf8")) as Record<string, unknown>;
const TITLE = "lar:///ha.ka.ba/books/one/chapter", FILE = "---\ntitle: Another Name\nlayout: old_site\n---\n# Chapter\n\nWords & *more*.\n";
const MEME = "! Heading\n\n* one\n* `two`\n\n<<~ ahu slot=`#/a`>>\n\nWords in lar:///ha.ka.ba/books/one\n\n<<~/ahu>>";

describe.skipIf(wikiSkip)(`markdown in every wiki${skipNote}`, () => {
  let engine: TW5Engine, plain: TW5Engine;
  beforeAll(async () => { engine = await bootTestWiki({ extraPlugins: [plugin()] }); plain = await bootTestWiki(); });
  afterAll(() => { engine?.dispose(); plain?.dispose(); });

  test("a Markdown page draws laid out; without the plugin it does not", () => {
    const draw = (e: TW5Engine): string => e.$tw.wiki.renderText("text/html", "text/x-markdown", "# Chapter\n\nWords & *more*.\n");
    expect(draw(engine)).toMatch(/<h1[^>]*>Chapter<\/h1>/);
    expect(draw(engine)).toContain("<em>more</em>");
    expect(draw(plain)).not.toContain("<h1");
  });

  for (const type of [".md", "text/x-markdown", "text/markdown"]) test(`a file read as ${type} keeps its bytes as its text and the title its .meta gives it`, () => {
    const [page, ...more] = makeTw5Deserializer(engine).deserialize(type, FILE, { title: TITLE, author: "Someone" });
    expect(more).toEqual([]);
    expect(page).toMatchObject({ title: TITLE, text: FILE, author: "Someone", type: type === ".md" ? "text/x-markdown" : type });
    expect(page).not.toHaveProperty("layout");
  });

  test("CONTROL: the plugin's own reader, the one an import takes, lifts the block and renames the page", () => {
    const [page] = engine.$tw.wiki.deserializeTiddlers(".md", FILE, { title: TITLE }) as Array<Record<string, unknown>>;
    expect(page).toMatchObject({ title: "Another Name", layout: "old_site" });
    expect(page!["text"]).not.toContain("layout:");
  });

  test("a meme draws the same beside the plugin, before and after a Markdown page draws", () => {
    const stock = renderWikitext(plain, MEME);
    expect(renderWikitext(engine, MEME)).toBe(stock);
    engine.$tw.wiki.renderText("text/html", "text/x-markdown", FILE);
    expect(renderWikitext(engine, MEME)).toBe(stock);
  });
});
