/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/house-surface
type: application/javascript
module-type: startup
\*/
/**
 * house-surface — what a wiki offers only where a house surface holds it, and what it leaves out there.
 *
 * Every vessel loads this module. It acts where a house surface holds the wiki (`window.lares.boot`, which the surface's script
 * seats before the engine boots). A node wiki never runs it, and a plain or exported TiddlyWiki holds no surface, so both keep
 * TiddlyWiki as the core ships it.
 *
 * Where the surface stands, this module lays one shadow pack and takes the savers off:
 *   - each pane that needs the surface joins its tab bar (its `surface-tags`); elsewhere the pane carries no tag, so no tab
 *     offers a button nothing answers;
 *   - every write leaves for the house by the wiki's own shore, or by a call where the page belongs to another wiki, so none of the core's saver modules stays on the registry (none probes the origin),
 *     the unsaved-changes filter reads empty, autosave rests off, and the save button leaves the page controls and the "more" list.
 *
 * It runs before the core's `startup`, which builds the saver handler from those savers and that filter. The pack rides
 * `$:/temp/`, so it crosses no port and enters no saved file.
 */

export const name = "lares-house-surface";
export const platforms = ["browser"];
export const after = ["load-modules"];
export const before = ["startup"];
export const synchronous = true;

const PACK = "$:/temp/lares/house-surface";
const SAVE_BUTTON = "$:/core/ui/Buttons/save-wiki";

declare const $tw: any;

export function startup(): void {
  if (!(window as unknown as { lares?: { boot?: unknown } }).lares?.boot) return;
  $tw.modules.types["saver"] = Object.create(null);
  const shadows: Record<string, Record<string, string>> = {
    "$:/config/SaverFilter": { title: "$:/config/SaverFilter", text: "" },
    "$:/config/AutoSave": { title: "$:/config/AutoSave", text: "no" },
    [SAVE_BUTTON]: { title: SAVE_BUTTON, text: "" },
  };
  for (const title of $tw.wiki.filterTiddlers("[all[shadows]has[surface-tags]]") as string[]) {
    const fields = $tw.wiki.getTiddler(title).getFieldStrings() as Record<string, string>;
    shadows[title] = { ...fields, tags: fields["surface-tags"]! };
  }
  $tw.wiki.addTiddler(new $tw.Tiddler({ title: PACK, type: "application/json", "plugin-type": "plugin", "plugin-priority": "30", text: JSON.stringify({ tiddlers: shadows }) }));
  $tw.wiki.readPluginInfo([PACK]);
  $tw.wiki.registerPluginTiddlers("plugin", [PACK]);
  $tw.wiki.unpackPluginTiddlers();
}
