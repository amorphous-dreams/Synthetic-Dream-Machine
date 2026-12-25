/**
 * beside-scope — which wiki a widget stands in.
 *
 * A `<$lar-wiki>` widget opens a scope: every widget under it reads the store of a wiki beside the face. The widget marks itself
 * with `larScope`, and a caller that holds any widget of the tree (a link that navigates, a button that fires) walks up to the
 * nearest mark. No mark above means the face's own wiki.
 */

/** The house tiddler that paints a wiki's story river inside a scope. */
export const WIKI_RIVER_TITLE = "lar:///ha.ka.ba/lararium/tw5/ui/wiki-river";
/** The page's list of the wikis that stand beside the face now (its `list` field; `here` holds the face's own wiki word): a scope that found none paints again when it moves. */
export const WIKIS_OPEN_TITLE = "$:/temp/lares/wikis";
/** The wikis the vessel offers this page, by word (a list tiddler in the face's store, page-local): what the switcher can open. */
export const WIKIS_OFFERED_TITLE = "$:/temp/lares/wikis-offered";

export interface BesideScope {
  /** The word the scope's wiki answers to (`camp` in `lar://camp/`). */
  readonly word: string;
  /** The scope's store: the wiki's own records under local titles. */
  readonly wiki: unknown;
  /** True where the scope paints the wiki's own story river; false where it wraps a passage the author wrote. */
  readonly river: boolean;
}

/** The nearest scope above a widget, or null where the widget stands in the face's wiki. */
export function scopeOf(widget: unknown): BesideScope | null {
  for (let at = widget as { larScope?: BesideScope; parentWidget?: unknown } | null | undefined; at; at = at.parentWidget as typeof at) {
    if (at.larScope) return at.larScope;
  }
  return null;
}

/** The address of one title in a wiki, as the boot seed's cascade spells it: a `lar:///` title rides the path, any other the fragment. */
export function addressIn(word: string, title: string): string {
  if (title === "") return `lar://${word}/`;
  if (title.startsWith("lar:///")) return `lar://${word}/${title.slice("lar:///".length)}`;
  return `lar://${word}/#${encodeURIComponent(title).replace(/%2F/g, "/").replace(/%24/g, "$")}`;
}
