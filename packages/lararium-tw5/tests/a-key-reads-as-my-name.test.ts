/**
 * A KEY READS AS MY NAME FOR IT (lar:///ha.ka.ba/memory/rulings/zookos-triangle-wherever-tw5-wants-a-username): ids rest in
 * titles, fields and text; the chrome draws each as the READER's own name, from their book (`$:/lares/names/<key>`). One
 * function says it (`lar.shown`), the link widget draws it, and words a person printed themselves stand as written.
 */
import { createHash } from "node:crypto";
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const ME = "aaaaaaaaaaaa", THEM = "123456789abc", UNKNOWN = "fedcba987654";
const BOOK = `$:/lares/names/${THEM}`;
const theirs = `Draft of 'Soup' by ${THEM}`, mine = `Draft of 'Soup' by ${ME}`, unnamed = `Draft of 'Salt' by ${UNKNOWN}`;

describe.skipIf(wikiSkip)(`a key reads as my name for it${skipNote}`, () => {
  let e: TW5Engine;
  const draws = (text: string): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n${text}` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  const plain = (html: string): string => html.replace(/<[^>]*>/g, "").replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  const shown = (value: string): string => { e.setTiddler({ title: "$:/temp/test/value", text: value }); return plain(draws("<$text text={{{ [{$:/temp/test/value}] :map[function[lar.shown],<currentTiddler>] }}}/>")); };

  beforeAll(async () => {
    e = await bootTestWiki();
    e.setTiddler({ title: "$:/status/UserName", text: ME });
    e.setTiddler({ title: BOOK, caption: "Tita" });
    e.setTiddler({ title: "Soup", text: "broth" });
    e.setTiddler({ title: theirs, "draft.of": "Soup", "draft.title": "Soup", modifier: THEM, text: "their broth" });
    e.setTiddler({ title: mine, "draft.of": "Soup", "draft.title": "Soup", modifier: ME, text: "my broth" });
  });

  test("lar.shown: a key through the book, a draft title with the name in the key's place, anything else unchanged", () => {
    expect(shown(THEM)).toBe("Tita");
    expect(shown(UNKNOWN)).toBe(UNKNOWN.slice(0, 8));
    expect(shown(theirs)).toBe("Draft of 'Soup' by Tita");
    expect(shown(`${theirs} #0a1b2c3d`)).toBe("Draft of 'Soup' by Tita #0a1b2c3d");
    expect(shown("Room 4")).toBe("Room 4");
    expect(shown(`about ${THEM}`)).toBe(`about ${THEM}`);
  });

  test("a bare link whose target holds a key draws the name: the widget, double brackets and a list", () => {
    expect(plain(draws(`<$link to="${THEM}"/>`))).toBe("Tita");
    expect(plain(draws(`[[${THEM}]]`))).toBe("Tita");
    expect(plain(draws(`[[${unnamed}]]`))).toBe(`Draft of 'Salt' by ${UNKNOWN.slice(0, 8)}`);
    expect(plain(draws(`<$list filter="[[${THEM}]]"/>`))).toBe("Tita");
  });

  test("another face's draft says whose, and my own says only its page", () => {
    expect(plain(draws(`<$link to="${theirs}"/>`))).toBe("draft of Soup by Tita");
    expect(plain(draws(`<$link to="${mine}"/>`))).toBe("draft of Soup");
  });

  test("words an author wrote stand as written", () => {
    expect(plain(draws(`[[the cook|${THEM}]]`))).toBe("the cook");
    expect(plain(draws(`<$link to="${THEM}">${THEM}!</$link>`))).toBe(`${THEM}!`);
  });

  test("the link reaches transcluded text and a body the view template draws", () => {
    e.setTiddler({ title: "Note", text: `Ask [[${THEM}]].` });
    expect(plain(draws("{{Note}}"))).toBe("Ask Tita.");
    expect(plain(draws(`<$tiddler tiddler="Note"><$transclude $tiddler="$:/core/ui/ViewTemplate/body" $mode="block"/></$tiddler>`))).toContain("Ask Tita.");
  });

  test("a name changed in the book redraws a standing link", () => {
    const tw = (e as unknown as { $tw: any }).$tw;
    const root = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", `${GLOBAL_IMPORT}<$link to="${THEM}"/>`), { document: tw.fakeDocument });
    const box = tw.fakeDocument.createElement("div");
    root.render(box, null);
    expect(box.textContent).toBe("Tita");
    e.setTiddler({ title: BOOK, caption: "Cook" });
    root.refresh({ [BOOK]: { modified: true } });
    expect(box.textContent).toBe("Cook");
    e.setTiddler({ title: BOOK, caption: "Tita" });
  });

  test("a tag's pill says the name", () => {
    expect(plain(draws(`<<tag "${THEM}">>`))).toContain("Tita");
  });

  test("another face's draft stays out of my waiting drafts list", () => {
    const list = plain(draws(`<$transclude $tiddler="$:/core/ui/PageTemplate/drafts" $mode="block"/>`));
    expect([list.match(/draft of Soup/g)?.length, list.includes("Tita")]).toEqual([1, false]);
  });

  test("the page's own mark says whose each other draft is: my name for the key, the short key where my book has none", () => {
    const mark = (): string => draws(`<$tiddler tiddler="Soup"><$transclude $tiddler="lar:///ha.ka.ba/lararium/templates/draft/others" $mode="block"/></$tiddler>`);
    expect(mark()).toContain(`aria-label="Tita drafts this page"`);
    const stranger = `Draft of 'Soup' by ${UNKNOWN}`;
    e.setTiddler({ title: stranger, "draft.of": "Soup", "draft.title": "Soup", text: "a stranger's broth" });
    expect(mark()).toContain(`aria-label="${UNKNOWN.slice(0, 8)}, Tita draft this page"`);
    e.wiki.deleteTiddler(stranger);
  });

  test("the info panel's creator and modifier draw the name, and every other field as the core draws it", () => {
    e.setTiddler({ title: "Page", creator: THEM, modifier: THEM, by: THEM, text: "words" });
    const html = draws(`<$tiddler tiddler="Page"><$transclude $tiddler="$:/core/ui/TiddlerFields" $mode="block"/></$tiddler>`);
    const value = (field: string): string => plain(html.match(new RegExp(`>\\s*${field}\\s*</td>\\s*<td class="tc-view-field-value">([\\s\\S]*?)</td>`))?.[1] ?? "");
    expect([value("creator"), value("modifier"), value("by")]).toEqual(["Tita", "Tita", THEM]);
  });

  test("the sidebar's Drafts tab lists my own drafts and those that name nobody", () => {
    e.setTiddler({ title: "Draft of 'Room 4'", "draft.of": "Room 4", text: "x" });
    const filter = String(e.wiki.getTiddler("$:/core/Filters/Drafts")!.fields["filter"]);
    expect(e.wiki.filterTiddlers(filter).sort()).toEqual(["Draft of 'Room 4'", mine]);
  });

  test("the shelved core bodies under the two new overrides stand as read", () => {
    const shelved = (title: string) => (e.wiki as unknown as { getSubTiddler(plugin: string, title: string): { fields: Record<string, string> } }).getSubTiddler("$:/core", title).fields;
    expect(createHash("sha256").update(shelved("$:/core/ui/TiddlerFieldTemplate")["text"]!).digest("hex")).toBe("7b4ffead6950370895e14731d2229dedb8c7ea619f8c19f156966c406e74f66f");
    expect(shelved("$:/core/Filters/Drafts")["filter"]).toBe("[has[draft.of]sort[title]]");
  });

  test("a raw key a person prints themselves stays a key", () => {
    e.setTiddler({ title: THEM, text: "x" });
    expect(plain(draws(`<$tiddler tiddler="${THEM}"><$view field="title"/></$tiddler>`))).toBe(THEM);
    expect(plain(draws(`<$text text="${THEM}"/> and ${THEM}`))).toBe(`${THEM} and ${THEM}`);
  });
});
