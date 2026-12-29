/**
 * THE PEN WRITES THE BARE KEY (lar:///ha.ka.ba/course/names-at-the-shore): a person types a name where a reference goes, and
 * the check mark saves the key alone; each reader's chrome draws its own name. Prose stands as typed, a page of that very title
 * keeps its link, and the pen never writes a name beside a key.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { makeBesideStore } from "../src/beside-store.js";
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
    for (const [key, name] of [[TITA, "Tita"], [SAM, "Sam"], [OTHER_SAM, "Sam"]]) tw.wiki.addTiddler(new tw.Tiddler({ title: `$:/lares/names/${key}`, text: name }));
  });

  test("a name in a link, a transclusion or a widget's target saves as its key", () => {
    expect(save("Ask [[Tita]].")).toBe(`Ask [[${TITA}]].`);
    expect(save("{{Tita}} and {{Tita||Card}}")).toBe(`{{${TITA}}} and {{${TITA}||Card}}`);
    expect(save(`<$link to="Tita">her</$link> <$transclude $tiddler="Tita"/>`)).toBe(`<$link to="${TITA}">her</$link> <$transclude $tiddler="${TITA}"/>`);
  });

  test("a label a person typed stays theirs, and the pen writes no name beside a key", () => {
    expect(save("[[the cook|Tita]]")).toBe(`[[the cook|${TITA}]]`);
    expect(save("[[Tita|Tita]]")).toBe(`[[${TITA}]]`);
  });

  test("prose, code and a filter's operand stand as typed; so does a name the book lacks", () => {
    const words = "Tita said so. `[[Tita]]` {{{ [modifier[Tita]] }}} [[Nobody]]\n\n```\n[[Tita]]\n```";
    expect(save(words)).toBe(words);
  });

  test("a page of that very title keeps its link", () => {
    tw.wiki.addTiddler(new tw.Tiddler({ title: "Tita", text: "her page" }));
    expect(save("[[Tita]]")).toBe("[[Tita]]");
    tw.wiki.deleteTiddler("Tita");
  });

  test("a system page and a page of another type stand as typed", () => {
    expect(save("[[Tita]]", {}, tw.wiki, "$:/config/probe")).toBe("[[Tita]]");
    expect(save("[[Tita]]", { type: "text/plain" })).toBe("[[Tita]]");
  });

  test("a name two keys wear stays as typed, and the page says whom to choose between", () => {
    expect(save("Ask [[Sam]].")).toBe("Ask [[Sam]].");
    expect(alerts().join(" ")).toMatch(/Sam \(81b0\).*Sam \(c44f\)/);
  });

  test("a wiki beside saves by the face's book, and its own page of that title keeps its link", () => {
    const beside = makeBesideStore(tw), camp = beside.wiki as any;
    tw.lares.wikis = { list: () => [{ wiki: camp }] };
    expect(save("[[Tita]]", {}, camp)).toBe(`[[${TITA}]]`);
    camp.addTiddler(new tw.Tiddler({ title: "Tita", text: "their page" }));
    expect(save("[[Tita]]", {}, camp)).toBe("[[Tita]]");
    delete tw.lares.wikis;
    beside.close();
  });

  test("the toolbar's name list shows each name, parts two alike, and puts the bare key at the caret", () => {
    for (const wiki of [tw.wiki, makeBesideStore(tw).wiki as any]) {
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
