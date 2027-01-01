/**
 * THE PEN WRITES THE BARE KEY (lar:///ha.ka.ba/course/names-at-the-shore): a person types a name where a reference goes, and
 * the check mark saves the key alone; each reader's chrome draws its own name. Prose stands as typed, a page of that very title
 * keeps its link, and the pen never writes a name beside a key.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { ISLAND_BOOK_PLUGIN, islandBookShadows } from "../src/island-book-cap.js";
import { viewWiki } from "../src/wiki-view.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const TITA = "123456789abc", SAM = "81b0aaaaaaaa", OTHER_SAM = "c44faaaaaaaa";

describe.skipIf(wikiSkip)(`the pen writes the bare key${skipNote}`, () => {
  let e: TW5Engine, tw: any;
  /** Save `text` through the core's own check mark in `wiki`, and answer what rests. */
  const save = (text: string, fields: Record<string, string> = {}, wiki: any = tw.wiki, title = "Page"): string => {
    const draft = `Draft of '${title}'`;
    wiki.deleteTiddler(title);
    wiki.addTiddler(new tw.Tiddler({ title: draft, "draft.of": title, "draft.title": title, text, ...fields }));
    const root = wiki.makeWidget(wiki.parseText("text/vnd.tiddlywiki", `<$navigator story="$:/StoryList" history="$:/HistoryList">x</$navigator>`), { document: tw.fakeDocument });
    root.render(tw.fakeDocument.createElement("div"), null);
    const inside = (node: any): any => node.parseTreeNode?.type === "navigator" ? node : (node.children ?? []).map(inside).find(Boolean);
    inside(root).handleSaveTiddlerEvent({ type: "tm-save-tiddler", param: draft, tiddlerTitle: draft });
    return wiki.getTiddlerText(title);
  };
  const alerts = (): string[] => tw.wiki.filterTiddlers("[prefix[$:/temp/lares/alert/pen/]]").map((title: string) => tw.wiki.getTiddlerText(title));

  beforeAll(async () => {
    e = await bootTestWiki();
    tw = (e as unknown as { $tw: any }).$tw;
    for (const [key, name] of [[TITA, "Tita"], [SAM, "Sam"], [OTHER_SAM, "Sam"]]) tw.wiki.addTiddler(new tw.Tiddler({ title: `$:/lares/names/${key}`, caption: name }));
  });

  test("a name in a link, a transclusion or a widget's target saves as its key", () => {
    expect(save("Ask [[Tita]].")).toBe(`Ask [[${TITA}]].`);
    expect(save("{{Tita}} and {{Tita||Card}}")).toBe(`{{${TITA}}} and {{${TITA}||Card}}`);
    expect(save(`<$link to="Tita">her</$link> <$transclude $tiddler="Tita"/>`)).toBe(`<$link to="${TITA}">her</$link> <$transclude $tiddler="${TITA}"/>`);
  });

  test("a wiki's or realm's name in an address saves as the word that wiki runs by, and the link draws the name", () => {
    const RUNS = "camp-af8a364899", SWITCHER = "$:/temp/lares/switcher";
    tw.wiki.addTiddler(new tw.Tiddler({ title: SWITCHER, list: `daemon garden ${RUNS}`, realms: JSON.stringify([{ owner: "kitchen", slug: "camp", space: RUNS, starts: true }]) }));
    e.setShadowTiddlers(ISLAND_BOOK_PLUGIN, islandBookShadows(tw.wiki, ["garden"], null, [{ slug: RUNS, handle: "camp", maker: "1b1b1b1b-0000-4000-8000-000000000001" }]));
    expect(save("[[lar://camp/#Soup]] {{lar://camp/#Soup}} {{kitchen:lar:///ha.ka.ba/soup}}")).toBe(`[[lar://${RUNS}/#Soup]] {{lar://${RUNS}/#Soup}} {{lar://${RUNS}/ha.ka.ba/soup}}`);
    expect(save(`[[the soup|lar://camp/#Soup]] <$link to="lar://camp/#Soup"/> <$lar-wiki address="lar://camp/"/>`)).toBe(`[[the soup|lar://${RUNS}/#Soup]] <$link to="lar://${RUNS}/#Soup"/> <$lar-wiki address="lar://${RUNS}/"/>`);
    // A realm wearing its wiki's own name saves as the wiki too.
    expect(save("[[garden:lar:///#Bed]] {{garden:lar:///#Bed}}")).toBe("[[lar://garden/#Bed]] {{lar://garden/#Bed}}");
    // A capital names the same wiki, the same realm, and a bare word in a widget's address.
    expect(save(`[[lar://Camp/#Soup]] {{Kitchen:lar:///#Soup}} {{Garden:lar:///#Bed}} [[lar://Garden/#Bed]]`)).toBe(`[[lar://${RUNS}/#Soup]] {{lar://${RUNS}/#Soup}} {{lar://garden/#Bed}} [[lar://garden/#Bed]]`);
    const stands = "[[lar://garden/#Bed]] [[lar://nowhere/#Bed]] [[lar:///ha.ka.ba/bed]] [[attic:lar:///ha.ka.ba/bed]] `lar://camp/#Soup`";
    expect(save(stands)).toBe(stands);
    expect(alerts()).toEqual([]);
    const drawn = (text: string): string => tw.wiki.renderText("text/html", "text/vnd.tiddlywiki", text);
    expect(drawn(`[[lar://${RUNS}/#Soup]]`)).toContain(">lar://camp/#Soup</a>");
    expect(drawn(`[[lar://${RUNS}/#Soup]]`)).toContain(`title="lar://${RUNS}/#Soup"`);
    expect(drawn(`[[my soup|lar://${RUNS}/#Soup]]`)).toContain(">my soup</a>");
    tw.wiki.addTiddler(new tw.Tiddler({ title: "Draft of far", "draft.of": `lar://${RUNS}/#Soup` }));
    expect(tw.wiki.filterTiddlers("[[Draft of far]lar.name[]]")).toEqual(["draft of Soup in camp"]);
    tw.wiki.deleteTiddler("Draft of far");
    tw.wiki.deleteTiddler(SWITCHER);
    e.setShadowTiddlers(ISLAND_BOOK_PLUGIN, []);
  });

  test("a label a person typed stays theirs, and the pen writes no name beside a key", () => {
    expect(save("[[the cook|Tita]]")).toBe(`[[the cook|${TITA}]]`);
    expect(save("[[Tita|Tita]]")).toBe(`[[${TITA}]]`);
  });

  test("prose, code and a filter outside a filter attribute stand as typed; so does a name the book lacks", () => {
    const words = "Tita said so. `[[Tita]]` [modifier[Tita]] [[Nobody]]\n\n```\n[[Tita]]\n```";
    expect(save(words)).toBe(words);
  });

  test("a page named like a friend keeps its link; with no such page the name turns; neither says a word", () => {
    tw.wiki.addTiddler(new tw.Tiddler({ title: "Tita", text: "her page" }));
    expect(save("[[Tita]] {{Tita}}")).toBe("[[Tita]] {{Tita}}");
    expect(alerts()).toEqual([]);
    tw.wiki.deleteTiddler("Tita");
    expect(save("[[Tita]] {{Tita}}")).toBe(`[[${TITA}]] {{${TITA}}}`);
    expect(alerts()).toEqual([]);
  });

  test("a filter attribute asks a hand by its key: a widget's, a list's and a braced filter's", () => {
    expect(save(`<$list filter="[modifier[Tita]]"/> <$list filter="[all[tiddlers]field:modifier[Tita]!creator[Tita]]">x</$list>`))
      .toBe(`<$list filter="[modifier[${TITA}]]"/> <$list filter="[all[tiddlers]field:modifier[${TITA}]!creator[${TITA}]]">x</$list>`);
    expect(save("{{{ [creator[Tita]] }}}")).toBe(`{{{ [creator[${TITA}]] }}}`);
    expect(save("{{{ [modifier[Tita]] ||Card}}}\n\nafter")).toBe(`{{{ [modifier[${TITA}]] ||Card}}}\n\nafter`);
    expect(save(`<$text text={{{ [modifier[Tita]] }}}/>`)).toBe(`<$text text={{{ [modifier[${TITA}]] }}}/>`);
    expect(save(`<%if [creator[Tita]] %>hers<%endif%>`)).toBe(`<%if [creator[${TITA}]] %>hers<%endif%>`);
  });

  test("a page of the name leaves the filter's hand a hand, and tags and titles stay as typed", () => {
    tw.wiki.addTiddler(new tw.Tiddler({ title: "Tita", text: "her page" }));
    expect(save("{{{ [modifier[Tita]] [tag[Tita]] [[Tita]] [title[Tita]] +[modifier<x>] }}}")).toBe(`{{{ [modifier[${TITA}]] [tag[Tita]] [[Tita]] [title[Tita]] +[modifier<x>] }}}`);
    tw.wiki.deleteTiddler("Tita");
  });

  test("a shared name in a filter stays as typed and raises the alert a link raises", () => {
    expect(save("{{{ [modifier[Sam]] }}}")).toBe("{{{ [modifier[Sam]] }}}");
    expect(alerts().join(" ")).toMatch(/Sam \(81b0\).*Sam \(c44f\)/);
  });

  test("a system page and a page of another type stand as typed", () => {
    expect(save("[[Tita]]", {}, tw.wiki, "$:/config/probe")).toBe("[[Tita]]");
    expect(save("[[Tita]]", { type: "text/plain" })).toBe("[[Tita]]");
  });

  test("a name two keys wear stays as typed, and the page says whom to choose between", () => {
    expect(save("Ask [[Sam]].")).toBe("Ask [[Sam]].");
    expect(alerts().join(" ")).toMatch(/Sam \(81b0\).*Sam \(c44f\)/);
  });

  test("a name over several ids takes the one that signs a page in that wiki, link and filter alike; two that sign here leave the name", () => {
    const signs = (title: string, modifier: string): void => { tw.wiki.addTiddler(new tw.Tiddler({ title, text: "x", modifier })); };
    signs("By Sam", SAM);
    expect(save("Ask [[Sam]]. {{{ [modifier[Sam]] }}}")).toBe(`Ask [[${SAM}]]. {{{ [modifier[${SAM}]] }}}`);
    expect(alerts()).toEqual([]);
    signs("By the other", OTHER_SAM);
    expect(save("Ask [[Sam]].")).toBe("Ask [[Sam]].");
    expect(alerts()).toHaveLength(1);
    for (const title of ["By Sam", "By the other"]) tw.wiki.deleteTiddler(title);
  });

  test("a wiki beside saves by the face's book, and its own page of that title keeps its link", () => {
    const beside = viewWiki(tw, "camp"), camp = beside.wiki as any;
    tw.lares.wikis = { list: () => [{ wiki: camp }] };
    expect(save("[[Tita]]", {}, camp)).toBe(`[[${TITA}]]`);
    camp.addTiddler(new tw.Tiddler({ title: "Tita", text: "their page" }));
    expect(save("[[Tita]]", {}, camp)).toBe("[[Tita]]");
    delete tw.lares.wikis;
    beside.close();
  });

  test("the toolbar's name list shows each name, parts two alike, and puts the bare key at the caret", () => {
    for (const wiki of [tw.wiki, viewWiki(tw, "yard").wiki as any]) {
      const root = wiki.makeWidget(wiki.parseText("text/vnd.tiddlywiki", `${GLOBAL_IMPORT}<$transclude $tiddler="lar:///ha.ka.ba/lararium/templates/pen/name-list" $mode="block"/>`), { document: tw.fakeDocument });
      const sent: string[] = [];
      root.addEventListener("tm-edit-text-operation", (event: any) => { sent.push(`${event.param}:${event.paramObject.text}`); return false; });
      const box = tw.fakeDocument.createElement("div");
      root.render(box, null);
      const buttons = (node: any): any[] => [...(node.parseTreeNode?.type === "button" ? [node] : []), ...(node.children ?? []).flatMap(buttons)];
      const found = buttons(root);
      expect(found.map((button) => button.domNodes[0].textContent.trim())).toEqual(["Sam (81b0)", "Sam (c44f)", "Tita"]);
      found[2].invokeActionString(found[2].actions, found[2], {});
      expect(sent).toEqual([`replace-selection:[[${TITA}]]`]);
    }
  });
});
