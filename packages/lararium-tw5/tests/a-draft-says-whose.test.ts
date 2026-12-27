/**
 * A DRAFT SAYS WHOSE DRAFT IT HOLDS. The core names a draft by a title it mints (`Draft of 'lar:///…'`), which shouts the address
 * the frame's headline just hid. A draft goes by "draft of" and the name of the page it began from, section and all: `lar.name`
 * answers it, so the Open list and every link read it, and the edit frame's head draws it in place of the minted title. The
 * `draft.of` FIELD decides, never the title's words.
 *
 * The head stands over the core's `EditTemplate/controls`, a short copy; the shelved body's digest stays pinned here, so a core
 * that changes its controls reds this file until an eye reads the difference.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const PAGE = "lar:///ha.ka.ba/garden/notes/first-seed", SECTION = `${PAGE}#/entry`, FROST = "lar:///ha.ka.ba/garden/ledger/first-frost";
const draftOf = (page: string): string => `Draft of '${page}'`;

describe.skipIf(wikiSkip)(`a draft's name${skipNote}`, () => {
  let e: TW5Engine;
  const name = (title: string): string[] => e.wiki.filterTiddlers("[<at>lar.name[]]", { getVariable: (word: string) => (word === "at" ? title : undefined) } as never) as string[];
  const draws = (text: string): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n${text}` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  const frame = (draft: string): string => draws(`<$tiddler tiddler="${draft}"><$transclude $tiddler="$:/core/ui/EditTemplate" $mode="block"/></$tiddler>`);
  const plain = (html: string): string => html.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  const head = (html: string): string => html.match(/<span class="lar-draft-of"[^>]*>[\s\S]*?<\/span><span class="tc-tiddler-controls/)?.[0] ?? "";

  beforeAll(async () => {
    e = await bootTestWiki();
    e.setTiddler({ title: PAGE, text: "seed words" });
    e.setTiddler({ title: FROST, "lar-name": "First Frost", text: "2026-11-03" });
    for (const page of [PAGE, SECTION, "Room 4"]) e.setTiddler({ title: draftOf(page), "draft.of": page, "draft.title": page, text: "seed words" });
    // A draft copies its page's fields, the declared name among them.
    e.setTiddler({ title: draftOf(FROST), "draft.of": FROST, "draft.title": FROST, "lar-name": "First Frost", text: "2026-11-03" });
  });

  describe("lar.name", () => {
    test("a draft goes by `draft of` and its page's name, section and all", () => {
      expect(name(draftOf(PAGE))).toEqual(["draft of first-seed"]);
      expect(name(draftOf(SECTION))).toEqual(["draft of first-seed#/entry"]);
      expect(name(draftOf("Room 4"))).toEqual(["draft of Room 4"]);
    });

    test("the draft's own copy of a declared name never hides that it holds a draft", () => {
      expect(name(draftOf(FROST))).toEqual(["draft of First Frost"]);
      expect(name(FROST)).toEqual(["First Frost"]);
    });

    test("the field decides: a page whose title only reads like a draft keeps its title", () => {
      e.setTiddler({ title: "Draft of Beer", text: "a recipe" });
      expect(name("Draft of Beer")).toEqual(["Draft of Beer"]);
    });

    test("a draft of a draft says so once, and a draft naming itself ends", () => {
      e.setTiddler({ title: "second hand", "draft.of": draftOf(PAGE), text: "x" });
      expect(name("second hand")).toEqual([`draft of ${draftOf(PAGE)}`]);
      e.setTiddler({ title: "loop", "draft.of": "loop", text: "x" });
      expect(name("loop")).toEqual(["draft of loop"]);
    });
  });

  describe("the edit frame's head", () => {
    test("draws `draft of` and the page's name, the page's address on the hover, and the minted title nowhere", () => {
      const html = frame(draftOf(PAGE));
      expect(plain(head(html).replace(/<span class="tc-tiddler-controls$/, ""))).toBe("draft of first-seed");
      expect(head(html)).toContain(`title="${PAGE}"`);
      // The minted title still keys the frame's state and attributes; no words a reader sees carry it.
      expect(plain(html.replace(/<textarea[\s\S]*?<\/textarea>/g, ""))).not.toMatch(/Draft of/);
    });

    test("a section's draft names its section", () => {
      expect(plain(head(frame(draftOf(SECTION))).replace(/<span class="tc-tiddler-controls$/, ""))).toBe("draft of first-seed#/entry");
    });

    test("the toolbar draws every button the core's own controls draw", () => {
      const buttons = (html: string): string[] => [...(html.match(/<span class="tc-tiddler-controls tc-titlebar">[\s\S]*?<\/span><\/div>/)?.[0] ?? "").matchAll(/<button[^>]*class="([^"]*)"/g)].map((hit) => hit[1]!);
      const core = draws(`<$tiddler tiddler="${draftOf(PAGE)}"><$transclude $tiddler="$:/core" $subtiddler="$:/core/ui/EditTemplate/controls" $mode="block"/></$tiddler>`);
      expect(buttons(core).length).toBeGreaterThan(1);
      expect(buttons(frame(draftOf(PAGE)))).toEqual(buttons(core));
    });

    test("the shelved core's controls hold the body this head was cut from", () => {
      const shelved = (e.wiki as unknown as { getSubTiddler(plugin: string, title: string): { fields: { text: string } } }).getSubTiddler("$:/core", "$:/core/ui/EditTemplate/controls").fields.text;
      expect(createHash("sha256").update(shelved).digest("hex")).toBe("234319829e35a45047a078dabc10221abdcd7e69e80c844d8537a6887323ba71");
    });
  });

  describe("the core's own lists", () => {
    test("the list of drafts waiting outside the river reads each by whose draft it holds", () => {
      e.setTiddler({ title: "$:/StoryList", list: "[[Room 4]]", text: "" });
      const html = draws(`<$transclude $tiddler="$:/core/ui/PageTemplate/drafts" $mode="block"/>`);
      const waiting = [...html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map((hit) => plain(hit[1]!));
      expect(waiting).toEqual(expect.arrayContaining(["draft of first-seed", "draft of first-seed#/entry", "draft of First Frost"]));
      expect(waiting.filter((words) => words.startsWith("Draft of '"))).toEqual([]);
      const shelved = (e.wiki as unknown as { getSubTiddler(plugin: string, title: string): { fields: { text: string } } }).getSubTiddler("$:/core", "$:/core/ui/PageTemplate/drafts").fields.text;
      expect(createHash("sha256").update(shelved).digest("hex")).toBe("2c844b796b612df7b1b4799b42a887976fdb4b9e4e16d0efea580b223fd9283b");
    });

    test("the sidebar's Open list reads a draft by whose draft it holds", () => {
      e.setTiddler({ title: "$:/StoryList", list: `[[${draftOf(PAGE)}]] [[Room 4]]`, text: "" });
      const open = [...draws(`<$let tv-story-list="$:/StoryList" tv-history-list="$:/HistoryList"><$transclude $tiddler="$:/core/ui/SideBar/Open" $mode="block"/></$let>`).matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map((hit) => plain(hit[1]!));
      expect(open).toEqual(["draft of first-seed", "Room 4"]);
    });
  });
});

describe("the editor toolbar's colours", () => {
  const whole = readFileSync(new URL("../tiddlers/frame-edit-style.tid", import.meta.url), "utf8");
  const css = whole.slice(whole.indexOf("\n\n", whole.indexOf("\\rules")) + 2).replace(/\/\*[\s\S]*?\*\//g, "");
  const rule = (selector: string): string => css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{([^}]*)\\}`))?.[1] ?? "";

  test("a button rests on no ground and takes the page toolbar's own stroke", () => {
    expect(rule(".tc-editor-toolbar button")).toMatch(/background-color:\s*transparent/);
    expect(rule(".tc-editor-toolbar button")).toMatch(/fill:\s*<<colour tiddler-controls-foreground>>/);
    expect(rule(".tc-editor-toolbar button:hover")).toMatch(/fill:\s*<<colour tiddler-controls-foreground-hover>>/);
    expect(rule(".tc-editor-toolbar button.tc-selected")).toMatch(/fill:\s*<<colour tiddler-controls-foreground-selected>>/);
  });

  test("the sheet names every colour through the palette", () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });
});
