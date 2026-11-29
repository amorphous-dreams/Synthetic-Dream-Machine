/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/face-story-bridge
type: application/javascript
module-type: startup
\*/
/**
 * face-story-bridge — under the face layout, TW5's own story titles and the face's stand as one river (the two-layout model,
 * lar:///ha.ka.ba/kahua/memory/research/storylist-projects-as-shared-record).
 *
 * TW5's core names `$:/StoryList` and `$:/HistoryList` directly in a dozen places the face layout's navigator never reaches:
 * the keyboard shortcuts (new tiddler, journal, image, advanced search, control panel) each wrap their own navigator, and the
 * drafts bar and page controls read the list by title. Rather than shadow each core tiddler (drift at every TW5 release), this
 * module carries the two pairs together while `$:/layout` names the face layout: a change to the face's title (a sibling vessel's
 * open, riding the CRDT) lands on TW5's, and a change to TW5's (any core act on this vessel) lands on the face's. A batch that
 * moves both reads the face's as the incoming truth. Equal values write nothing, so the carry never loops. Under the local layout
 * the module carries nothing. It runs on every island alike, browser and node: the same carry on every vessel.
 *
 * THE PARK (operator, 2026-11-28: "maybe swapping layout stores a storyline snapshot somewhere, so switching back becomes pono"):
 * `$:/StoryList` stands as the one live river, and the layout switch swaps which river it holds. Into the face layout, the local
 * river parks in this island's temp layer (`$:/temp/lares/story/local`, never mirrored, never synced) and the face's river comes
 * live; back out, the face's river needs no park (the carry kept it current and the CRDT holds it), and the parked local river
 * comes live again. `$:/layout` itself never syncs: each vessel joins or leaves the face's river on its own switch.
 */
import { FACE_HISTORY_TITLE, FACE_LAYOUT_TITLE, FACE_STORY_TITLE } from "@lararium/mesh/face-story";

export const name = "face-story-bridge";
export const after = ["startup"];
export const synchronous = true;

interface BridgeWiki {
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  getTiddlerText(title: string, fallback?: string): string | null | undefined;
  addTiddler(fields: Record<string, unknown>): void;
  addEventListener(type: "change", listener: (changes: Record<string, unknown>) => void): void;
}

/** The pairs the face layout carries: TW5's live title, the face's, the island park for the local river, and the field each rides. */
export const FACE_PAIRS: ReadonlyArray<readonly [live: string, face: string, park: string, field: "list" | "text"]> = [
  ["$:/StoryList", FACE_STORY_TITLE, "$:/temp/lares/story/local", "list"],
  ["$:/HistoryList", FACE_HISTORY_TITLE, "$:/temp/lares/history/local", "text"],
];

const valueOf = (wiki: BridgeWiki, title: string, field: string): string => {
  const v = wiki.getTiddler(title)?.fields[field];
  return Array.isArray(v) ? v.map(String).join("\u0000") : typeof v === "string" ? v : "";
};

const copy = (wiki: BridgeWiki, from: string, to: string, field: "list" | "text"): void => {
  if (wiki.getTiddler(from) === undefined || valueOf(wiki, from, field) === valueOf(wiki, to, field)) return;
  const value = wiki.getTiddler(from)?.fields[field];
  wiki.addTiddler({ title: to, text: "", [field]: value ?? "", ...(field === "text" ? { type: "application/json" } : {}) });
};

/**
 * One carry over a change batch (pure over the wiki, so a test reads it without events). `prior` names the layout this island
 * wore before the batch (null at boot: nothing parks, the first snapshot already chose the river); it answers the layout it now wears.
 */
export function carryFaceStory(wiki: BridgeWiki, changed: ReadonlySet<string>, prior: string | null = null): string {
  const layout = wiki.getTiddlerText("$:/layout") ?? "";
  const face = layout === FACE_LAYOUT_TITLE;
  const switched = changed.has("$:/layout") && prior !== null && (prior === FACE_LAYOUT_TITLE) !== face;
  for (const [live, faceTitle, park, field] of FACE_PAIRS) {
    if (switched && face) { copy(wiki, live, park, field); copy(wiki, faceTitle, live, field); continue; }   // in: park, then go live
    if (switched) { copy(wiki, park, live, field); continue; }                                              // out: the parked river returns
    if (!face) continue;
    if (changed.has("$:/layout") || changed.has(faceTitle)) copy(wiki, faceTitle, live, field);   // no face story yet: the first local act seeds it
    else if (changed.has(live)) copy(wiki, live, faceTitle, field);
  }
  return layout;
}

export function startup(): void {
  const wiki = ($tw as unknown as { wiki: BridgeWiki }).wiki;
  let worn = carryFaceStory(wiki, new Set(["$:/layout"]));
  wiki.addEventListener("change", (changes) => { worn = carryFaceStory(wiki, new Set(Object.keys(changes)), worn); });
}

declare const $tw: unknown;
