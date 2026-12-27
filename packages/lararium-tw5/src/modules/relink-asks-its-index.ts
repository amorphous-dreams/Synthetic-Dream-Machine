/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/relink-asks-its-index
type: application/javascript
module-type: startup
\*/
/**
 * relink-asks-its-index: A NEW NAME READS ONLY THE PAGES THAT HOLD THE OLD ONE. Relink holds an index of who names each title, and reads every
 * tiddler anyway the first time a title moves; after that it reads a short list drawn from its last answer. Here the index draws the first list too, so
 * the first changed letter costs what the next one costs.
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
