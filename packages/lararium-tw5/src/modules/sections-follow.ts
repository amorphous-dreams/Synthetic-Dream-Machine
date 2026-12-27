/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/sections-follow
type: application/javascript
module-type: relinker
\*/
/**
 * sections-follow: A MEME'S SECTIONS FOLLOW ITS ROOT. TiddlyWiki's rename moves the root, then asks every `relinker` module to carry what
 * names it; a section names its root by its title. Each section beneath the address the root leaves takes the one it goes to, and the engine relinks its own
 * name in turn, so a link to a section follows too. The check mark's rename relinks while the root stands under both
 * names, and `save-takes-sections` carries the sections first: there the readers of each section standing under the new address alone follow it. A hand that asks for
 * links between two standing pages moves no section.
 */
import { retitleSlotsInWiki, type FamilyRenameWiki } from "../place-meme.js";

interface RelinkingWiki extends FamilyRenameWiki { relinkTiddler(from: string, to: string, options?: unknown): void }

export const name = "lararium-sections";

export function relink(wiki: RelinkingWiki, from: string, to: string, options: Readonly<Record<string, unknown>> = {}): void {
  if (from.includes("#") || wiki.getTiddler(to) === undefined) return;
  const moved = wiki.getTiddler(from) === undefined ? retitleSlotsInWiki(wiki, from, to)
    : wiki.allTitles().filter((title) => title.startsWith(`${to}#/`) && wiki.getTiddler(from + title.slice(to.length)) === undefined);
  // A relink walks the whole wiki, so a section nobody names asks for none: one read of the words finds the names that stand.
  const named = moved.length === 0 ? "" : wiki.allTitles().map((title) => JSON.stringify((wiki.getTiddler(title) as { fields?: unknown } | undefined)?.fields ?? "")).filter((words) => words.includes(`${from}#/`)).join("\n");
  // Relink rests its cache for one rename on the options it receives, so each section asks with its own.
  const { cache: _cache, ...asked } = options;
  for (const title of moved) if (named.includes(from + title.slice(to.length))) wiki.relinkTiddler(from + title.slice(to.length), title, { ...asked });
}
