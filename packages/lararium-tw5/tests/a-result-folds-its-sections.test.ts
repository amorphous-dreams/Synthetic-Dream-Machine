/**
 * A RESULT FOLDS ITS SECTIONS.
 *
 * ── WHY ──────────────────────────────────────────────────────────────
 * A page and each of its sections rest as tiddlers of their own, so one common word answered 725 entries, most of them the
 * sections of a few pages (seen 2026-12-27). A reader looks for a page first. Each page now answers once, with a dashed
 * count of its matching sections beside it, the mark a tag pill already uses for its plumbing; a press unfolds them.
 *
 * ── WHAT THIS HOLDS ──────────────────────────────────────────────────────────
 * The two search filters answer each page once (`lar.uri:bare`, then `unique`), so the keys that walk the results walk
 * pages. An entry whose sections match carries a count and draws them only once its fold stands open. A page whose own
 * words miss the search still answers where a section matches. The address reader decides what counts as a section. The
 * shelved core body's digest stays pinned, so a core that changes its list says so here.
 */
import { beforeAll, describe, expect, test } from "vitest";
import { createHash } from "node:crypto";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const PAGE = "lar:///ha.ka.ba/garden/notes/first-seed", LONE = "lar:///ha.ka.ba/garden/notes/heap";
const LIST = "$:/core/ui/DefaultSearchResultList";

describe.skipIf(wikiSkip)(`a result folds its sections${skipNote}`, () => {
  let e: TW5Engine;
  const results = (word: string): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$let userInput="${word}" configTiddler="${LIST}" searchListState="$:/temp/test/search-state"><$transclude $tiddler="${LIST}" $mode="block"/></$let>` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  const titleMatches = (html: string): string => html.split(/All matches|<small>[^<]*<\/small>/)[1] ?? "";
  const links = (html: string): string[] => [...html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map((hit) => hit[1]!.replace(/<[^>]*>/g, ""));

  beforeAll(async () => {
    e = await bootTestWiki();
    e.setTiddler({ title: PAGE, text: "The compost warms." });
    e.setTiddler({ title: `${PAGE}#/entry`, text: "The entry's own words." });
    e.setTiddler({ title: `${PAGE}#/second`, text: "A second section, with a quince in it." });
    e.setTiddler({ title: LONE, text: "Turn the heap." });
    e.setTiddler({ title: "Room first-seed #/4", text: "a plain title that only looks like a section" });
  });

  test("a page answers once, with a count of its matching sections beside it", () => {
    const first = titleMatches(results("first-seed"));
    expect(links(first).filter((name) => name === "first-seed").length).toBe(1);
    expect(links(first)).not.toContain("first-seed#/entry");
    expect(first).toMatch(/<button[^>]*class="[^"]*lar-result-more[^"]*"[^>]*>\+2<\/button>/);
  });

  test("an open fold draws the sections, and a shut one draws none", () => {
    e.setTiddler({ title: `$:/temp/lares/search/${PAGE}`, text: "open" });
    const open = titleMatches(results("first-seed"));
    expect(links(open)).toEqual(expect.arrayContaining(["first-seed", "first-seed#/entry", "first-seed#/second"]));
    expect(open).toMatch(/class="lar-result-slots"/);
    e.setTiddler({ title: `$:/temp/lares/search/${PAGE}`, text: "shut" });
    expect(titleMatches(results("first-seed"))).not.toMatch(/class="lar-result-slots"/);
  });

  test("a page with no matching section carries no count, and a plain title stays itself", () => {
    const html = titleMatches(results("heap"));
    expect(links(html)).toContain("heap");
    expect(html).not.toContain("lar-result-more");
    const plain = titleMatches(results("Room first"));
    expect(links(plain)).toContain("Room first-seed #/4");
    expect(plain).not.toContain("lar-result-more");
  });

  test("a page whose own words miss the search still answers where a section matches", () => {
    const all = results("quince");
    expect(links(all).filter((name) => name === "first-seed").length).toBeGreaterThan(0);
    expect(all).toMatch(/>\+1<\/button>/);
  });

  test("both filters answer each page once, so the keys walk pages", () => {
    const fields = e.wiki.getTiddler(LIST)!.fields as Record<string, string>;
    for (const name of ["first-search-filter", "second-search-filter"]) expect(fields[name]).toMatch(/lar\.uri:bare\[\]unique\[\]/);
    expect(e.wiki.filterTiddlers(fields["first-search-filter"]!.replace("<userInput>", "[first-seed]")).filter((t) => t.startsWith(PAGE))).toEqual([PAGE]);
  });

  test("the shelved core's list holds the body this one was cut from", () => {
    const shelved = (e.wiki as unknown as { getSubTiddler(plugin: string, title: string): { fields: { text: string } } }).getSubTiddler("$:/core", LIST).fields.text;
    expect(createHash("sha256").update(shelved).digest("hex")).toBe("c36a9e9e15c344bc52d9f5002ab39b03ddd302b7137a531815d58be20e7521c5");
  });
});
