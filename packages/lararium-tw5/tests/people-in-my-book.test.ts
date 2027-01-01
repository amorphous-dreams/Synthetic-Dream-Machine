/** THE PEOPLE IN MY OWN NAMES BOOK, as TiddlyWiki's own tags tell them: who counts where, what a block covers, and what one box writes. */
import { beforeEach, describe, expect, test } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { TW5Engine } from "../src/tw5-vm.js";
import { houseSkins, skipNote, vendoredCore, wikiSkip } from "./test-wiki.js";

const SHELF = "$:/lares/names/", BEN = `${SHELF}handle-${"b".repeat(64)}`, CY = `${SHELF}handle-${"c".repeat(64)}`, FOLLOWING = `${SHELF}following`, BLOCKED = `${SHELF}blocked`;
const DIR = new URL("../tiddlers-lararium/people/", import.meta.url).pathname;
type Widget = { children?: Widget[]; parseTreeNode?: { type: string }; checkboxTag?: string; inputDomNode?: { checked: boolean }; handleChangeEvent?(event: unknown): void };
type Wiki = { addTiddler(t: object): void; getTiddler(t: string): { fields: Record<string, unknown> } | undefined; deserializeTiddlers(type: string, text: string, src: object): object[];
  makeTranscludeWidget(title: string, options: object): Widget & { render(at: unknown, next: null): void } };

describe.skipIf(wikiSkip)(`the people in my own names book${skipNote}`, () => {
  let wiki: Wiki, doc: { createElement(tag: string): { innerHTML: string } };
  beforeEach(async () => {
    const engine = new TW5Engine();
    const own = readdirSync(DIR).map((file) => readFileSync(DIR + file, "utf8"));
    await engine.boot(vendoredCore(), houseSkins(), {});
    wiki = engine.$tw.wiki as unknown as Wiki; doc = (engine.$tw as unknown as { fakeDocument: typeof doc }).fakeDocument;
    for (const text of own) for (const tiddler of wiki.deserializeTiddlers("application/x-tiddler", text, {})) wiki.addTiddler(tiddler);
  });
  const page = (title: string, tags: string[], text = ""): void => wiki.addTiddler({ title, tags, text });
  /** What a filter answers on a page, where the house's own functions stand. */
  const asked = (filter: string): string[] => {
    page("asks", [], `<$text text={{{ ${filter} +[join[|]] }}}/>`);
    const at = doc.createElement("div"); wiki.makeTranscludeWidget("asks", { document: doc, importPageMacros: true }).render(at, null);
    const said = at.innerHTML.replace(/<[^>]+>/g, "").trim();
    return said === "" ? [] : said.split("|").sort();
  };
  const inside = (word: string): string[] => asked(`[function[people.in],[${word}]]`);
  let made = 0;
  const circle = (word: string): string => { const title = `${SHELF}people-${"a".repeat(25)}${"bcdefg"[made++ % 6]}`; page(title, ["$:/tags/lares/Circle"], word); return title; };
  /** The person's page as drawn: its words, and a press on one box. */
  const drawn = (title: string) => {
    const at = doc.createElement("div"), widget = wiki.makeTranscludeWidget("lar:///ha.ka.ba/lararium/tw5/ui/person", { document: doc, variables: { currentTiddler: title }, importPageMacros: true });
    widget.render(at, null);
    const find = (one: Widget, tag: string): Widget | undefined => one.checkboxTag === tag ? one : (one.children ?? []).map((child) => find(child, tag)).find(Boolean);
    return { html: at.innerHTML, press: (tag: string, checked: boolean) => { const box = find(widget, tag)!; box.inputDomNode!.checked = checked; box.handleChangeEvent!({}); } };
  };

  test("a page alone says I know them; the following tag makes the follow, and the word reads in any case", () => {
    page(BEN, [], "Benny"); page(CY, [FOLLOWING]); page("Soup", [FOLLOWING]);
    expect([inside("following"), inside("Following "), inside("nobody"), inside("")]).toEqual([[CY], [CY], [], []]);
  });

  test("a block covers every other circle, and the page names what its lifting brings back", () => {
    const family = circle("family");
    page(BEN, [FOLLOWING, family, BLOCKED]);
    expect([inside("following"), inside("family"), inside("blocked")]).toEqual([[], [], [BEN]]);
    expect(asked(`[[${BEN}]function[people.beneath]]`)).toEqual([FOLLOWING, family].sort());
    expect(drawn(BEN).html).toContain("brings them back into the circles ticked here");
    drawn(BEN).press(family, false); drawn(BEN).press(BLOCKED, false);
    expect([inside("following"), inside("family"), inside("blocked")]).toEqual([[BEN], [], []]);
    expect(drawn(BEN).html).not.toContain("Blocked.");
  });

  test("a renamed circle keeps its people, and the next circle under its old word starts empty", () => {
    const family = circle("family");
    page(BEN, [family]);
    page(family, ["$:/tags/lares/Circle"], "the cousins");
    circle("family");
    expect([inside("family"), inside("the cousins")]).toEqual([[], [BEN]]);
  });

  test("two devices that each made family apart hold two circles, and a read by word takes the people of both", () => {
    page(BEN, [circle("family")]); page(CY, [circle("Family")]);
    expect(inside("family")).toEqual([BEN, CY]);
  });

  test("one box writes one tag and leaves the rest of the page, and no other page draws the boxes", () => {
    page(BEN, ["old friend"], "Benny");
    drawn(BEN).press(FOLLOWING, true);
    expect([wiki.getTiddler(BEN)!.fields["tags"], wiki.getTiddler(BEN)!.fields["text"]]).toEqual([["old friend", FOLLOWING], "Benny"]);
    page("Soup", []);
    expect(drawn("Soup").html).not.toContain("lar-person");
  });
});
