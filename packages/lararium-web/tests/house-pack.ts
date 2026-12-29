/** house-pack — the built house plugin's tiddlers, as every wiki holds them (`lararium-tw5/plugins/lares-lararium.json`). */
import house from "../../lararium-tw5/plugins/lares-lararium.json" with { type: "json" };

export const houseTiddlers = (JSON.parse(house.text) as { tiddlers: Record<string, { title?: string; text: string }> }).tiddlers;

/** One house module's compiled body, by its last title segment. */
export const moduleText = (name: string): string => houseTiddlers[`lar:///ha.ka.ba/lararium/tw5/modules/${name}`]!.text;
