/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/relink-asks-its-index
type: application/javascript
module-type: startup
\*/
/**
 * relink-asks-its-index: A RENAME READS THE PAGES THE INDEX NAMES. Relink's index lists who names each title, and its walk takes a short list drawn
 * from its last answer, or every tiddler where no answer stands. Here the index draws the list for a title's first change too, so the first changed
 * letter costs what the next one costs.
 *
 * DAM: no clock, no state of its own. Where Relink does not stand, nothing happens.
 */
interface LastRelink { readonly from: string; to: string | undefined; readonly results: object; readonly maybeRelevant: object }
interface RelinkIndexer {
  readonly lastRelinks: Record<string, LastRelink | undefined>;
  reverseLookup(title: string): object;
  relinkLookup(from: string, to: string, options: unknown): object;
}
declare const $tw: { readonly modules: { forEachModuleOfType(type: string, see: (title: string, exports: { readonly RelinkIndexer?: { readonly prototype: RelinkIndexer } }) => void): void } };

export const name = "lararium-relink-asks-its-index";
export const after = ["load-modules"];
export const synchronous = true;

export function startup(): void {
  $tw.modules.forEachModuleOfType("indexer", (_title, { RelinkIndexer }) => {
    if (RelinkIndexer === undefined) return;
    const { relinkLookup } = RelinkIndexer.prototype;
    RelinkIndexer.prototype.relinkLookup = function (from, to, options) {
      const results = this.reverseLookup(from.trim());
      this.lastRelinks[from] ??= { from, to: undefined, results, maybeRelevant: Object.create(null) as object };
      return relinkLookup.call(this, from, to, options);
    };
  });
}
