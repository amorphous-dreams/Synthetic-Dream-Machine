/** THE PEOPLE IN MY OWN NAMES BOOK, as TiddlyWiki's own tags tell them: who counts where, what a block covers, and what one box writes. */
import { beforeEach, describe, expect, test } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { TW5Engine } from "../src/tw5-vm.js";
import { openBook, makeThing } from "@lararium/mesh/wiki-by-word";
import { settleTwins } from "@lararium/mesh/gather-twins";
import { renameThing, type PageToSave, type PlaceBook } from "@lararium/mesh/place-book";
import { houseSkins, skipNote, vendoredCore, wikiSkip } from "./test-wiki.js";

const SHELF = "$:/lares/names/", BEN = `${SHELF}handle-${"b".repeat(64)}`, CY = `${SHELF}handle-${"c".repeat(64)}`, FOLLOWING = `${SHELF}following`, BLOCKED = `${SHELF}blocked`;
const DIR = new URL("../tiddlers-lararium/people/", import.meta.url).pathname;
type Widget = { children?: Widget[]; parseTreeNode?: { type: string }; variables?: unknown; getVariable?(name: string): string;  inputDomNode?: { checked: boolean }; handleChangeEvent?(event: unknown): void };
type Wiki = { allTitles(): string[]; addTiddler(t: object): void; getTiddler(t: string): { fields: Record<string, unknown> } | undefined; deserializeTiddlers(type: string, text: string, src: object): object[];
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
  const page = (title: string, tags: string[], caption = "", text = ""): void => wiki.addTiddler({ title, tags, caption, text });
  /** What a filter answers on a page, where the house's own functions stand. */
  const asked = (filter: string): string[] => {
    page("asks", [], "", `<$text text={{{ ${filter} +[join[|]] }}}/>`);
    const at = doc.createElement("div"); wiki.makeTranscludeWidget("asks", { document: doc, importPageMacros: true }).render(at, null);
    const said = at.innerHTML.replace(/<[^>]+>/g, "").trim();
    return said === "" ? [] : said.split("|").sort();
  };
  const inside = (word: string): string[] => asked(`[function[people.in],[${word}]]`);
  const book: PlaceBook = { titles: () => wiki.allTitles(), page: (title) => wiki.getTiddler(title)?.fields };
  const saved = (one: PageToSave | null): string => { wiki.addTiddler(one!); return one!.title; };
  /** A circle by the book's own making, as any wiki gets made; `apart` makes it as a device that never heard of the others. */
  const circle = (word: string, apart = false): string => {
    const own = openBook(book, "me"); if (own) saved(own);
    const alone: PlaceBook = { titles: () => [...book.titles()].filter((title) => book.page(title)?.["names"] === "face"), page: book.page };
    const got = makeThing(apart ? alone : book, "circle", word);
    return "page" in got ? saved(got.page) : "";
  };
  const gather = (): void => { for (const { pages } of settleTwins(book, () => true)) pages.forEach(saved); };
  /** The person's page as drawn: its words, and a press on one box. */
  const drawn = (title: string) => {
    const at = doc.createElement("div"), widget = wiki.makeTranscludeWidget("lar:///ha.ka.ba/lararium/tw5/ui/person", { document: doc, variables: { currentTiddler: title }, importPageMacros: true });
    widget.render(at, null);
    const find = (one: Widget, tag: string): Widget | undefined => one.inputDomNode && one.getVariable!("circle") === tag ? one : (one.children ?? []).map((child) => find(child, tag)).find(Boolean);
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
    expect(asked(`[function[people.beneath],[${BEN}]]`)).toEqual([FOLLOWING, family].sort());
    expect(drawn(BEN).html).toContain("brings them back into the circles ticked here");
    drawn(BEN).press(family, false); drawn(BEN).press(BLOCKED, false);
    expect([inside("following"), inside("family"), inside("blocked")]).toEqual([[BEN], [], []]);
    expect(drawn(BEN).html).not.toContain("Blocked.");
  });

  test("a renamed circle keeps its people, and the next circle under its old word starts empty", () => {
    const family = circle("family");
    page(BEN, [family]);
    saved(renameThing(book, family.slice(SHELF.length), "the cousins"));
    circle("family");
    expect([inside("family"), inside("the cousins")]).toEqual([[], [BEN]]);
  });

  test("two devices each make family apart: a read by word takes both, and once they meet one circle goes on with everybody in it", () => {
    const phone = circle("family"), laptop = circle("Family", true);
    page(BEN, [phone]); page(CY, [laptop]);
    expect([phone === laptop, inside("family")]).toEqual([false, [BEN, CY]]);
    gather(); gather();
    expect(inside("family")).toEqual([BEN, CY]);
    const one = asked("[function[people.living]prefix[$:/lares/names/id-]]");
    expect(one).toHaveLength(1);
    saved(renameThing(book, phone.slice(SHELF.length), "the cousins"));
    expect([inside("family"), inside("the cousins")]).toEqual([[], [BEN, CY]]);
    drawn(BEN).press(one[0]!, false);
    expect(inside("the cousins")).toEqual([CY]);
  });

  test("the panel lists each circle with its people under my word or their public one, takes somebody out, and follows by a whole id alone", () => {
    const family = circle("family"), DEE = `${SHELF}handle-${"d".repeat(64)}`, at = () => {
      const box = doc.createElement("div"), widget = wiki.makeTranscludeWidget("$:/lares/ui/circle-surface", { document: doc, importPageMacros: true }); widget.render(box, null);
      const buttons = (one: Widget, cls: string): Widget[] => [...(one.parseTreeNode?.type === "button" && (one as unknown as { getAttribute(n: string): string }).getAttribute("class") === cls ? [one] : []), ...(one.children ?? []).flatMap((child) => buttons(child, cls))];
      return { html: box.innerHTML, buttons: (cls: string) => buttons(widget, cls) as unknown as { invokeActions(by: unknown, event: object): void; getAttribute(n: string): string }[] };
    };
    page(BEN, [FOLLOWING, family], "Benny"); page(CY, [family, BLOCKED]);
    wiki.addTiddler({ title: `$:/status/lares/names/${BEN.slice(SHELF.length)}`, nym: BEN.slice(SHELF.length), stands: "stands", word: "Kiln" });
    expect(at().html.match(/Benny/g)).toHaveLength(2); expect(at().html).toContain("goes by Kiln");
    expect(at().buttons("lares-circle-unfollow"), "Ben twice, Cy under the block alone").toHaveLength(3);
    expect([...at().html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((title) => title[1]), "the people I follow lead, and a block closes the page").toEqual(["following", expect.any(String), expect.any(String), "blocked"]);
    const second = at().buttons("lares-circle-unfollow")[1]!; second.invokeActions(second, {});
    expect([inside("following"), inside("family"), inside("blocked")]).toEqual([[BEN], [], [CY]]);
    const follow = (typed: string): string => { wiki.addTiddler({ title: "$:/temp/lares/circles/typed", text: typed }); const button = at().buttons("lares-circle-follow")[0]!, shut = button.getAttribute("disabled"); if (shut === "no") button.invokeActions(button, {}); return shut; };
    expect([follow("handle-abc"), follow(` ${DEE.slice(SHELF.length)} `), inside("following")]).toEqual(["yes", "no", [BEN, DEE]]);
  });

  test("an id typed wrong keeps the button shut and the panel says what it lacks; a whole one in capitals, or one followed already, reads for what it holds", () => {
    const why = (typed: string): [string, string] => {
      wiki.addTiddler({ title: "$:/temp/lares/circles/typed", text: typed });
      const box = doc.createElement("div"); wiki.makeTranscludeWidget("$:/lares/ui/circle-surface", { document: doc, importPageMacros: true }).render(box, null);
      return [/<button class="lares-circle-follow"[^>]*disabled/.test(box.innerHTML) ? "shut" : "open", (/<p class="lares-circle-why">(.*?)<\/p>/.exec(box.innerHTML)?.[1] ?? "").replace(/<[^>]+>/g, "")];
    };
    expect(why("")).toEqual(["shut", ""]);
    expect(why("Kiln")).toEqual(["shut", "No lasting id reads that way. One starts with handle- and goes on for 64 more letters and digits."]);
    expect(why("handle-abc")).toEqual(["shut", "This id runs short: 3 of the 64 letters and digits after handle- stand here."]);
    expect(why(`handle-${"a".repeat(65)}`)).toEqual(["shut", "This id runs long: 65 letters and digits stand after handle-, and a lasting id holds 64."]);
    expect(why(`handle-${"z".repeat(64)}`)).toEqual(["shut", "A lasting id holds only 0 to 9 and a to f after handle-."]);
    expect(why(` HANDLE-${"D".repeat(64)} `)).toEqual(["open", ""]);
    page(BEN, [FOLLOWING], "Benny");
    expect(why(BEN.slice(SHELF.length))).toEqual(["shut", "You follow Benny already."]);
  });

  test("one box writes one tag and leaves the rest of the page, and no other page draws the boxes", () => {
    page(BEN, ["old friend"], "Benny");
    drawn(BEN).press(FOLLOWING, true);
    expect([[...wiki.getTiddler(BEN)!.fields["tags"] as string[]].sort(), wiki.getTiddler(BEN)!.fields["caption"]]).toEqual([[FOLLOWING, "old friend"].sort(), "Benny"]);
    page("Soup", []);
    expect(drawn("Soup").html).not.toContain("lar-person");
  });

  test("a person reads by my word, else by the name they go by today, else by their id, and the page says each state plainly", () => {
    const ben = BEN.slice(SHELF.length), hear = (fields: object): void => wiki.addTiddler({ title: `$:/status/lares/names/${ben}`, nym: ben, ...fields });
    const reads = () => [asked(`[function[people.reads],[${BEN}]]`)[0], drawn(BEN).html.replace(/<[^>]+>/g, "").match(/^.*?(today|yet|name [A-Z]\w+)\./)?.[0]];
    page(BEN, [FOLLOWING]);
    expect(reads()).toEqual([ben, "No public name of theirs has reached this house yet."]);
    hear({ stands: "stands", word: "Kiln" });
    expect(reads()).toEqual(["Kiln", "Goes by Kiln in public today."]);
    page(BEN, [FOLLOWING], "Ben from the market"); hear({ stands: "stands", word: "Ember" });
    expect(reads()).toEqual(["Ben from the market", "Goes by Ember in public today."]);
    page(BEN, [FOLLOWING]); hear({ stands: "unproven", "last-word": "Mallory" });
    expect(reads()).toEqual([ben, "A public name of theirs reached this house, and nothing here proves it yet."]);
    hear({ stands: "burned", "last-word": "Ember" });
    expect(reads()).toEqual([ben, "They ended the public name Ember."]);
  });
});
