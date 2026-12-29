/**
 * A RIVER WEARS ITS HEAD. One slot above the story (`$:/tags/AboveStory`) asks the cascade `$:/tags/lares/RiverHeadFilter` for
 * a head, and the first filter that answers wins: a book's spine where the open cards share one book ancestor by address, a
 * stream's name with its latest set line's mode and mood where the open cards belong to one stream, else a quiet line with the
 * count and the river dial. A card keeps its own aperture; one river dial sets them all.
 */
import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const HEAD = "lar:///ha.ka.ba/lararium/templates/river/head";
const BOOK = "lar:///ha.ka.ba/garden/books/seed-almanac", CH = ["sowing", "weeding", "seed-saving", "winter"].map((n) => `${BOOK}/${n}`);
const NOTE = "lar:///ha.ka.ba/garden/notes/first-seed", PLAIN = "lar:///ha.ka.ba/garden/notes/second";
const STORY = "$:/StoryList", WINDOW = `$:/temp/lares/aperture/${STORY}`;
const cardState = (title: string): string => `$:/temp/lares/aperture-card/${STORY}/${title}`;
const entry = (n: number, created: string, set: string): Record<string, string> => ({
  title: `lar:///ha.ka.ba/memory/stream/kiwi-${n}-turn`, stream: "kiwi", note: "a turn", created, text: `${set}\n\nWords of turn ${n}.`,
});
const TURNS = [
  entry(1, "20260101000000000", "<<~ set lares=`aim` mode=`draft` mood=`patient`>>"),
  entry(2, "20260102000000000", "<<~ set lares=`aim` mode=`sketch`>>\n\nmid\n\n<<~ set lares=`yield` mode=`hold` mood=`wry` to=`?`>>"),
  entry(3, "20260103000000000", "no set line here"),
];

type Widget = { attributes?: Record<string, string>; actions?: string; children?: Widget[]; invokeActionString?: (a: string, t: unknown, e: unknown, v?: object) => void; getVariable?: (n: string) => string };

