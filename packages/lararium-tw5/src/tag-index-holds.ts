/**
 * tag-index-holds — THE TAG INDEX HOLDS THROUGH A WRITE THAT MOVES NO TAG (lar:///vessel.stops.spinning).
 *
 * TiddlyWiki's tag indexer drops its whole index on every write (`TagSubIndexer.update` sets `index = null`), so the next tag
 * filter after any change rebuilds it over every tiddler and shadow. A vessel's daemon wiki takes a change for each record a
 * verb lands, a capture and a crest, and three core change listeners (the Background Action dispatcher, its trackers and the
 * keyboard manager) each ask a tag filter per change event: the island spent its turns rebuilding an index that had not moved.
 *
 * A write leaves every tag list as it stood where the record's tags read the same before and after, both as the topmost
 * layer shows it (the shadow beneath where no record stands) and as the records alone hold it, and where no ordering field
 * moves: a tag's own `list`, and a member's `list-before` / `list-after`, sort the members. Only then does the index hold;
 * every other write drops it as the core does. A plugin unpack still rebuilds every indexer through the core's own path.
 */

/** The slice of a TiddlyWiki tiddler the guard reads. */
export interface GuardTiddler { readonly fields: Readonly<Record<string, unknown>> }

/** One side of the core's update descriptor: the topmost tiddler, and whether a record (not a shadow) stands. */
export interface GuardSide { readonly tiddler?: GuardTiddler | null; readonly exists?: boolean }

/** The fields that order a tag's members without any member's tags moving. */
const ORDERING_FIELDS = ["list", "list-before", "list-after"] as const;

const tagsOf = (t: GuardTiddler | null | undefined): string[] => {
  const tags = t?.fields["tags"];
  return Array.isArray(tags) ? [...tags].map(String).sort() : [];
};
const sameTags = (a: GuardTiddler | null | undefined, b: GuardTiddler | null | undefined): boolean => {
  const x = tagsOf(a), y = tagsOf(b);
  return x.length === y.length && x.every((tag, i) => tag === y[i]);
};
const ordersNothing = (t: GuardTiddler | null | undefined): boolean => ORDERING_FIELDS.every((name) => t?.fields[name] === undefined);

/** Whether a write described by the core's update descriptor leaves every tag list as it stood. */
export function tagsHoldThrough(update: { readonly old?: GuardSide; readonly new?: GuardSide }): boolean {
  const before = update.old ?? {}, after = update.new ?? {};
  const recordBefore = before.exists === true ? before.tiddler : undefined;
  const recordAfter = after.exists === true ? after.tiddler : undefined;
  return sameTags(before.tiddler, after.tiddler) && sameTags(recordBefore, recordAfter) &&
    ordersNothing(before.tiddler) && ordersNothing(after.tiddler);
}

/** One tag sub-indexer as the core builds it: its index, and the update the guard wraps. */
export interface TagSubIndexerLike { index: unknown; update(update: unknown): void }

const HELD = Symbol.for("lararium.tag-index.holds");

/** Wrap each sub-indexer's update so a write that moves no tag keeps the index. Idempotent: a wrapped one stays as it stands. */
export function holdTagIndex(subIndexers: readonly TagSubIndexerLike[]): number {
  let wrapped = 0;
  for (const sub of subIndexers) {
    const marked = sub as TagSubIndexerLike & { [HELD]?: true };
    if (marked[HELD]) continue;
    const drop = sub.update.bind(sub);
    sub.update = (update: unknown) => {
      if (sub.index !== null && tagsHoldThrough(update as Parameters<typeof tagsHoldThrough>[0])) return;
      drop(update);
    };
    marked[HELD] = true;
    wrapped++;
  }
  return wrapped;
}
