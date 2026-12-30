/** A PAGE IN ITS OWN WIKI HIDES BY ONE PRESS: the toolbar asks the delete door for the page itself with `way=kapae`, after a question. */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const BUTTON = "lar:///ha.ka.ba/lararium/tw5/ui/glass/kapae-button";

describe.skipIf(!!wikiSkip)(`hide it from my view${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki(); });

  test("the press reads in words, asks first, and sends the page to the delete door with way=kapae and its sections", () => {
    const tw = e.$tw as any, calls: unknown[] = [];
    (tw.lares ??= {}).call = (word: string, params: unknown) => { calls.push([word, params]); return Promise.resolve({ band: "answered" }); };
    const root = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", `${GLOBAL_IMPORT}<$tiddler tiddler="Room 4"><$transclude $tiddler="${BUTTON}" $mode="block"/></$tiddler>`), { document: tw.fakeDocument });
    const host = tw.fakeDocument.createElement("div");
    root.render(host, null);
    const all = (widget: any): any[] => [widget, ...(widget.children ?? []).flatMap(all)];
    const button = all(root).find((widget) => widget.parseTreeNode?.type === "button");
    expect(button.domNodes[0].getAttribute("aria-label")).toBe("Hide it from my view");
    // A button's action string draws only as it fires, so the test draws it under the button and reads the question it holds.
    const drawn = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", button.actions), { document: tw.fakeDocument, parentWidget: button });
    drawn.render(tw.fakeDocument.createElement("div"), null);
    const asked = all(drawn).find((widget) => widget.parseTreeNode?.type === "action-confirm");
    expect(calls, "nothing leaves before the person answers").toEqual([]);
    expect(asked, "a question stands before the act").toBeTruthy();
    const confirm = tw.utils.confirm, questions: string[] = [];
    tw.utils.confirm = (message: string) => { questions.push(message); return false; };
    asked.invokeAction(button, {});
    expect([calls, questions.length], "a person who says no sends nothing").toEqual([[], 1]);
    tw.utils.confirm = () => true;
    asked.invokeAction(button, {});
    tw.utils.confirm = confirm;
    expect(calls).toEqual([["lar:///engine.record.removes", { title: "Room 4", way: "kapae", family: "true" }]]);
  });
});
