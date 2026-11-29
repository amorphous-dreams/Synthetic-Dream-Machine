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
 * the module writes nothing at all. It runs on every island alike, browser and node: the same carry on every vessel.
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

/** The pairs the face layout carries: TW5's title, the face's, and the field each pair's value rides. */
export const FACE_PAIRS: ReadonlyArray<readonly [local: string, face: string, field: "list" | "text"]> = [
  ["$:/StoryList", FACE_STORY_TITLE, "list"],
  ["$:/HistoryList", FACE_HISTORY_TITLE, "text"],
];

const valueOf = (wiki: BridgeWiki, title: string, field: string): string => {
  const v = wiki.getTiddler(title)?.fields[field];
  return Array.isArray(v) ? v.map(String).join("\u0000") : typeof v === "string" ? v : "";
};

/** One carry over a change batch: what lands where (pure over the wiki, so a test reads it without events). */
export function carryFaceStory(wiki: BridgeWiki, changed: ReadonlySet<string>): void {
  if (wiki.getTiddlerText("$:/layout") !== FACE_LAYOUT_TITLE) return;
  const switched = changed.has("$:/layout");
  for (const [local, face, field] of FACE_PAIRS) {
    const from = switched || changed.has(face) ? face : changed.has(local) ? local : null;
    if (from === null) continue;
    const to = from === face ? local : face;
    if (from === face && wiki.getTiddler(face) === undefined) continue;   // no face story yet: the first local act seeds it
    if (valueOf(wiki, from, field) === valueOf(wiki, to, field)) continue;
    const value = wiki.getTiddler(from)?.fields[field];
    wiki.addTiddler({ title: to, text: "", [field]: value ?? "", ...(field === "text" ? { type: "application/json" } : {}) });
  }
}

export function startup(): void {
  const wiki = ($tw as unknown as { wiki: BridgeWiki }).wiki;
  carryFaceStory(wiki, new Set(["$:/layout"]));
  wiki.addEventListener("change", (changes) => { carryFaceStory(wiki, new Set(Object.keys(changes))); });
}

declare const $tw: unknown;
