/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/talos-ears
type: application/javascript
module-type: startup
\*/
/**
 * talos-ears: TW5 startup module, Talos's ear in the wiki VM. Every wiki loads it; it runs `talosPass` (`../talos-ears.ts`)
 * only where the wiki's own temp pointer names the forge wiki.
 * It seats Talos's judgment (`../talos-gates.ts`) at `$tw.lares.talos`; no hand constructs it yet.
 */
import * as gates from "../talos-gates.js";
import { talosPass, FORGE_SLUG, HEARD, RUN, type TalosWiki } from "../talos-ears.js";
import type { LaresTw5Extension } from "../types/lares-globals.js";
import type { TW5Instance } from "../types/tiddlywiki.js";

declare const $tw: (Partial<TW5Instance> & LaresTw5Extension) | undefined;

/** The slice of a TW5 wiki the adapter reaches. */
export interface TalosTw5Wiki {
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  addTiddler(fields: Record<string, unknown>): void;
  deleteTiddler(title: string): void;
  filterTiddlers(filter: string): string[];
  addEventListener(type: string, fn: (changes: Record<string, unknown>) => void): void;
}

const SELF = "lar:///ha.ka.ba/lararium/config/current-wiki-temp";

export function talosWikiOf(wiki: TalosTw5Wiki): TalosWiki {
  return {
    get(title) {
      const t = wiki.getTiddler(title);
      return t ? Object.fromEntries(Object.entries(t.fields).filter(([, v]) => typeof v === "string")) as Record<string, string> : undefined;
    },
    put(fields) { wiki.addTiddler({ ...fields }); },
    remove(title) { wiki.deleteTiddler(title); },
    titles(prefix) { return wiki.filterTiddlers(`[prefix[${prefix}]sort[title]]`); },
  };
}

export function standTalos(wiki: TalosTw5Wiki): void {
  const view = talosWikiOf(wiki);
  wiki.addEventListener("change", (changes) => {
    // the tail alone: the address builders pull the document store into the VM bundle
    if (!view.get(SELF)?.["text"]?.endsWith(`/wikis/${FORGE_SLUG}/temp`)) return;
    if (Object.keys(changes).some((t) => t.startsWith(RUN) || t.startsWith(HEARD) || t === SELF)) talosPass(view);
  });
}

export const name = "lararium-talos-ears";
export const after = ["startup"];
export const synchronous = true;

export function startup(): void {
  if ($tw) ($tw.lares ??= {})["talos"] = gates;
  if ($tw?.wiki) standTalos($tw.wiki as unknown as TalosTw5Wiki);
}
