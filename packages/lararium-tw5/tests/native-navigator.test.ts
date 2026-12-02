import { describe, expect, test } from "vitest";
import { standNativeNavigator } from "../src/native-navigator.js";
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
});
