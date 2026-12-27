/**
 * A PILL DRAWS A PULSE. A tag pill says its tag's name down the frame's gradient (`lar.name`), with the literal title on its
 * hover, and a tag whose address names another wiki wears that wiki's mark. On a page, a pill that only repeats a segment of the
 * page's own trail falls away, and the plumbing tags (a `$:/` title, a tag whose own tiddler declares `lar-tag: plumbing`, a tag
 * whose own tiddler wears a `$:/tags/…` tag) fold behind one quiet count that a press unfolds.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const NOTE = "lar:///ha.ka.ba/garden/notes/first-seed", HERB = "lar:///ha.ka.ba/garden/kinds/herb", FAR = "lar://herm/ha.ka.ba/almanac/frost";
const SIGIL = "lar:///ha.ka.ba/garden/sigils/sow", QUIET = "lar:///ha.ka.ba/garden/lanes/inbox", FOLD = `$:/temp/lares/tags/${NOTE}`;

describe.skipIf(wikiSkip)(`a pill draws a pulse${skipNote}`, () => {
  let e: TW5Engine;
  const draws = (text: string): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n${text}` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  const tags = (title: string): string => draws(`<$tiddler tiddler="${title}"><$transclude $tiddler="$:/core/ui/ViewTemplate/tags" $mode="block"/></$tiddler>`);
  const plain = (html: string): string => html.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
  /** Each pill as its drawn words and its hover, in drawn order. */
  const pills = (html: string): Array<{ words: string; hover: string | null }> =>
    [...html.matchAll(/<span class="tc-tag-(?:exists|missing)"([^>]*)>([\s\S]*?)<\/span>\s*<\/(?:span|button)>/g)].map((hit) => ({ words: plain(hit[2]!), hover: hit[1]!.match(/ title="([^"]*)"/)?.[1] ?? null }));
  const words = (html: string): string[] => pills(html).map((pill) => pill.words);
  const remove = (title: string): void => (e.wiki as unknown as { deleteTiddler(title: string): void }).deleteTiddler(title);

  beforeAll(async () => {
    e = await bootTestWiki();
    e.setTiddler({ title: NOTE, text: "Seed words.", tags: `garden ${HERB} ${FAR} lar:///ha.ka.ba/garden/notes lar:///ha.ka.ba/garden $:/tags/Stylesheet $:/garden/shed ${SIGIL} ${QUIET}` });
    e.setTiddler({ title: HERB, "lar-name": "Herbs", text: "" });
    e.setTiddler({ title: SIGIL, tags: "$:/tags/Global", text: "" });
    e.setTiddler({ title: QUIET, "lar-tag": "plumbing", text: "" });
  });

  describe("the pill", () => {
    test("says the tag's name, and keeps its literal title on the hover", () => {
      expect(pills(draws(`<<tag "${HERB}">>`))).toEqual([{ words: "Herbs", hover: HERB }]);
      expect(pills(draws(`<<tag "lar:///ha.ka.ba/garden/kinds/root">>`))).toEqual([{ words: "root", hover: "lar:///ha.ka.ba/garden/kinds/root" }]);
      expect(pills(draws(`<<tag-pill "${HERB}">>`))).toEqual([{ words: "Herbs", hover: HERB }]);
    });

    test("draws a plain tag as written", () => {
      expect(words(draws(`<<tag "garden">>`))).toEqual(["garden"]);
      expect(words(draws(`<<tag "$:/tags/Stylesheet">>`))).toEqual(["$:/tags/Stylesheet"]);
    });

    test("a tag that names another wiki wears that wiki's mark; a tag here wears none", () => {
      const far = draws(`<<tag "${FAR}">>`);
      expect(far).toMatch(/<span class="lar-pill-rests" title="herm">⇄<\/span>/);
      expect(words(far)).toEqual(["frost"]);
      expect(draws(`<<tag "${HERB}">>`)).not.toContain("lar-pill-rests");
      e.setTiddler({ title: "$:/temp/lares/wikis", here: "herm" });
      expect(draws(`<<tag "${FAR}">>`)).not.toContain("lar-pill-rests");
      remove("$:/temp/lares/wikis");
    });

    test("keeps the core's colour and icon fields", () => {
      e.setTiddler({ title: "tinted", color: "#123456", text: "" });
      expect(draws(`<<tag "tinted">>`)).toContain("background-color:#123456");
      remove("tinted");
    });
  });

  describe("a page's pills", () => {
    test("a pill that repeats a segment of the page's own trail falls away, and the plumbing folds behind one count", () => {
      const html = tags(NOTE);
      expect(words(html)).toEqual(["frost", "garden", "Herbs"]);
      expect(html).toMatch(/<button[^>]*class="[^"]*lar-tags-more[^"]*"[^>]*>\+4<\/button>/);
    });

    test("a press unfolds the plumbing, after the page's own pills, each group in the order of its names", () => {
      e.setTiddler({ title: FOLD, text: "open" });
      expect(words(tags(NOTE))).toEqual(["frost", "garden", "Herbs", "$:/garden/shed", "$:/tags/Stylesheet", "inbox", "sow"]);
      remove(FOLD);
    });

    test("a page with no plumbing draws no count; a page with plumbing alone draws the count", () => {
      e.setTiddler({ title: "Room 4", tags: "garden", text: "x" });
      e.setTiddler({ title: "Room 5", tags: "$:/tags/Stylesheet", text: "x" });
      expect(tags("Room 4")).not.toContain("lar-tags-more");
      expect(words(tags("Room 5"))).toEqual([]);
      expect(tags("Room 5")).toContain(">+1</button>");
    });
  });
});
