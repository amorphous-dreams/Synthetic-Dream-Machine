/**
 * beside-scope — which wiki a widget stands in.
 *
 * A `<$lar-wiki>` widget opens a scope: every widget under it reads the store of a wiki beside the face. The widget marks itself
 * with `larScope`, and a caller that holds any widget of the tree (a link that navigates, a button that fires) walks up to the
 * nearest mark. No mark above means the face's own wiki.
 */
import { readQualifiedLar, titleOfLar, WIKI_WORD } from "@lararium/mesh/realm-prefix";
import { HERM_WIKI_SLUG } from "@lararium/mesh/lar-uris";

/** The house tiddler that paints a wiki's story river inside a scope. */
export const WIKI_RIVER_TITLE = "lar:///ha.ka.ba/lararium/tw5/ui/wiki-river";
/** The page's list of the wikis that stand beside the face now (its `list` field; `here` holds the face's own wiki word): a scope that found none paints again when it moves. */
export const WIKIS_OPEN_TITLE = "$:/temp/lares/wikis";
/** The state tiddler of one wiki beside the face, in the face's store. */
export const wikiStateTitle = (word: string): string => `${WIKIS_OPEN_TITLE}/${word}`;
/** The wikis the vessel offers this page, by word (a list tiddler in the face's store, page-local): what the switcher can open. */
export const WIKIS_OFFERED_TITLE = "$:/temp/lares/wikis-offered";

/** The vessel's word on this page's wikis, painted into the face's store and never sent (`makeSwitcherStateReactor`). */
export const SWITCHER_STATE_TITLE = "$:/temp/lares/switcher";
/** The field of that word that holds whom the face signs as in the wiki `slug` (`userIdOf`); no field where it signs nobody. */
export const userIdField = (slug: string): string => `user-id-${slug}`;

/** A title that names another wiki's page: `lar://camp/…`, where the three-slash `lar:///…` names a page of this one. */
export const isFarPage = (title: string): boolean => /^lar:\/\/[^/]/.test(title);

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

/**
 * The address of one title in a wiki, as the boot seed's cascade spells it: a `lar:///` title rides the path, any other the
 * fragment. A `lar:///` title the parser refuses as a path (a blob record names one address inside another, with its own `///`)
 * rides the fragment too, so every title a wiki holds reads back from its address.
 */
export function addressIn(word: string, title: string): string {
  if (title === "") return `lar://${word}/`;
  if (title.startsWith("lar:///")) {
    const onPath = `lar://${word}/${title.slice("lar:///".length)}`;
    if (placeOfAddress(onPath)?.title === title) return onPath;
  }
  return `lar://${word}/#${encodeURIComponent(title).replace(/%2F/g, "/").replace(/%24/g, "$")}`;
}

/**
 * Where an address lands: the wiki's word and the title inside it (blank for the wiki whole); null where it names no wiki this
 * page opens. The house's one parser reads it (`readQualifiedLar`). Three forms name one herm tiddler, since every face holds
 * the herm realm natively: `lar://herm/…` (the form the page draws), `herm:lar://herm/…`, and `herm:lar:///…`, where the blank
 * wiki falls to the realm's own, which bears the realm's name.
 */
export function placeOfAddress(address: string): { readonly word: string; readonly title: string } | null {
  const said = address.trim();
  if (WIKI_WORD.test(said)) return { word: said, title: "" };
  const read = readQualifiedLar(said);
  // A speaker's session form names a place this door does not open: it stays with the vessel's own road.
  if (!read.ok || read.lar.who !== null || read.lar.grant !== null) return null;
  // Of the realms, the page opens the herm's alone; any other realm's address stays with the vessel's road.
  if (read.lar.owner !== null && read.lar.owner !== HERM_WIKI_SLUG) return null;
  const word = read.lar.slug ?? read.lar.owner;
  if (word === null) return null;
  const { root, fragment } = read.lar;
  if (root === "" && fragment === null) return { word, title: "" };
  if (root === "" && fragment !== null && !fragment.startsWith("/")) {
    try { return { word, title: decodeURIComponent(fragment) }; } catch { return null; }
  }
  return { word, title: titleOfLar(read.lar) };
}

/**
 * Whether a title names a place other than here: a realm, a speaker or a wiki word leads it (`lar://camp/…`, `herm:lar:///…`), or it
 * spells such an address wrongly. An ordinary title, a bare word and `lar:///…` all read here.
 */
export function namesPlace(title: string): boolean {
  if (!title.includes("lar://")) return false;
  const read = readQualifiedLar(title);
  if (!read.ok) return read.refusal !== "not-lar" && !title.trim().startsWith("lar:///");
  return read.lar.owner !== null || read.lar.who !== null || read.lar.slug !== null;
}
