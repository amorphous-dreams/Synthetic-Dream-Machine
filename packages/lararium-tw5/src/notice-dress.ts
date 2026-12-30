/**
 * notice-dress — A NOTICE WEARS A TIDDLER. A module that raises a notice lays facts in fields (its kind, a page, a layer, a list); the
 * words, links and buttons a person reads live in one tiddler a kind, `lar:///ha.ka.ba/lararium/tw5/ui/notice/<kind>`, which the
 * notice's text transcludes with the notice itself as the current tiddler. TiddlyWiki's own alert template draws that text, so the dress
 * shows on the core's rail and on the house's board alike, and a person who knows TiddlyWiki finds the wording, restyles it or
 * overrides it like any shadow tiddler.
 *
 * Meme: lar:///ha.ka.ba/course/a-notice-wears-a-tiddler-not-a-string
 */
export const NOTICE_DRESS_PREFIX = "lar:///ha.ka.ba/lararium/tw5/ui/notice/";

/** The text a notice of `kind` carries: one transclusion of that kind's dress tiddler, the notice staying the current tiddler. */
export const dressOf = (kind: string): string => `{{||${NOTICE_DRESS_PREFIX}${kind}}}`;
