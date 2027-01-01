/**
 * action-oracle-cast — a button in any wiki holding the memetic-wikitext plugin casts the I Ching and writes the cast
 * as a tiddler. The cast happens when the action fires and never at render: rendering the button, or the cast it
 * wrote, casts nothing again.
 */
import { describe, test, expect, beforeAll } from "vitest";
import { NO_READING_READ, ORACLE_THROW_STANDS, readingTitle } from "@lararium/mesh/oracle-cast";
import { bootTestWiki, renderWikitext, wikiSkip, skipNote } from "./test-wiki.js";
import type { TW5Engine } from "../src/tw5-vm.js";

const CASTS = "lar:///ha.ka.ba/lares/oracle/casts/";

describe.skipIf(wikiSkip)(`<$action-oracle-cast> writes a cast as a tiddler${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki(); });
  const casts = (): string[] => e.wiki.filterTiddlers(`[prefix[${CASTS}]]`);
  const fire = (action: string): void =>
    (e.$tw as unknown as { rootWidget: { invokeActionString(s: string): void } }).rootWidget.invokeActionString(action);

  test("RED: rendering the button casts nothing; firing it writes one cast tiddler", () => {
    const before = casts().length;
    renderWikitext(e, `<$button>Cast<$action-oracle-cast coins="889688" caster="operator"/></$button>`);
    renderWikitext(e, `<$button>Cast<$action-oracle-cast coins="889688" caster="operator"/></$button>`);
    expect(casts().length).toBe(before);
    fire(`<$action-oracle-cast coins="889688" caster="operator" result="$:/temp/oracle/last"/>`);
    const title = e.wiki.getTiddlerText("$:/temp/oracle/last", "") ?? "";
    expect(title.startsWith(CASTS)).toBe(true);
    expect(title.endsWith("-15-16")).toBe(true);
    const fields = e.wiki.getTiddler(title)!.fields as Record<string, unknown>;
    expect(fields).toMatchObject({
      method: "three-coins", entropy: "operator:three-coins", lines: "8 8 9 6 8 8", changing: "3 4",
      primary: "15", relating: "16", caster: "operator",
    });
    expect(typeof fields["cast-at"]).toBe("string");
    expect(String(fields["text"])).toContain(ORACLE_THROW_STANDS);
    // Rendering the cast it wrote re-casts nothing: the record holds the throw.
    renderWikitext(e, `{{${title}}}`);
    expect(e.wiki.getTiddler(title)!.fields["lines"]).toBe("8 8 9 6 8 8");
    expect(casts().length).toBe(before + 1);
  });

  test("a house cast from the button draws through the platform's entropy door and says so", () => {
    fire(`<$action-oracle-cast result="$:/temp/oracle/house"/>`);
    const title = e.wiki.getTiddlerText("$:/temp/oracle/house", "") ?? "";
    const fields = e.wiki.getTiddler(title)!.fields as Record<string, unknown>;
    expect(fields["entropy"]).toBe("platform:crypto.getRandomValues");
    expect(fields["caster"]).toBe("wiki");
    expect(String(fields["lines"]).split(" ")).toHaveLength(6);
  });

  test("CONTROL: coins that read wrong cast nothing", () => {
    const before = casts().length;
    fire(`<$action-oracle-cast coins="7,7,7"/>`);
    fire(`<$action-oracle-cast coins="heads"/>`);
    expect(casts().length).toBe(before);
  });

  /** One reading as its shelf carries it: the root with its credit, and the `#/reading` slot with the words. */
  const reading = (source: "doa" | "e-jing", n: number, words: string): Array<Record<string, string>> => [
    { title: readingTitle(source, n), caption: `${n}. Turn Me On`, attribution: `${source} hands`, license: "Kopyleft", text: "" },
    { title: `${readingTitle(source, n)}#/reading`, text: words },
  ];
  const castText = (): string => {
    fire(`<$action-oracle-cast coins="889688" result="$:/temp/oracle/read"/>`);
    const title = e.wiki.getTiddlerText("$:/temp/oracle/read", "") ?? "";
    const text = String(e.wiki.getTiddler(title)!.fields["text"]);
    e.wiki.deleteTiddler(title);
    return text;
  };
  const count = (text: string, part: string): number => text.split(part).length - 1;

  test("RED: with no reading in reach, the cast says so in words and still names each one; it never leaves a blank", () => {
    const text = castText();
    expect(text).toContain(NO_READING_READ);
    expect(text).toContain(readingTitle("doa", 15));
    expect(text).toContain(readingTitle("e-jing", 16));
    expect(text).not.toContain("{{");
    const html = renderWikitext(e, text);
    expect(html).toContain(NO_READING_READ);
  });

  test("RED: a cast quotes each reading the shelf holds, a text two sources share once with both credits, and names the absent ones", () => {
    const shelf = [...reading("doa", 15, "The modest words."), ...reading("e-jing", 15, "The modest words."), ...reading("doa", 16, "The glad words.")];
    for (const fields of shelf) e.wiki.addTiddler(fields);
    const text = castText();
    for (const fields of shelf) e.wiki.deleteTiddler(fields["title"]!);
    expect(count(text, "The modest words.")).toBe(1);
    expect(count(text, "//doa hands · Kopyleft//")).toBe(2);
    expect(count(text, "//e-jing hands · Kopyleft//")).toBe(1);
    expect(text).toContain("The glad words.");
    expect(text).toContain(`(this wiki holds none of: ${readingTitle("e-jing", 16)})`);
    expect(text).not.toContain(NO_READING_READ);
  });

  test("a library wiki that stands open beside the page answers from its own store; one still opening answers nothing", async () => {
    const library = await bootTestWiki({ tiddlers: [...reading("doa", 15, "The library's words."), ...reading("e-jing", 15, "The library's words.")] });
    const lares = ((e.$tw as unknown as { lares?: Record<string, unknown> }).lares ??= {}), before = lares["wikis"];
    try {
      lares["wikis"] = { get: (word: string) => (word === "library" ? { status: "open", wiki: library.wiki } : null) };
      expect(count(castText(), "The library's words.")).toBe(1);
      // A wiki runs under an id, and the page's own door says which one this reader calls the library.
      const id = `id-${"a".repeat(26)}`;
      lares["wikis"] = { wordOf: (said: string) => (said === "library" ? id : null), get: (word: string) => (word === id ? { status: "open", wiki: library.wiki } : null) };
      expect(count(castText(), "The library's words."), "under its id").toBe(1);
      lares["wikis"] = { get: () => ({ status: "opening", wiki: library.wiki }) };
      expect(castText()).toContain(NO_READING_READ);
    } finally { if (before === undefined) delete lares["wikis"]; else lares["wikis"] = before; }
  });
});
