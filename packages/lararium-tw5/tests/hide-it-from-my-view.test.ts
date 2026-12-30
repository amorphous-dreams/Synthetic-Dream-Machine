/**
 * A PAGE HIDES FROM ONE READER BY ONE PRESS: a reader with no writer's seat, whose saves land in a personal layer, gets the toolbar
 * button, and it asks the delete door for the page itself with `way=kapae`, after a question. A writer's wiki draws no such button:
 * the kāpae would land in the shared working layer and take the page from every reader.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const BUTTON = "lar:///ha.ka.ba/lararium/tw5/ui/glass/kapae-button";
/** The tiddler where each wiki names the layer its plain saves land in. */
const POINTER = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";

describe.skipIf(!!wikiSkip)(`hide it from my view${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki(); });

  const savesLandIn = (layer: string): void => { const tw = e.$tw as any; tw.wiki.addTiddler(new tw.Tiddler({ title: POINTER, text: layer })); };
  /** How many such buttons TiddlyWiki's own title template draws on a page's view toolbar. */
  const onTheToolbar = (): number => {
    const html = (e.$tw as any).wiki.renderText("text/html", "text/vnd.tiddlywiki", `${GLOBAL_IMPORT}<$tiddler tiddler="Room 4"><$transclude $tiddler="$:/core/ui/ViewTemplate/title" $mode="block"/></$tiddler>`) as string;
    expect(html, "the view toolbar draws").toContain("tc-tiddler-controls");
    return html.split(`aria-label="Hide it from my view"`).length - 1;
  };

  test("a writer's seat, saves landing in the working layer: the view toolbar draws no hide button", () => {
    savesLandIn("lar:///ha.ka.ba/wikis/camp/working");
    expect(onTheToolbar()).toBe(0);
  });

  test("no writer's seat, saves landing in a personal layer: the view toolbar draws one hide button", () => {
    savesLandIn("lar:///ha.ka.ba/wikis/camp/personal");
    expect(onTheToolbar()).toBe(1);
  });

  test("a blank pointer, as a read-only visit reads: the view toolbar draws no hide button", () => {
    savesLandIn("");
    expect(onTheToolbar()).toBe(0);
  });

  test("the press reads in words, asks first, and sends the page to the delete door with way=kapae and its sections", () => {
    const tw = e.$tw as any, calls: unknown[] = [];
    savesLandIn("lar:///ha.ka.ba/wikis/camp/personal");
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