describe.skipIf(wikiSkip)(`a river wears its head${skipNote}`, () => {
  let e: TW5Engine;
  const wiki = (): { makeWidget(parser: unknown, options: object): { render(p: unknown, n: null): void } & Widget; parseTiddler(t: string): unknown; getTiddlerText(t: string): string | undefined; getTiddler(t: string): { fields: Record<string, unknown> } | undefined; deleteTiddler(t: string): void } => e.wiki as never;
  const source = (inner: string): void => e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$let tv-story-list="${STORY}" tv-history-list="$:/HistoryList">${inner}</$let>` });
  const draw = (inner: string): string => { source(inner); return e.wiki.renderTiddler("text/html", "$:/temp/test/draws"); };
  const head = (): string => draw(`<$transclude $tiddler="${HEAD}" $mode="block"/>`);
  const card = (title: string): string => draw(`<$tiddler tiddler="${title}"><$transclude $tiddler="$:/core/ui/ViewTemplate" $mode="block"/></$tiddler>`);
  const plain = (html: string): string => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const open = (...titles: string[]): void => e.setTiddler({ title: STORY, list: titles.map((t) => `[[${t}]]`).join(" ") });
  const lens = (title: string): string => draw(`<$text text={{{ [[${title}]lar.lens[]] }}}/>`).replace(/<[^>]*>/g, "").trim();
  /** Press the button the template draws for `grain` whose class holds `within`, the way a person's click runs its actions. */
  const press = (inner: string, grain: string, within: string): void => {
    source(inner);
    const fake = (e.$tw as unknown as { fakeDocument: { createElement(tag: string): unknown } }).fakeDocument;
    const root = wiki().makeWidget(wiki().parseTiddler("$:/temp/test/draws"), { document: fake });
    root.render(fake.createElement("div"), null);
    const find = (w: Widget): Widget | null => {
      const a = w.attributes ?? {};
      if (a["data-lar-grain"] === grain && String(a["class"] ?? "").includes(within)) return w;
      for (const child of w.children ?? []) { const hit = find(child); if (hit) return hit; }
      return null;
    };
    const button = find(root);
    expect(button, `no ${within} button for ${grain}`).not.toBeNull();
    button!.invokeActionString!(button!.actions!, button, {});
  };
  const riverPress = (grain: string): void => press(`<$transclude $tiddler="${HEAD}" $mode="block"/>`, grain, "lar-river-stop");
  const cardPress = (title: string, grain: string): void => press(`<$tiddler tiddler="${title}"><$transclude $tiddler="lar:///ha.ka.ba/lararium/templates/frame/dial" $mode="inline"/></$tiddler>`, grain, "lar-dial-stop");

  beforeAll(async () => {
    e = await bootTestWiki();
    e.setTiddler({ title: BOOK, caption: "The Seed Almanac", tags: "book", list: CH.map((t) => `[[${t}]]`).join(" "), text: "A book of beds." });
    for (const title of CH) e.setTiddler({ title, text: "Chapter words." });
    e.setTiddler({ title: NOTE, text: "The first note." });
    e.setTiddler({ title: PLAIN, text: "The second note." });
    for (const t of TURNS) e.setTiddler(t);
  });
  beforeEach(() => {
    for (const t of e.wiki.filterTiddlers("[prefix[$:/temp/lares/aperture]]") as string[]) wiki().deleteTiddler(t);
    open(NOTE, PLAIN);
  });

  test("the slot stands above the story, and an empty river draws no head", () => {
    expect(wiki().getTiddler(HEAD)!.fields["tags"]).toContain("$:/tags/AboveStory");
    open();
    expect(plain(head())).toBe("");
  });

  test("a mixed river draws the quiet line: the count and the river dial's five stops", () => {
    const html = head();
    expect(html).toContain("lar-river-quiet");
    expect(plain(html)).toContain("2 pages open");
    expect([...html.matchAll(/data-lar-grain="([a-z]+)"[^>]*class="[^"]*lar-river-stop|class="[^"]*lar-river-stop[^"]*"[^>]*data-lar-grain="([a-z]+)"/g)].map((m) => m[1] ?? m[2])).toEqual(["pulse", "beat", "measure", "arc", "theme"]);
    open(NOTE);
    expect(plain(head())).toContain("1 page open");
  });

  test("cards that share one book by address draw the book's spine: its title, its order, the open ones marked", () => {
    open(CH[1]!, CH[2]!);
    const html = head();
    expect(html).toContain("lar-river-book");
    expect(plain(html)).toContain("The Seed Almanac");
    expect(plain(html)).toContain("2 of 4 open");
    const ticks = [...html.matchAll(/<a[^>]*class="[^"]*lar-spine-tick[^"]*"[^>]*>/g)].map((m) => m[0]);
    expect(ticks.length).toBe(4);
    expect(ticks.map((t) => t.includes("lar-spine-open"))).toEqual([false, true, true, false]);
    open(BOOK, `${CH[0]}#/bed`);
    expect(head()).toContain("lar-river-book");
  });

  test("a book and a stray draw the quiet line", () => {
    open(CH[0]!, NOTE);
    expect(head()).toContain("lar-river-quiet");
  });

  test("an ancestor that declares no book names no spine", () => {
    e.setTiddler({ title: "lar:///ha.ka.ba/garden/notes", list: `[[${NOTE}]] [[${PLAIN}]]`, text: "a folder" });
    open(NOTE, PLAIN);
    expect(head()).toContain("lar-river-quiet");
    wiki().deleteTiddler("lar:///ha.ka.ba/garden/notes");
  });

  test("cards of one stream draw its name and its latest set line's mode and mood", () => {
    open(TURNS[0]!.title!, TURNS[2]!.title!);
    const html = head();
    expect(html).toContain("lar-river-stream");
    const words = plain(html);
    expect(words).toContain("kiwi");
    expect(words).toContain("hold");
    expect(words).toContain("wry");
    expect(words).not.toContain("draft");
    expect(words).not.toContain("sketch");
    open(TURNS[0]!.title!, NOTE);
    expect(head()).toContain("lar-river-quiet");
  });

  test("the stream's head keeps a space between each word and its value", () => {
    open(TURNS[0]!.title!, TURNS[2]!.title!);
    expect(plain(head().replace(/<\/?b>/g, ""))).toMatch(/mode hold mood wry/);
  });

  test("on a narrow screen the head leaves the page's corner to the core's top bar, which would else take the dial's presses", () => {
    // The vanilla theme carries the core's own narrow breakpoint; this wiki boots without it, so the test seats one.
    e.setTiddler({ title: "$:/themes/tiddlywiki/vanilla/metrics/sidebarbreakpoint", text: "960px" });
    const css = e.wiki.renderTiddler("text/plain", "lar:///ha.ka.ba/lararium/tw5/styles/river-head");
    expect(css).toMatch(/@media \(max-width: [^)]+\)\s*\{\s*\.lar-river-line\s*\{[^}]*padding-right: [0-9.]+em;/);
  });

  test("a tiddler of a reader's own, tagged for the cascade, chooses its own head first", () => {
    e.setTiddler({ title: "$:/temp/test/garden-head", text: "My garden head." });
    e.setTiddler({ title: "$:/temp/test/garden-filter", tags: "$:/tags/lares/RiverHeadFilter", "list-before": "", text: "[enlist<cards>prefix[lar:///ha.ka.ba/garden/]then[$:/temp/test/garden-head]]" });
    try { expect(plain(head())).toContain("My garden head."); } finally { wiki().deleteTiddler("$:/temp/test/garden-filter"); wiki().deleteTiddler("$:/temp/test/garden-head"); }
  });

  test("a card's own dial turns that card alone", () => {
    cardPress(NOTE, "beat");
    expect(wiki().getTiddlerText(cardState(NOTE))).toBe("beat");
    expect(wiki().getTiddler(WINDOW)).toBeUndefined();
    expect(lens(NOTE)).toBe("beat");
    expect(lens(PLAIN)).toBe("arc");
    expect(card(NOTE)).toContain("lar-at-beat");
    expect(card(PLAIN)).toContain("lar-at-arc");
  });

  test("the river dial says `all`, so it reads apart from a card's own dial", () => {
    for (const titles of [[NOTE, PLAIN], [CH[0]!], [TURNS[0]!.title!]]) {
      open(...titles);
      expect(head()).toMatch(/<span[^>]*class="lar-river-all"[^>]*>all<\/span>\s*<span[^>]*class="lar-dial lar-river-dial"/);
    }
    expect(card(NOTE)).not.toContain("lar-river-all");
  });

  test("`all`, the dial and the stop's name stand in one piece, so a narrow line wraps them together", () => {
    open(CH[0]!);
    expect(head()).toMatch(/<span[^>]*class="lar-river-turns"[^>]*>\s*<span[^>]*class="lar-river-all"/);
    const css = e.wiki.renderTiddler("text/plain", "lar:///ha.ka.ba/lararium/tw5/styles/river-head");
    expect(css).toMatch(/\.lar-river-turns\s*\{[^}]*display: inline-flex;[^}]*margin-left: auto;/);
  });

  test("the river dial sets every open card, and a card's own dial still moves after", () => {
    cardPress(NOTE, "beat");
    riverPress("pulse");
    expect(lens(NOTE)).toBe("pulse");
    expect(lens(PLAIN)).toBe("pulse");
    expect(card(NOTE)).toContain("lar-at-pulse");
    cardPress(PLAIN, "theme");
    expect(lens(PLAIN)).toBe("theme");
    expect(lens(NOTE)).toBe("pulse");
  });

  test("the river dial lights its stop, and reads mixed once a card differs", () => {
    riverPress("measure");
    expect(head()).toMatch(/lar-river-dial[^>]*data-lar-grain="measure"/);
    cardPress(NOTE, "arc");
    expect(head()).toMatch(/lar-river-dial[^>]*data-lar-grain="mixed"/);
    expect(plain(head())).toContain("mixed");
  });

  test("at mixed the river dial keeps its bars at full strength and lights no stop, so it reads ready to press", () => {
    const css = e.wiki.renderTiddler("text/plain", "lar:///ha.ka.ba/lararium/tw5/styles/river-head");
    expect(css).toMatch(/\.lar-river-dial\[data-lar-grain="mixed"\] \.lar-dial-bar\s*\{\s*opacity: 1;/);
    cardPress(NOTE, "beat");
    expect(head()).not.toContain("lar-dial-at");
  });

  test("the dial's keys turn the whole river, cards with their own stop among them", () => {
    cardPress(NOTE, "pulse");
    const title = "lar:///ha.ka.ba/lararium/templates/frame/dial/narrower";
    source("");
    const fake = (e.$tw as unknown as { fakeDocument: { createElement(tag: string): unknown } }).fakeDocument;
    const root = wiki().makeWidget(wiki().parseTiddler("$:/temp/test/draws"), { document: fake });
    root.render(fake.createElement("div"), null);
    root.invokeActionString!(wiki().getTiddlerText(title)!, root, {});
    expect(lens(NOTE)).toBe("measure");
    expect(lens(PLAIN)).toBe("measure");
  });

  test("a draft wears its page's own stop", () => {
    cardPress(NOTE, "beat");
    e.setTiddler({ title: "Draft of first-seed", "draft.of": NOTE, "draft.title": NOTE, text: "x" });
    try { expect(lens("Draft of first-seed")).toBe("beat"); } finally { wiki().deleteTiddler("Draft of first-seed"); }
  });
});
