/**
 * EVERY VESSEL LOADS ONE PLUGIN SET (operator: all plugins selected for this alpha load in all wikis on all vessels). The house
 * skin carries the surface's modules and panes, so a node wiki and a browser wiki hold the same shadows. Where no house surface
 * stands, the modules that touch a window stand aside, the panes that need a surface offer themselves nowhere, and the wiki saves
 * as the core does.
 */
import { describe, expect, test } from "vitest";
import { LARES_LARARIUM_PLUGIN_URI } from "@lararium/mesh/lar-uris";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const TW5 = "lar:///ha.ka.ba/lararium/tw5/";
const MODULE = Object.fromEntries(["wiki-links", "found-face", "boot-info", "end-waits", "house-surface"].map((n) => [n, `${TW5}modules/${n}`]));
const ui = (name: string): string => `${TW5}ui/${name}`;
/** The panes that do nothing without a house surface, each with the tab bar it joins where one stands. */
const GATED: ReadonlyArray<readonly [string, string]> = [
  [ui("page-face"), "$:/tags/ControlPanel/Info"], [ui("page-house-info"), "$:/tags/ControlPanel/Info"],
  [ui("page-join"), "$:/tags/ControlPanel/Info"], [ui("vessel-console"), "$:/tags/MoreSideBar"],
];
const PANES = [...GATED.map(([title]) => title), ui("page-orphans"), ui("page-waits")];
const STARTUPS = ["wiki-links", "found-face", "end-waits", "house-surface"];
const SAVE = "$:/core/ui/Buttons/save-wiki";

/** A module's exports, run as TiddlyWiki runs it, over the stand-ins a browser would hand it. */
const run = (text: string, tw: unknown, window: unknown): Record<string, any> => {
  const exports: Record<string, any> = {};
  new Function("exports", "$tw", "window", text)(exports, tw, window);
  return exports;
};
const tagged = ($tw: any, tag: string): string[] => $tw.wiki.filterTiddlers(`[all[shadows+tiddlers]tag[${tag}]!has[draft.of]]`);
const offered = ($tw: any): string[] => GATED.filter(([title, tag]) => tagged($tw, tag).includes(title)).map(([title]) => title);
const saving = ($tw: any): unknown[] => [Object.keys($tw.modules.types.saver ?? {}), $tw.wiki.getTiddlerText("$:/config/SaverFilter"), $tw.wiki.getTiddlerText("$:/config/AutoSave")];

describe.skipIf(!!wikiSkip)(`every vessel loads one plugin set${skipNote}`, () => {
  test("a node vessel holds the surface's modules and panes as the house's shadows", async () => {
    const wiki = (await bootTestWiki()).$tw.wiki as any;
    expect([...Object.values(MODULE), ...PANES].filter((t) => wiki.getShadowSource(t) !== LARES_LARARIUM_PLUGIN_URI)).toEqual([]);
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

  test("a wiki no house surface holds offers no pane that needs one, and keeps the core's savers and save button", async () => {
    const $tw = (await bootTestWiki()).$tw as any;
    const before = saving($tw);
    run($tw.wiki.getTiddlerText(MODULE["house-surface"]), $tw, {}).startup();
    expect(saving($tw)).toEqual(before);
    expect(offered($tw)).toEqual([]);
    expect(tagged($tw, "$:/tags/MoreSideBar"), "CONTROL: a pane with no button stands everywhere").toContain(ui("page-orphans"));
    expect($tw.wiki.getShadowSource(SAVE)).toBe("$:/core");
    expect(tagged($tw, "$:/tags/PageControls")).toContain(SAVE);
  });

  test("on a house surface the panes join their tabs, no saver probes, and the save button leaves", async () => {
    const $tw = (await bootTestWiki()).$tw as any;
    const mod = run($tw.wiki.getTiddlerText(MODULE["house-surface"]), $tw, { lares: { boot: {} } });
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
    expect(saving($tw)).toEqual([[], "", "no"]);
    expect(offered($tw)).toEqual(GATED.map(([title]) => title));
    expect($tw.wiki.getTiddlerText(ui("page-join")), "the tab draws the house's own pane").toContain("tm-lares-join");
    expect(tagged($tw, "$:/tags/PageControls")).not.toContain(SAVE);
  });
});
