/**
 * face-story-bridge — under the face layout, TW5's own story titles and the face's carry together, so every core act that names
 * `$:/StoryList` directly (the new-tiddler shortcut, the drafts bar) opens in the face's river, and a sibling vessel's open lands
 * in TW5's; under the local layout nothing carries. A first snapshot under the face layout opens the face's story, never the
 * defaults.
 */
import { describe, test, expect } from "vitest";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import { FACE_LAYOUT_TITLE, FACE_STORY_TITLE } from "@lararium/mesh/face-story";
import { carryFaceStory } from "../src/modules/face-story-bridge.js";
import { openDefaultStory } from "../src/default-story.js";

const listOf = (e: { wiki: { filterTiddlers(f: string): string[] } }, title: string): string[] => e.wiki.filterTiddlers(`[list[${title}]]`);
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 10));

describe.skipIf(wikiSkip)(`the face layout carries TW5's story and the face's as one river${skipNote}`, () => {
  test("RED: a core act on $:/StoryList lands on the face story, and a sibling's face-story open lands on $:/StoryList", async () => {
    const e = await bootTestWiki({ tiddlers: [{ title: "$:/layout", text: FACE_LAYOUT_TITLE }, { title: FACE_STORY_TITLE, list: "A B" }] });
    await tick();   // the fixture lands after boot; its change batch reaches the carry on the next tick
    expect(listOf(e, "$:/StoryList")).toEqual(["A", "B"]);   // the face's river comes live
    e.wiki.addTiddler({ title: "$:/StoryList", list: "Draft A B" });       // what the new-tiddler shortcut does
    await tick();
    expect(listOf(e, FACE_STORY_TITLE)).toEqual(["Draft", "A", "B"]);
    e.wiki.addTiddler({ title: FACE_STORY_TITLE, list: "C" });            // a sibling vessel's open, over the CRDT
    await tick();
    expect(listOf(e, "$:/StoryList")).toEqual(["C"]);
  });

  test("RED: a first snapshot under the face layout opens the face's story, never the defaults", async () => {
    const e = await bootTestWiki({ tiddlers: [{ title: "$:/layout", text: FACE_LAYOUT_TITLE }, { title: FACE_STORY_TITLE, list: "Kept" }, { title: "Kept", text: "x" }] });
    expect(openDefaultStory(e.$tw as never)).toEqual(["Kept"]);
    await tick();
    expect(listOf(e, FACE_STORY_TITLE)).toEqual(["Kept"]);
  });

  test("CONTROL: under the local layout nothing carries", async () => {
    const e = await bootTestWiki({ tiddlers: [{ title: FACE_STORY_TITLE, list: "A" }] });
    e.wiki.addTiddler({ title: "$:/StoryList", list: "Z" });
    await tick();
    expect(listOf(e, FACE_STORY_TITLE)).toEqual(["A"]);
    carryFaceStory(e.wiki as never, new Set(["$:/StoryList"]));
    expect(listOf(e, FACE_STORY_TITLE)).toEqual(["A"]);
  });
});
