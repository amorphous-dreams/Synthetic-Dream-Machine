import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { CANON, DAEMON, PERSONAL, rig } from "./door-rig.js";
import { bootTestWiki, GLOBAL_IMPORT, wikiSkip, skipNote } from "./test-wiki.js";
import { isPersonalTitle } from "../src/filters/lar-kind.js";

const body = (file: string) => readFileSync(new URL(`../tiddlers-lararium/${file}.tid`, import.meta.url), "utf8").split("\n\n").slice(1).join("\n\n");
const prefix = "$:/lares/names/";

describe.skipIf(wikiSkip)(`names draw from the private book${skipNote}`, () => {
  test("the book shadows keys as names change and leaves old words intact", async () => {
    const wiki = (await rig()).wiki as any;
    const globals = body("who");
    const draw = (word: string) => wiki.renderText("text/plain", "text/vnd.tiddlywiki", `${globals}\n<$text text={{{ [lar.who<word>] }}}/>`, { variables: { word } }).trim();
    const key = "123456789abc";
    expect(isPersonalTitle(prefix + key)).toBe(true);
    expect(draw("old writer")).toBe("old writer");
    expect(draw(key)).toBe("12345678");
    wiki.addTiddler({ title: prefix + key, caption: "Friend" });
    expect(draw(key)).toBe("Friend");
    wiki.addTiddler({ title: prefix + key, caption: "Neighbour" });
    expect(draw(key)).toBe("Neighbour");
    wiki.addTiddler({ title: "Page", modifier: key, text: "unchanged" });
    const subtitle = () => wiki.renderText("text/html", "text/vnd.tiddlywiki", `${globals}\n${body("subtitle-modifier")}`, { variables: { currentTiddler: "Page" } });
    expect(subtitle()).toContain("Neighbour");
    wiki.addTiddler({ title: prefix + key, caption: "Pal" });
    expect(subtitle()).toContain("Pal");
    expect(wiki.getTiddler("Page").fields.text).toBe("unchanged");
    wiki.deleteTiddler(prefix + key);
    expect(subtitle()).toContain("Name this writer");
    wiki.addTiddler({ title: prefix + key, caption: "" });
    expect(subtitle()).toContain("Name this writer");
    wiki.addTiddler({ title: prefix + key, caption: "Pal" });
    expect(subtitle()).not.toContain("Name this writer");
    wiki.addTiddler({ title: "Draft", "draft.of": "Page", "draft.title": "Page", "lar-conflict-actor": "actor", modifier: key });
    const badge = wiki.renderText("text/plain", "text/vnd.tiddlywiki", `${globals}\n${body("parallel-drafts-badge")}`, { variables: { currentTiddler: "Page" } });
    expect(badge).toContain("Pal");
    wiki.addTiddler({ title: "$:/status/UserName", text: key });
    const draftTitle = wiki.renderText("text/plain", "text/vnd.tiddlywiki", body("draft-attribution"), { variables: { "draft-title": "Page" } }).trim();
    expect(draftTitle).toBe(`Draft of 'Page' by ${key}`);
  });
  test("a typed name finds its key: a shared name answers both, an unknown one nothing", async () => {
    const wiki = (await rig()).wiki as any;
    wiki.addTiddler({ title: "lar:///ha.ka.ba/lararium/functions/who", tags: "$:/tags/Global", text: body("who") });
    for (const [key, name] of [["bf7c7adfb525", "Tita"], ["81b0e2c8ae58", "Sam"], ["140ae733af31", "Sam"]]) wiki.addTiddler({ title: prefix + key, caption: name });
    const keys = (name: string) => wiki.renderText("text/plain", "text/vnd.tiddlywiki", `${body("who")}\n<$text text={{{ [lar.who.keys<name>join[ ]] }}}/>`, { variables: { name } }).trim().split(" ").sort();
    expect([keys("Tita"), keys("Sam"), keys("bf7c7adfb525"), keys("nobody")]).toEqual([["bf7c7adfb525"], ["140ae733af31", "81b0e2c8ae58"], ["bf7c7adfb525"], [""]]);
  });
  test("the naming button creates a book entry and opens its editor", async () => {
    const house = await rig({ as: "names-button", personal: true, shore: true });
    const tw = house.engine.$tw as any;
    tw.wiki.addTiddler(new tw.Tiddler({ title: "lar:///ha.ka.ba/lararium/config/current-wiki-temp", text: DAEMON }));
    const key = "123456789abc", book = prefix + key;
    tw.wiki.addTiddler(new tw.Tiddler({ title: "Page", modifier: key, text: "words" }));
    const source = `${body("who")}\n<$navigator story="$:/StoryList" history="$:/HistoryList"><$tiddler tiddler="Page">${body("subtitle-modifier")}</$tiddler></$navigator>`;
    const root = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", source), { document: tw.fakeDocument });
    root.render(tw.fakeDocument.createElement("div"), null);
    const find = (node: any): any => node.parseTreeNode?.type === "button" ? node : (node.children ?? []).map(find).find(Boolean);
    const button = find(root);
    expect(button).toBeTruthy();
    button.domNodes[0].getBoundingClientRect = () => ({ left: 0, top: 0, width: 1, height: 1 });
    button.invokeActions(button, {});
    expect(tw.wiki.getTiddlerText(book)).toBe("");
    const drafts = tw.wiki.filterTiddlers(`[all[tiddlers]field:draft.of[${book}]]`);
    expect(drafts).toHaveLength(1);
    tw.wiki.addTiddler(new tw.Tiddler(tw.wiki.getTiddler(drafts[0]), { text: "Friend" }));
    button.dispatchEvent({ type: "tm-save-tiddler", param: drafts[0], tiddlerTitle: drafts[0] });
    expect(tw.wiki.getTiddlerText(book)).toBe("Friend");
    await new Promise((resolve) => setTimeout(resolve, 0));
    await house.landed();
    expect(await house.layer(PERSONAL, book)).toBe("Friend");
    expect(await house.layer(DAEMON, book)).toBeNull();
    expect(await house.layer(CANON, book)).toBeNull();
  });

  test("the frame draws its subtitle from the book without changing the page", async () => {
    const engine = await bootTestWiki();
    const wiki = engine.wiki as any;
    const key = "123456789abc", title = "lar:///ha.ka.ba/garden/notes";
    wiki.addTiddler({ title: "lar:///ha.ka.ba/lararium/functions/who", tags: "$:/tags/Global", text: body("who") });
    wiki.addTiddler({ title: "$:/core/ui/ViewTemplate/subtitle/modifier", tags: "$:/tags/ViewTemplate/Subtitle", text: body("subtitle-modifier") });
    wiki.addTiddler({ title: prefix + key, caption: "Friend" });
    wiki.addTiddler({ title, text: "untouched", modifier: key, modified: "20261103120000000" });
    const source = `${GLOBAL_IMPORT}<$tiddler tiddler="${title}"><$transclude $tiddler="lar:///ha.ka.ba/lararium/templates/frame/nav-line"/></$tiddler>`;
    const draw = () => wiki.renderText("text/html", "text/vnd.tiddlywiki", source);
    expect(draw()).toContain("Friend");
    wiki.addTiddler({ title: prefix + key, caption: "Neighbour" });
    expect(draw()).toContain("Neighbour");
    expect(wiki.getTiddler(title).fields.text).toBe("untouched");
    expect(wiki.getTiddler(title).fields.modifier).toBe(key);
  });

});
