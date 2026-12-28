import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { CANON, DAEMON, PERSONAL, rig } from "./door-rig.js";
import { wikiSkip, skipNote } from "./test-wiki.js";
import { isPersonalTitle } from "../src/filters/lar-kind.js";

const body = (file: string) => readFileSync(new URL(`../tiddlers-lararium/${file}.tid`, import.meta.url), "utf8").split("\n\n").slice(1).join("\n\n");
const prefix = "$:/state/folded/lares-names/";

describe.skipIf(wikiSkip)(`names draw from the private book${skipNote}`, () => {
  test("the book shadows keys as names change and leaves old words intact", async () => {
    const wiki = (await rig()).wiki as any;
    const globals = body("who");
    const draw = (word: string) => wiki.renderText("text/plain", "text/vnd.tiddlywiki", `${globals}\n<$text text={{{ [lar.who<word>] }}}/>`, { variables: { word } }).trim();
    const key = "123456789abc";
    expect(isPersonalTitle(prefix + key)).toBe(true);
    expect(draw("old writer")).toBe("old writer");
    expect(draw(key)).toBe("12345678");
    wiki.addTiddler({ title: prefix + key, text: "Friend" });
    expect(draw(key)).toBe("Friend");
    wiki.addTiddler({ title: prefix + key, text: "Neighbour" });
    expect(draw(key)).toBe("Neighbour");
    wiki.addTiddler({ title: "Page", modifier: key, text: "unchanged" });
    const subtitle = () => wiki.renderText("text/html", "text/vnd.tiddlywiki", `${globals}\n${body("subtitle-modifier")}`, { variables: { currentTiddler: "Page" } });
    expect(subtitle()).toContain("Neighbour");
    wiki.addTiddler({ title: prefix + key, text: "Pal" });
    expect(subtitle()).toContain("Pal");
    expect(wiki.getTiddler("Page").fields.text).toBe("unchanged");
    wiki.deleteTiddler(prefix + key);
    expect(subtitle()).toContain("Name this writer");
    wiki.addTiddler({ title: prefix + key, text: "Pal" });
    wiki.addTiddler({ title: "Draft", "draft.of": "Page", "draft.title": "Page", "lar-conflict-actor": "actor", modifier: key });
    const badge = wiki.renderText("text/plain", "text/vnd.tiddlywiki", `${globals}\n${body("parallel-drafts-badge")}`, { variables: { currentTiddler: "Page" } });
    expect(badge).toContain("Pal");
    const draftTitle = wiki.renderText("text/plain", "text/vnd.tiddlywiki", body("draft-attribution"), { variables: { "draft-title": "Page" } }).trim();
    expect(draftTitle).toBe("Draft of 'Page'");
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
    expect(tw.wiki.getTiddlerText(book)).toBe(key);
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

});
