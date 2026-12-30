/**
 * A DRAFT NOTICE LEADS BACK. The line along the bottom edge (`$:/core/ui/PageTemplate/drafts`, stood over by the house) names
 * each waiting draft and where it stood; a press rebuilds that scene: the card in its river or its window, the card's own stop,
 * the band unfolded, the editor in focus. Where a draft stood rests in a home note in the tab's state, never on the draft.
 */
import { readFileSync } from "node:fs";
import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const PAGE = "lar:///ha.ka.ba/garden/notes/first-seed", SECTION = `${PAGE}#/entry`, OTHER = "lar:///ha.ka.ba/garden/notes/second";
const STORY = "$:/StoryList", WINDOW = "Garden window", LIST = "$:/core/ui/PageTemplate/drafts";
const draftOf = (of: string): string => `Draft of '${of}'`;
const home = (of: string): string => `$:/temp/lares/draft-home/${draftOf(of)}`;
const seat = (card: string): string => `$:/temp/lares/aperture-card/${STORY}/${card}`;

type Widget = { refresh?: (changed: Record<string, unknown>) => boolean; attributes?: Record<string, string>; actions?: string; children?: Widget[]; invokeActionString?: (a: string, t: unknown, e: unknown, v?: object) => void };

describe.skipIf(wikiSkip)(`a draft notice leads back${skipNote}`, () => {
  let e: TW5Engine;
  const wiki = (): { makeWidget(parser: unknown, options: object): { render(p: unknown, n: null): void } & Widget; parseTiddler(t: string): unknown; getTiddlerText(t: string): string | undefined; getTiddler(t: string): { fields: Record<string, unknown> } | undefined; deleteTiddler(t: string): void } => e.wiki as never;
  const source = (inner: string): void => e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$navigator story="${STORY}" history="$:/HistoryList"><$let tv-story-list="${STORY}" tv-history-list="$:/HistoryList">${inner}</$let></$navigator>` });
  const draw = (inner: string): string => { source(inner); return e.wiki.renderTiddler("text/html", "$:/temp/test/draws"); };
  const list = (): string => draw(`<$transclude $tiddler="${LIST}" $mode="block"/>`);
  const editor = (of: string): string => draw(`<$tiddler tiddler="${draftOf(of)}"><$transclude $tiddler="$:/core/ui/EditTemplate" $mode="block"/></$tiddler>`);
  const plain = (html: string): string => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const lines = (html: string): string[] => [...html.matchAll(/<span class="lar-draft-line">([\s\S]*?<\/a>(?:\s*<span class="lar-draft-where">[\s\S]*?<\/span>)?)/g)].map((m) => plain(m[1]!));
  const story = (): string[] => e.wiki.filterTiddlers(`[list[${STORY}]]`) as string[];
  const open = (...titles: string[]): void => e.setTiddler({ title: STORY, list: titles.map((t) => `[[${t}]]`).join(" ") });
  const draft = (of: string, more: Record<string, string> = {}): void => e.setTiddler({ title: draftOf(of), "draft.of": of, "draft.title": of, text: "seed words", ...more });
  const field = (title: string, name: string): unknown => wiki().getTiddler(title)?.fields[name];
  const note = (of: string): Record<string, unknown> => { const f = wiki().getTiddler(home(of))?.fields ?? {}; return Object.fromEntries(Object.entries(f).filter(([k]) => k.startsWith("lar-"))); };
  /** The word the press leaves for the editor that will draw: which draft takes the caret, and in which window. */
  const caret = (): unknown[] => [field("$:/temp/lares/draft-focus", "text"), field("$:/temp/lares/draft-focus", "lar-window")];
  /** Press the notice of the draft of `of`, the way a person's click runs its actions. */
  const press = (of: string): void => {
    source(`<$transclude $tiddler="${LIST}" $mode="block"/>`);
    const fake = (e.$tw as unknown as { fakeDocument: { createElement(tag: string): unknown } }).fakeDocument;
    const root = wiki().makeWidget(wiki().parseTiddler("$:/temp/test/draws"), { document: fake });
    root.render(fake.createElement("div"), null);
    const find = (w: Widget): Widget | null => {
      if (w.attributes?.["data-lar-draft"] === draftOf(of)) return w;
      for (const child of w.children ?? []) { const hit = find(child); if (hit) return hit; }
      return null;
    };
    const button = find(root);
    expect(button, `no notice for ${of}`).not.toBeNull();
    // The navigate action reads where its button stands on screen; the fake page has no screen.
    Object.assign(button!, { getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 }) });
    button!.invokeActionString!(button!.actions!, button, {});
  };

  beforeAll(async () => {
    e = await bootTestWiki();
    e.setTiddler({ title: PAGE, type: "text/memetic-wikitext+tiddlywiki", text: "seed words" });
    e.setTiddler({ title: SECTION, text: "entry words" });
    e.setTiddler({ title: OTHER, text: "second words" });
  });
  beforeEach(() => {
    for (const t of e.wiki.filterTiddlers("[prefix[$:/temp/lares/]] [prefix[$:/temp/test/]] [has[draft.of]] [prefix[$:/state/folded/]]") as string[]) wiki().deleteTiddler(t);
    wiki().deleteTiddler(WINDOW);
    open(PAGE);
  });

  describe("the home note", () => {
    test("a page's draft notes its river, its card and the card's stop", () => {
      draft(PAGE);
      open(draftOf(PAGE));
      editor(PAGE);
      expect(note(PAGE)).toEqual({ "lar-where": "river", "lar-card": PAGE, "lar-aperture": "arc", "lar-story": STORY });
      expect(Object.keys(wiki().getTiddler(draftOf(PAGE))!.fields).filter((k) => k.startsWith("lar-"))).toEqual([]);
    });

    test("a section edited in place notes its card and its band", () => {
      draft(SECTION);
      draw(`<$tiddler tiddler="${PAGE}"><$let storyTiddler="${PAGE}" _ahu-draft="${draftOf(SECTION)}"><$transclude $tiddler="lar:///ha.ka.ba/lararium/templates/ahu/edit" $mode="block"/></$let></$tiddler>`);
      expect(note(SECTION)).toEqual({ "lar-where": "band", "lar-card": PAGE, "lar-band": SECTION, "lar-aperture": "arc", "lar-story": STORY });
    });

    test("a section edited in a window notes the window", () => {
      draft(SECTION);
      draw(`<$let mentatWindow="${WINDOW}" storyTiddler="${PAGE}" _ahu-draft="${draftOf(SECTION)}"><$transclude $tiddler="lar:///ha.ka.ba/lararium/templates/ahu/edit" $mode="block"/></$let>`);
      expect(note(SECTION)).toMatchObject({ "lar-where": "window", "lar-window": WINDOW, "lar-card": PAGE, "lar-band": SECTION });
    });

    test("a card turned down leaves the note at the stop that showed the editor whole", () => {
      draft(PAGE);
      editor(PAGE);
      e.setTiddler({ title: seat(PAGE), text: "pulse" });
      editor(PAGE);
      expect(note(PAGE)["lar-aperture"]).toBe("arc");
    });
  });

  describe("the editor's answer", () => {
    test("the editor that draws the asked draft takes the word; another window's editor leaves it", () => {
      draft(PAGE);
      e.setTiddler({ title: "$:/temp/lares/draft-focus", text: draftOf(PAGE), "lar-window": WINDOW });
      editor(PAGE);
      expect(caret()[0]).toBe(draftOf(PAGE));
      e.setTiddler({ title: "$:/temp/lares/draft-focus", text: draftOf(PAGE), "lar-window": "" });
      editor(PAGE);
      expect(caret()[0]).toBeUndefined();
    });
  });

  describe("the press", () => {
    test("opens the card in its river at the noted stop, unfolds the band and puts focus in its editor", () => {
      draft(SECTION);
      e.setTiddler({ title: home(SECTION), "lar-where": "band", "lar-card": PAGE, "lar-band": SECTION, "lar-aperture": "theme", "lar-story": STORY });
      e.setTiddler({ title: seat(PAGE), text: "pulse" });
      e.setTiddler({ title: `$:/state/folded/${PAGE}`, text: "hide" });
      open(OTHER);
      press(SECTION);
      expect(story()).toContain(PAGE);
      expect(story()).not.toContain(draftOf(SECTION));
      expect(wiki().getTiddlerText(seat(PAGE))).toBe("theme");
      expect(wiki().getTiddler(`$:/state/folded/${PAGE}`)).toBeUndefined();
      expect(field("$:/HistoryList", "current-tiddler")).toBe(PAGE);
      expect(caret()).toEqual([draftOf(SECTION), ""]);
    });

    test("a page's draft opens as its own card at the noted stop", () => {
      draft(PAGE);
      e.setTiddler({ title: home(PAGE), "lar-where": "river", "lar-card": PAGE, "lar-aperture": "measure", "lar-story": STORY });
      e.setTiddler({ title: seat(PAGE), text: "beat" });
      open(OTHER);
      press(PAGE);
      expect(story()).toContain(draftOf(PAGE));
      expect(wiki().getTiddlerText(seat(PAGE))).toBe("measure");
      expect(field("$:/HistoryList", "current-tiddler")).toBe(PAGE);
      expect(caret()).toEqual([draftOf(PAGE), ""]);
    });

    test("a window that still stands takes the draft: its tab comes forward", () => {
      draft(SECTION);
      e.setTiddler({ title: WINDOW, tags: "$:/MentatWindow", list: `${OTHER} ${PAGE}`, "current-tab": OTHER });
      e.setTiddler({ title: home(SECTION), "lar-where": "window", "lar-window": WINDOW, "lar-card": PAGE, "lar-band": SECTION, "lar-aperture": "arc", "lar-story": STORY });
      open(OTHER, WINDOW);
      press(SECTION);
      expect(field(WINDOW, "current-tab")).toBe(PAGE);
      expect(story()).not.toContain(PAGE);
      expect(caret()).toEqual([draftOf(SECTION), WINDOW]);
    });

    test("a window that closed falls back to the card in the river", () => {
      draft(SECTION);
      e.setTiddler({ title: home(SECTION), "lar-where": "window", "lar-window": WINDOW, "lar-card": PAGE, "lar-band": SECTION, "lar-aperture": "arc", "lar-story": STORY });
      open(OTHER);
      press(SECTION);
      expect(story()).toContain(PAGE);
      expect(wiki().getTiddlerText(seat(PAGE))).toBe("arc");
      expect(caret()).toEqual([draftOf(SECTION), ""]);
    });

    test("a draft with no note falls back the same way: the card whole, never a bare editor", () => {
      draft(SECTION);
      open(OTHER);
      press(SECTION);
      expect(story()).toContain(PAGE);
      expect(story()).not.toContain(draftOf(SECTION));
      expect(wiki().getTiddlerText(seat(PAGE))).toBe("arc");
    });
  });

  describe("the line", () => {
    test("says where the draft lives, and says nothing more where no note stands", () => {
      draft(SECTION);
      draft(OTHER);
      expect(lines(list())).toEqual(expect.arrayContaining(["draft of first-seed#/entry", "draft of second"]));
      e.setTiddler({ title: home(SECTION), "lar-where": "band", "lar-card": PAGE, "lar-band": SECTION, "lar-aperture": "arc" });
      e.setTiddler({ title: WINDOW, tags: "$:/MentatWindow", list: OTHER, "current-tab": OTHER });
      e.setTiddler({ title: home(OTHER), "lar-where": "window", "lar-window": WINDOW, "lar-card": OTHER, "lar-aperture": "arc" });
      open(PAGE, WINDOW);
      expect(lines(list())).toEqual(expect.arrayContaining(["draft of first-seed#/entry · in its card", "draft of second · in a window"]));
      wiki().deleteTiddler(WINDOW);
      expect(lines(list())).toContain("draft of second · in its card");
    });

    test("eight stand, and the rest rest behind `and N more`, which a press unfolds", () => {
      for (let n = 1; n <= 9; n++) draft(`Room ${n}`);
      expect(lines(list())).toHaveLength(8);
      expect(plain(list())).toContain("and 1 more");
      e.setTiddler({ title: "$:/temp/lares/drafts-more", text: "open" });
      expect(lines(list())).toHaveLength(9);
    });
  });

  describe("the card's stop", () => {
    test("draws as the dial's own bars, lit up to the stop, with the word on the hover", () => {
      draft(SECTION);
      e.setTiddler({ title: home(SECTION), "lar-where": "band", "lar-card": PAGE, "lar-band": SECTION, "lar-aperture": "measure" });
      const html = list(), mark = html.match(/<span[^>]*class="lar-dial lar-draft-grain"[^>]*>[\s\S]*?<\/span><\/span><\/span>/)?.[0] ?? "";
      const tag = mark.slice(0, mark.indexOf(">"));
      for (const attr of ['data-lar-grain="measure"', 'title="measure"', 'aria-label="measure"']) expect(tag, attr).toContain(attr);
      expect([...mark.matchAll(/class="lar-dial-bar"/g)]).toHaveLength(5);
      expect([...mark.matchAll(/<span[^>]*lar-dial-at[^>]*>/g)].map((m) => /data-lar-grain="([a-z]+)"/.exec(m[0])?.[1])).toEqual(["measure"]);
      expect(plain(html)).not.toContain("measure");
    });
  });

  describe("a note leaves with its draft", () => {
    test("the list's draw sweeps the note of a draft that no longer stands, and keeps a live one's", () => {
      draft(PAGE);
      e.setTiddler({ title: home(PAGE), "lar-where": "river", "lar-card": PAGE, "lar-aperture": "arc" });
      e.setTiddler({ title: home(OTHER), "lar-where": "river", "lar-card": OTHER, "lar-aperture": "theme" });
      list();
      expect(wiki().getTiddler(home(OTHER))).toBeUndefined();
      expect(wiki().getTiddler(home(PAGE))).toBeDefined();
    });

    test("a save or a cancel takes the note with the draft while the list stands drawn", () => {
      draft(PAGE);
      e.setTiddler({ title: home(PAGE), "lar-where": "river", "lar-card": PAGE, "lar-aperture": "arc" });
      source(`<$transclude $tiddler="${LIST}" $mode="block"/>`);
      const fake = (e.$tw as unknown as { fakeDocument: { createElement(tag: string): unknown } }).fakeDocument;
      const root = wiki().makeWidget(wiki().parseTiddler("$:/temp/test/draws"), { document: fake });
      root.render(fake.createElement("div"), null);
      expect(wiki().getTiddler(home(PAGE))).toBeDefined();
      wiki().deleteTiddler(draftOf(PAGE));
      root.refresh!({ [draftOf(PAGE)]: { deleted: true } });
      expect(wiki().getTiddler(home(PAGE))).toBeUndefined();
    });
  });

  describe("the newest first", () => {
    test("the eight shown hold the most recently changed, so the one just left never waits behind `and N more`", () => {
      for (let n = 1; n <= 9; n++) draft(`Room ${n}`, { modified: `2026010${n}000000000` });
      expect(lines(list())).toEqual([9, 8, 7, 6, 5, 4, 3, 2].map((n) => `draft of Room ${n}`));
    });
  });

  describe("a narrow page", () => {
    const whole = readFileSync(new URL("../tiddlers-lararium/drafts/frame-drafts-style.tid", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const narrow = whole.match(/@media \(max-width: 600px\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/)?.[1] ?? "";

    test("the notices take one line that scrolls sideways, and `and N more` stands outside the scroll", () => {
      expect(narrow).toMatch(/\.lar-draft-lines \{[^}]*flex-wrap: nowrap;/);
      expect(narrow).toMatch(/\.lar-draft-lines \{[^}]*overflow-x: auto;/);
      for (let n = 1; n <= 9; n++) draft(`Room ${n}`);
      expect(list()).toMatch(/<\/span><\/span><button[^>]*lar-drafts-more/);
    });
  });

  describe("a folded draft", () => {
    test("with no house state the list holds what the core's holds: the drafts outside the river", () => {
      draft(PAGE);
      draft(OTHER);
      open(draftOf(PAGE));
      expect(lines(list())).toEqual(["draft of second"]);
    });

    test("a page's draft in the river joins the list where its card turns below the editor", () => {
      draft(PAGE);
      open(draftOf(PAGE));
      for (const [stop, listed] of [["pulse", 1], ["beat", 1], ["measure", 0], ["arc", 0], ["theme", 0]] as const) {
        e.setTiddler({ title: seat(PAGE), text: stop });
        expect(lines(list()), stop).toHaveLength(listed);
      }
    });

    test("a record's draft draws its whole editor at every stop, so it stays off the list", () => {
      e.setTiddler({ title: "First Frost", "lar-kind": "record", text: "2026-11-03" });
      draft("First Frost", { "lar-kind": "record" });
      open(draftOf("First Frost"));
      e.setTiddler({ title: seat("First Frost"), text: "pulse" });
      expect(lines(list())).toEqual([]);
    });
  });
});
