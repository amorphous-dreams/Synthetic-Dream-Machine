/**
 * A LIST DRAWS BEATS. One segment, `grain/list-beat`, draws a page inside a list as a small card: its name, and under it what
 * the page says of itself (`description`, else `role`). A house tiddler stands over the core's list item template, so search
 * results, references, tagging and a pill's marked pages all draw it; the Recent tab draws it under each day, and says whose
 * date sorts the list.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const SAID = "lar:///ha.ka.ba/garden/notes/compost", BARE = "lar:///ha.ka.ba/garden/notes/second";

describe.skipIf(wikiSkip)(`a list draws beats${skipNote}`, () => {
  let e: TW5Engine;
  const draw = (inner: string): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n${inner}` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  const plain = (html: string): string => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const item = (title: string): string => draw(`<$tiddler tiddler="${title}"><$transclude $tiddler="$:/core/ui/ListItemTemplate"/></$tiddler>`);

  beforeAll(async () => {
    e = await bootTestWiki();
    e.setTiddler({ title: SAID, description: "How the heap turns through a season", text: "Turn the heap each fortnight.", modified: "20261227170806957" });
    e.setTiddler({ title: BARE, text: "The second note.", modified: "20261226170806957" });
    e.setTiddler({ title: "lar:///ha.ka.ba/garden/notes/roled", role: "a page that states its role", text: "x", modified: "20261226110806957" });
  });

  test("a list item says the page's name and, under it, what the page says of itself", () => {
    const said = item(SAID);
    expect(said).toMatch(/<div class="tc-menu-list-item">/);
    expect(said).toMatch(/<a[^>]*>compost<\/a>/);
    expect(said).toMatch(/<span class="lar-list-said">How the heap turns through a season<\/span>/);
    expect(item("lar:///ha.ka.ba/garden/notes/roled")).toMatch(/<span class="lar-list-said">a page that states its role<\/span>/);
    const bare = item(BARE);
    expect(bare).toMatch(/<a[^>]*>second<\/a>/);
    expect(bare).not.toContain("lar-list-said");
    expect(plain(bare)).toBe("second");
  });

  test("search results draw as beats", () => {
    const html = draw(`<$let userInput="heap" configTiddler="$:/core/ui/DefaultSearchResultList" searchListState="$:/temp/test/search-state"><$transclude $tiddler="$:/core/ui/DefaultSearchResultList" $mode="block"/></$let>`);
    expect(html).toMatch(/<a[^>]*>compost<\/a>/);
    expect(html).toMatch(/<span class="lar-list-said">How the heap turns through a season<\/span>/);
  });

  test("the Recent tab draws each page as a beat under its day, and says whose date sorts the list", () => {
    const html = draw(`<$transclude $tiddler="$:/core/ui/SideBar/Recent" $mode="block"/>`);
    expect(html).toMatch(/<div class="lar-witness-says">[^<]*each page's own date[^<]*<\/div>/);
    expect(html).toContain("tc-timeline");
    expect(html).toMatch(/<a[^>]*>compost<\/a><span class="lar-list-said">How the heap turns through a season<\/span>/);
    expect(html.indexOf(">compost<")).toBeLessThan(html.indexOf(">second<"));
    expect(html.match(/tc-menu-list-item/g)!.length).toBe(2);
  });
});
