/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/sections-follow
type: application/javascript
module-type: relinker
\*/
/**
 * sections-follow: A MEME'S SECTIONS FOLLOW ITS ROOT. TiddlyWiki's rename moves the root, then asks every `relinker` module to carry what
 * names it; a section names its root by its title. Each section beneath the address the root leaves takes the one it goes to, and the engine relinks its own
 * name in turn, so a link to a section follows too. A root that still stands moved nowhere: the hand asked for links alone, and no section moves.
 */
import { retitleSlotsInWiki, type FamilyRenameWiki } from "../place-meme.js";

interface RelinkingWiki extends FamilyRenameWiki { relinkTiddler(from: string, to: string, options?: unknown): void }

export const name = "lararium-sections";

export function relink(wiki: RelinkingWiki, from: string, to: string, options: Readonly<Record<string, unknown>> = {}): void {
  if (from.includes("#") || wiki.getTiddler(from) !== undefined || wiki.getTiddler(to) === undefined) return;
  // Relink rests its cache for one rename on the options it receives, so each section asks with its own.
  const { cache: _cache, ...asked } = options;
  for (const moved of retitleSlotsInWiki(wiki, from, to)) wiki.relinkTiddler(from + moved.slice(to.length), moved, { ...asked });
}
