/**
 * page-wiki-savers — the house's own page saves through its port, so its packed plugin (`packPageWiki`) blanks every core saver,
 * empties the unsaved-changes filter and turns autosave off, over a booted engine that holds both portable plugins.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { TW5Engine, TW5_CORE_DIR, TW5_CORE_SCRIPT_FILENAME, TW5_CORE_SHA256 } from "@lararium/tw5";
// @ts-expect-error the packer is a build script and ships no types
import { packPageWiki, PAGE_PLUGIN } from "../scripts/pack-page-wiki.mjs";
import grammar from "../../lararium-tw5/plugins/lares-memetic-wikitext.json" with { type: "json" };
import house from "../../lararium-tw5/plugins/lares-lararium.json" with { type: "json" };

describe("the house's own page", () => {
  test("blanks every core saver, the unsaved-changes filter and autosave", async () => {
    // The page's info module reads the browser's window, which this engine lacks; the savers ride the same plugin without it.
    const { plugin } = packPageWiki(), packed = JSON.parse(plugin.text) as { tiddlers: Record<string, unknown> };
    delete packed.tiddlers[`${PAGE_PLUGIN}/info.js`];
    const page = { ...plugin, text: JSON.stringify(packed) };
    const engine = new TW5Engine();
    const bytes = new Uint8Array(readFileSync(path.join(TW5_CORE_DIR, TW5_CORE_SCRIPT_FILENAME)));
    await engine.boot({ bytes, sha256: TW5_CORE_SHA256 }, [grammar, house, page] as Array<Record<string, unknown>>);
    const wiki = engine.$tw.wiki as any;
    const savers = Object.keys(wiki.getPluginInfo("$:/core").tiddlers).filter((title) => title.startsWith("$:/core/modules/savers/"));
    expect(savers.length, "CONTROL: the core ships savers").toBeGreaterThanOrEqual(15);
    const titles = [...savers, "$:/config/SaverFilter", "$:/config/AutoSave"];
    expect(titles.filter((title) => wiki.getShadowSource(title) !== PAGE_PLUGIN)).toEqual([]);
    expect(savers.filter((title) => /exports\./.test(wiki.getTiddlerText(title)))).toEqual([]);
    expect([wiki.getTiddlerText("$:/config/SaverFilter"), wiki.getTiddlerText("$:/config/AutoSave")]).toEqual(["", "no"]);
  });
});
