/**
 * A PLAIN WIKI KEEPS ITS SAVERS. A person who drops our two portable plugins into their own TiddlyWiki saves and exports as the
 * core does: every core saver module stands as `$:/core` ships it, and so do the unsaved-changes filter and the autosave setting.
 */
import { describe, expect, test } from "vitest";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

describe.skipIf(!!wikiSkip)(`a plain wiki keeps its savers${skipNote}`, () => {
  test("the core's saver modules and save settings stand unshadowed under both portable plugins", async () => {
    const wiki = (await bootTestWiki()).$tw.wiki as any;
    const savers = Object.keys(wiki.getPluginInfo("$:/core").tiddlers).filter((title) => title.startsWith("$:/core/modules/savers/"));
    expect(savers.length, "CONTROL: the core ships savers").toBeGreaterThanOrEqual(15);
    const titles = [...savers, "$:/config/SaverFilter", "$:/config/AutoSave"];
    expect(titles.filter((title) => wiki.getShadowSource(title) !== "$:/core")).toEqual([]);
    expect(wiki.getTiddlerText("$:/config/SaverFilter")).toBe(wiki.getPluginInfo("$:/core").tiddlers["$:/config/SaverFilter"].text);
  });
});
