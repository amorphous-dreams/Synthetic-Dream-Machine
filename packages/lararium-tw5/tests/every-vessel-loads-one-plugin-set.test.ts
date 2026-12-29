/**
 * EVERY VESSEL LOADS ONE PLUGIN SET (operator: all plugins selected for this alpha load in all wikis on all vessels). The house
 * skin carries the surface's modules and panes, so a node wiki and a browser wiki hold the same shadows; the modules that
 * touch a window stand aside on node, and a wiki no house surface holds saves as the core does.
 */
import { describe, expect, test } from "vitest";
import { LARES_LARARIUM_PLUGIN_URI } from "@lararium/mesh/lar-uris";
import { CARRIED_CANON } from "../plugin-build/carried-canon.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const TW5 = "lar:///ha.ka.ba/lararium/tw5/";
const MODULE = Object.fromEntries(["wiki-links", "found-face", "boot-info", "end-waits", "saves-through-port"].map((n) => [n, `${TW5}modules/${n}`]));
const PANES = ["page-face", "page-house-info", "page-join", "page-orphans", "page-waits", "vessel-console"].map((n) => `${TW5}ui/${n}`);
const STARTUPS = ["wiki-links", "found-face", "end-waits", "saves-through-port"];

/** A module's exports, run as TiddlyWiki runs it, over the stand-ins a browser would hand it. */
const run = (text: string, tw: unknown, window: unknown): Record<string, any> => {
  const exports: Record<string, any> = {};
  new Function("exports", "$tw", "window", text)(exports, tw, window);
  return exports;
};

describe.skipIf(!!wikiSkip)(`every vessel loads one plugin set${skipNote}`, () => {
  test("a node vessel holds the surface's modules and panes as the house's shadows", async () => {
    const wiki = (await bootTestWiki()).$tw.wiki as any;
    const titles = [...Object.values(MODULE), ...PANES];
    expect(titles.filter((t) => wiki.getShadowSource(t) !== LARES_LARARIUM_PLUGIN_URI)).toEqual([]);
    expect(PANES.filter((t) => !CARRIED_CANON.includes(t))).toEqual([]);
  });

  test("the modules that touch a window stand aside on node and run in a browser", async () => {
    const $tw = (await bootTestWiki()).$tw as any;
    expect($tw.browser, "CONTROL: a node boot").toBeFalsy();
    const mods = STARTUPS.map((n) => $tw.modules.execute(MODULE[n]));
    expect(mods.map((m) => $tw.boot.doesTaskMatchPlatform(m))).toEqual(STARTUPS.map(() => false));
    expect(mods.map((m) => m.platforms)).toEqual(STARTUPS.map(() => ["browser"]));
    // The info reading runs on every platform, so it answers nothing where no window stands.
    expect($tw.modules.execute(MODULE["boot-info"]).getInfoTiddlerFields(() => {})).toEqual([]);
  });

  test("on a house surface no saver probes, nothing counts as unsaved and autosave rests off", async () => {
    const $tw = (await bootTestWiki()).$tw as any;
    const mod = run($tw.wiki.getTiddlerText(MODULE["saves-through-port"]), $tw, { lares: { boot: {} } });
    expect([mod.after, mod.before]).toEqual([["load-modules"], ["startup"]]);
    expect(Object.keys($tw.modules.types.saver ?? {}).length, "CONTROL: the core registers savers").toBeGreaterThan(0);
    // TiddlyWiki's own scheduler holds the core's `startup`, which builds the saver handler, until this module has run.
    const core = $tw.modules.execute("$:/core/modules/startup.js");
    $tw.browser = {};
    $tw.boot.remainingStartupModules = [core, mod];
    $tw.boot.executedStartupModules = { "load-modules": true };
    expect([core, mod].map((task) => $tw.boot.isStartupTaskEligible(task))).toEqual([false, true]);
    $tw.browser = null;
    mod.startup();
    expect(Object.keys($tw.modules.types.saver ?? {})).toEqual([]);
    expect([$tw.wiki.getTiddlerText("$:/config/SaverFilter"), $tw.wiki.getTiddlerText("$:/config/AutoSave")]).toEqual(["", "no"]);
  });

  test("a wiki no house surface holds keeps its savers and save settings", async () => {
    const $tw = (await bootTestWiki()).$tw as any;
    const before = [Object.keys($tw.modules.types.saver ?? {}), $tw.wiki.getTiddlerText("$:/config/SaverFilter"), $tw.wiki.getTiddlerText("$:/config/AutoSave")];
    run($tw.wiki.getTiddlerText(MODULE["saves-through-port"]), $tw, {}).startup();
    expect([Object.keys($tw.modules.types.saver ?? {}), $tw.wiki.getTiddlerText("$:/config/SaverFilter"), $tw.wiki.getTiddlerText("$:/config/AutoSave")]).toEqual(before);
  });
});
