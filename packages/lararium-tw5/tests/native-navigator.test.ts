import { describe, expect, test } from "vitest";
import { sendNativeMessage, standNativeNavigator } from "../src/native-navigator.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

describe.skipIf(wikiSkip)(`native headless navigator${skipNote}`, () => {
  test("TW5 opens and closes a story and extends its history", async () => {
    const engine = await bootTestWiki();
    const nav = standNativeNavigator(engine.$tw);
    nav.dispatchEvent({ type: "tm-navigate", navigateTo: "River A" });
    nav.dispatchEvent({ type: "tm-navigate", navigateTo: "River B" });
    expect(engine.wiki.filterTiddlers("[list[$:/StoryList]]")).toEqual(["River B", "River A"]);
    expect(engine.wiki.getTiddler("$:/HistoryList")).toBeDefined();
    nav.dispatchEvent({ type: "tm-close-tiddler", param: "River A" });
    expect(engine.wiki.filterTiddlers("[list[$:/StoryList]]")).toEqual(["River B"]);
  }, 60_000);

  test("door-shaped messages reach the native navigator", async () => {
    const engine = await bootTestWiki();
    const nav = standNativeNavigator(engine.$tw);
    sendNativeMessage(nav, "tm-navigate", "Door A");
    sendNativeMessage(nav, "tm-navigate", "Door B");
    expect(engine.wiki.filterTiddlers("[list[$:/StoryList]]")).toEqual(["Door B", "Door A"]);
    sendNativeMessage(nav, "tm-close-tiddler", "Door A");
    expect(engine.wiki.filterTiddlers("[list[$:/StoryList]]")).toEqual(["Door B"]);
  }, 60_000);

  test("message fields pass through without replacing the message type", () => {
    let received: Record<string, unknown> | undefined;
    const nav = { dispatchEvent: (event: Record<string, unknown>) => { received = event; }, invokeActionString: () => {} };
    sendNativeMessage(nav, "tm-navigate", "A", { navigateFromTitle: "B", type: "tm-close-tiddler" });
    expect(received).toEqual({ type: "tm-navigate", param: "A", navigateTo: "A", paramObject: { navigateFromTitle: "B", type: "tm-close-tiddler" } });
  });
});
