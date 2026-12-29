/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/saves-through-port
type: application/javascript
module-type: startup
\*/
/**
 * saves-through-port — on a house surface every write crosses to the house by its port, so the core saves nothing.
 *
 * Every vessel loads this module. It acts only where a house surface holds the wiki (`window.lares.boot`, which the surface's
 * script seats before the engine boots): there it takes every saver module off the registry, so none probes the origin, and
 * lays a shadow pack that empties the unsaved-changes filter and turns autosave off. A node wiki never runs it, and a plain or
 * exported TiddlyWiki holds no surface, so both save as the core does.
 *
 * It runs before the core's `startup`, which builds the saver handler from those savers and that filter. The pack rides
 * `$:/temp/`, so it crosses no port and enters no saved file.
 */

export const name = "lares-saves-through-port";
export const platforms = ["browser"];
export const after = ["load-modules"];
export const before = ["startup"];
export const synchronous = true;

const PACK = "$:/temp/lares/saves-through-port";

declare const $tw: any;

export function startup(): void {
  if (!(window as unknown as { lares?: { boot?: unknown } }).lares?.boot) return;
  $tw.modules.types["saver"] = Object.create(null);
  const tiddlers = {
    "$:/config/SaverFilter": { title: "$:/config/SaverFilter", text: "" },
    "$:/config/AutoSave": { title: "$:/config/AutoSave", text: "no" },
  };
  $tw.wiki.addTiddler(new $tw.Tiddler({ title: PACK, type: "application/json", "plugin-type": "plugin", "plugin-priority": "30", text: JSON.stringify({ tiddlers }) }));
  $tw.wiki.readPluginInfo([PACK]);
  $tw.wiki.registerPluginTiddlers("plugin", [PACK]);
  $tw.wiki.unpackPluginTiddlers();
}
