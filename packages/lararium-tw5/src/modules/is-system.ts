/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/is-system
type: application/javascript
module-type: isfilteroperator
\*/
/**
 * is-system: A FAR PAGE READS AS NEITHER. `[is[system]]` and `[!is[system]]` part a wiki's own tiddlers in two; a page of another wiki that
 * rests under its address (`wiki-view.ts`) belongs to neither half, so no list of the reader's pages, and none of their settings, takes it in.
 *
 * DAM: no state; a store no view stands over answers as the core does.
 */
interface Asked { isSystemTiddler(title: string): boolean; restsForAnotherWiki?(title: string): boolean }

export function system(source: (each: (tiddler: unknown, title: string) => void) => void, prefix: string, { wiki }: { readonly wiki: Asked }): string[] {
  const found: string[] = [];
  source((_tiddler, title) => { if (wiki.restsForAnotherWiki?.(title) !== true && wiki.isSystemTiddler(title) === (prefix !== "!")) found.push(title); });
  return found;
}
