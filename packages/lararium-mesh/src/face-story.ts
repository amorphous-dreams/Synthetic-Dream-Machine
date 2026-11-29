/**
 * face-story — the two story-river layouts and the titles each one names.
 *
 * The operator (2026-11-28): "make 2 pageTemplates with different story-river-setups, so the operator can choose mode by page
 * layout switch and the storylist tiddler titles for each mode can remain distinct." So the mode lives in the layout a vessel
 * picks (`$:/layout`, which rests local: each vessel picks its own), and each mode's titles hold ONE fixed placement:
 *
 *   LOCAL layout   TW5's own page template. Its navigator binds `$:/StoryList` and `$:/HistoryList`, which rest in the island's
 *                  own temp layer on whatever vessel holds it (browser glass, node page, kinds to come): no mirror, no CRDT.
 *   FACE layout    `lar:///ha.ka.ba/lararium/tw5/layout/face`, TW5's own page template transcluded whole: its river still reads
 *                  `$:/StoryList`, and the face-story-bridge startup carries that live river to and from the titles below,
 *                  which rest in the face's personal layer and ride its CRDT across every vessel of the face: a Lares that
 *                  writes the face story through the door opens tiddlers in every face-layout river. Switching in parks the
 *                  local river on the island; switching out returns it.
 *
 * THE MERGE: the story's `list` takes MEMBERS grain (`merge-grain.ts`, pono lar:///ha.ka.ba/lares/api/pono/merge-grain): each open
 * and each close rides as an edit of an Automerge list, so two vessels that move the river at once both land, and the read door
 * reads a member both opened once. The history stays one register (last writer wins at the field). Neither surfaces a parallel
 * draft (`mergesAsRegister`): a member merge leaves no losing value, and a history names no edit worth keeping.
 *
 * Imports nothing: lar-kind (the cascade's personal set), the draft surfacing and the record port read this one spelling.
 */

/** The face layout's story river. */
export const FACE_STORY_TITLE = "$:/lares/story/face";
/** The face layout's navigation history. */
export const FACE_HISTORY_TITLE = "$:/lares/history/face";
export const FACE_STORY_TITLES: readonly string[] = [FACE_STORY_TITLE, FACE_HISTORY_TITLE];
/** The face layout (a `$:/tags/Layout` tiddler): `$:/layout` naming it puts this vessel's river on the face story. */
export const FACE_LAYOUT_TITLE = "lar:///ha.ka.ba/lararium/tw5/layout/face";

/** Whether concurrent values on a title merge as a quiet register, surfacing no parallel draft: the face story and history. */
export function mergesAsRegister(title: string): boolean {
  return FACE_STORY_TITLES.includes(title);
}
