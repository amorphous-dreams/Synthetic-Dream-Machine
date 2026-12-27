/**
 * ONE NAME EVERYWHERE. The frame's headline names a page down a gradient (a declared `lar-name`, an address's last segment with
 * its fragment, the title whole). `lar.name` answers that same name as one string, and a link that carries no words of its own
 * draws it: so the sidebar's Open list, every list drawn through the core's list item, and a bare `<$link/>` in prose read as
 * the headline reads. Words an author wrote for a link stand as written.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const NOTE = "lar:///ha.ka.ba/garden/notes/first-seed", SECTION = `${NOTE}#/entry`, FROST = "lar:///ha.ka.ba/garden/ledger/first-frost";
const CENSUS = [NOTE, SECTION, FROST, "Room 4", "$:/garden/tools/rake", "elyncia:lar://forge/ha.ka.ba/Big_Plan%20B", "lar://herm/", "lar:///broken//address", "A plain <b> & title", "declares plainly"];

describe.skipIf(wikiSkip)(`one name everywhere${skipNote}`, () => {
  let e: TW5Engine;
  const name = (title: string): string[] => e.wiki.filterTiddlers("[<at>lar.name[]]", { getVariable: (word: string) => (word === "at" ? title : undefined) } as never) as string[];
  const draws = (text: string): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n${text}` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  const plain = (html: string): string => html.replace(/<[^>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim();
  const links = (html: string): Array<{ words: string; hover: string | null }> => [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((hit) => ({ words: plain(hit[2]!), hover: hit[1]!.match(/ title="([^"]*)"/)?.[1] ?? null }));

  beforeAll(async () => {
    e = await bootTestWiki();
    for (const title of CENSUS) e.setTiddler({ title, text: "words" });
    e.setTiddler({ title: FROST, "lar-name": "First Frost", text: "2026-11-03" });
    e.setTiddler({ title: "declares plainly", "lar-name": "The Rake & Hoe", text: "x" });
    e.setTiddler({ title: "lar:///ha.ka.ba/hushed", "lar-name": "", text: "x" });
  });

  describe("lar.name", () => {
    test("a declared name leads, then an address's last segment with its fragment, then the title whole", () => {
      expect(name(FROST)).toEqual(["First Frost"]);
      expect(name("declares plainly")).toEqual(["The Rake & Hoe"]);
      expect(name(NOTE)).toEqual(["first-seed"]);
      expect(name(SECTION)).toEqual(["first-seed#/entry"]);
      expect(name("lar:///ha.ka.ba/hushed")).toEqual(["hushed"]);
      expect(name("lar://herm/")).toEqual(["herm"]);
      for (const title of ["Room 4", "$:/garden/tools/rake", "lar:///broken//address", "never made"]) expect(name(title)).toEqual([title]);
      expect(name("lar:///ha.ka.ba/garden/never-made")).toEqual(["never-made"]);
    });

    test("it answers the words the headline draws, for every title in the census", () => {
      // A `$:/` title parts ways by design: the headline draws its last segment over a trail that carries the path, while a
      // list, which draws no trail, keeps the whole path.
      for (const title of CENSUS.filter((title) => !title.startsWith("$:/"))) {
        const page = draws(`<$tiddler tiddler="""${title}"""><$transclude $tiddler="$:/core/ui/ViewTemplate/title" $mode="block"/></$tiddler>`);
        expect(plain(page.match(/<h2 class="tc-title"[^>]*>[\s\S]*?<\/h2>/)![0]), title).toBe(name(title)[0]);
      }
    });
  });

  describe("a link with no words of its own", () => {
    test("draws the name, and keeps the address on its hover", () => {
      expect(links(draws(`<$link to="${NOTE}"/>`))).toEqual([{ words: "first-seed", hover: NOTE }]);
      expect(links(draws(`<$link to="${SECTION}"/>`))).toEqual([{ words: "first-seed#/entry", hover: SECTION }]);
      expect(links(draws(`<$link to="${FROST}"/>`))).toEqual([{ words: "First Frost", hover: FROST }]);
      expect(links(draws(`<$tiddler tiddler="${NOTE}"><$link/></$tiddler>`))).toEqual([{ words: "first-seed", hover: NOTE }]);
    });

    test("draws a plain title and a `$:/` title exactly as the core draws them, with no hover added", () => {
      expect(links(draws(`<$link to="Room 4"/>`))).toEqual([{ words: "Room 4", hover: null }]);
      expect(links(draws(`<$link to="$:/garden/tools/rake"/>`))).toEqual([{ words: "$:/garden/tools/rake", hover: null }]);
    });

    test("an author's words stand as written, and so does an address written out in double brackets", () => {
      expect(links(draws(`<$link to="${NOTE}">the seed</$link>`))[0]!.words).toBe("the seed");
      expect(links(draws(`[[${NOTE}]]`))[0]!.words).toBe(NOTE);
      expect(links(draws(`[[the seed|${NOTE}]]`))[0]!.words).toBe("the seed");
    });

    test("an author's tooltip stands over the address", () => {
      expect(links(draws(`<$link to="${NOTE}" tooltip="a seed"/>`))).toEqual([{ words: "first-seed", hover: "a seed" }]);
    });

    test("follows a name declared after the link drew", () => {
      const LATE = "lar:///ha.ka.ba/garden/notes/late";
      e.setTiddler({ title: LATE, text: "x" });
      e.setTiddler({ title: "$:/temp/test/late", type: "text/vnd.tiddlywiki", text: `<$link to="${LATE}"/>` });
      const wiki = e.wiki as unknown as { makeWidget(parser: unknown, options?: object): { render(parent: unknown, next: null): void; refresh(changed: Record<string, unknown>): boolean }; parseTiddler(title: string): unknown };
      const document = (e.$tw as unknown as { fakeDocument: { createElement(tag: string): { innerHTML: string } } }).fakeDocument;
      const root = wiki.makeWidget(wiki.parseTiddler("$:/temp/test/late"), { document }), into = document.createElement("div");
      root.render(into, null);
      expect(plain(into.innerHTML)).toBe("late");
      e.setTiddler({ title: LATE, "lar-name": "Late Bloom", text: "x" });
      root.refresh({ [LATE]: { modified: true } });
      expect(plain(into.innerHTML)).toBe("Late Bloom");
    });
  });

  describe("beside the house's other reading of the link", () => {
    test("the name link climbs the prototype chain to its base, and names the core's module nowhere", () => {
      const source = e.wiki.getTiddlerText("lar:///ha.ka.ba/lararium/tw5/widgets/name-link")!;
      expect(source).not.toContain("$:/core/modules/widgets/link.js");
      expect(source).toMatch(/getPrototypeOf/);
    });
  });

  describe("the core's own lists", () => {
    test("the sidebar's Open list reads by name", () => {
      e.setTiddler({ title: "$:/StoryList", list: [NOTE, FROST, "Room 4"].map((title) => (title.includes(" ") ? `[[${title}]]` : title)).join(" "), text: "" });
      const open = links(draws(`<$let tv-story-list="$:/StoryList" tv-history-list="$:/HistoryList"><$transclude $tiddler="$:/core/ui/SideBar/Open" $mode="block"/></$let>`)).map((link) => link.words);
      expect(open).toEqual(["first-seed", "First Frost", "Room 4"]);
    });

    test("a list drawn through the core's list item reads by name: search results, tagging, references", () => {
      const listed = links(draws(`<$list filter="[[${NOTE}]] [[${FROST}]] [[Room 4]]" template="$:/core/ui/ListItemTemplate"/>`));
      expect(listed.map((link) => link.words)).toEqual(["first-seed", "First Frost", "Room 4"]);
      expect(listed.map((link) => link.hover)).toEqual([NOTE, FROST, null]);
    });
  });
});
