/**
 * two-waits-hear-one-change — two waits for a wiki's save layer both end on the one change that names it.
 *
 * An opening wiki runs two such waits at once: its behavior's, and the ask for the words its history lost. TiddlyWiki walks its live
 * listener list, so a wait that leaves inside the walk hides the change from the next. Meme: lar:///ha.ka.ba/lararium/tw5/island-adaptor
 */
import { expect, test } from "vitest";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { saveLayerNamed } from "../src/island-recipe.js";
import { bootTestWiki } from "./test-wiki.js";

test("both waits end, and so does one that began before them", async () => {
  const tw5 = await bootTestWiki({}), working = wikiSlotUri("garden", "working");
  const composite = { defaultWritableBagId: () => working, hasWritableBag: () => true } as never;
  const wait = () => saveLayerNamed({ composite, recipe: { wikiSlug: "garden" }, tw5 });
  const waits = [wait(), wait(), wait()];
  tw5.$tw.wiki.addTiddler(new tw5.$tw.Tiddler({ title: "lar:///ha.ka.ba/lararium/config/current-wiki-bag", text: working }));
  expect((await Promise.all(waits)).length).toBe(3);
});
