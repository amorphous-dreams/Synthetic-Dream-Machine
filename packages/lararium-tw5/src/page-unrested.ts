/**
 * page-unrested — WHAT NO STORAGE TOOK YET, said on the page that wrote it, before its person closes it.
 *
 * One volatile tiddler, `$:/temp/lares/unrested`, stands while a change of this page rests nowhere, or while the browser holds sealed files
 * its database refused. The board, the corner mark and the unload warning all read it; it leaves once everything rests.
 *
 *   list    the titles this page wrote that the database did not take
 *   waits   those among them the house holds sealed; `text` says where
 *   files   how many sealed files wait in this browser, a locked face's among them; a page that came later hears this number and no title
 *   cause   `memory-only` where no storage took them and they live as long as the house stands open, `no-room` where the database stands
 *           full and the sealed files rest beside it, else `refused`
 *   text    the sentence for the person, with no title in it: a title is anybody's words, so whoever draws this reads `list`
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/page-island
 */
import { noRoom } from "@lararium/mesh/document-backend";
import type { IslandContext } from "./island-context.js";
import { HOUSE_CLOSED, UNSAVED_HAND_ALERTS, UNSAVED_HAND_KIND } from "./island-adaptor.js";

export const UNRESTED_TITLE = "$:/temp/lares/unrested";
/** The verb a vessel tells its pages by what waits (`SealedHere`). */
export const UNRESTED_VERB = "unrested-state";

interface UnrestedHand { readonly title: string; readonly why: string; readonly waits: boolean }

/** The vessel's word: how many sealed files wait, and where (`hive-waits` `hiveWaitsRest`). */
export interface SealedHere { readonly files: number; readonly rest: "kept" | "memory" | "asking" }

/** The tiddler's fields for these refused titles and these sealed files; null where everything rests. */
export function unrestedFields(hands: readonly UnrestedHand[], sealed: SealedHere, listed: (titles: readonly string[]) => string): Record<string, string> | null {
  const { files, rest } = sealed;
  if (hands.length === 0 && files === 0) return null;
  const titles = hands.map(({ title }) => title), full = titles.length === 0 || hands.some(({ why }) => noRoom(why));
  const memory = files > 0 && rest === "memory", kept = files > 0 && rest === "kept" && hands.every(({ waits }) => waits);
  const closed = files === 0 && hands.every(({ why }) => why.includes(HOUSE_CLOSED));
  const what = titles.length === 0 ? "Words written here before still wait for room on this device."
    : `${closed ? "The house closed this page's wiki" : full ? "This device has no room left" : "This device's storage refused a save"}, so ${titles.length === 1 ? "one change waits" : `${titles.length} changes wait`} to be saved.`;
  const then = memory ? "Nothing on this device could take them, so they live only while the house stays open here: closing its page loses them. Free some space, then come back to this page."
    : kept ? "This browser holds them sealed meanwhile, and you find them here again once you unlock. Free some space, and they get saved."
    : closed ? "Keep this page open: the house takes them once it stands here again, and closing the page can lose them."
    : full ? "Free some space and come back to this page, and they get saved. Keep this page open until then: closing it can lose them."
    : "The next change tries again. Keep this page open until then: closing it can lose them.";
  return {
    title: UNRESTED_TITLE, list: listed(titles), waits: listed(hands.filter(({ waits }) => waits).map(({ title }) => title)),
    files: String(files), cause: memory ? "memory-only" : full ? "no-room" : "refused", text: `${what} ${then}`,
  };
}

/** Stand the tiddler in this page's wiki. Answers the hand the vessel's word arrives by. */
export function seatUnrested(ctx: Pick<IslandContext, "tw5" | "owedTitles" | "titlesRested">): (sealed: SealedHere) => void {
  const { $tw } = ctx.tw5, wiki = $tw.wiki;
  let sealed: SealedHere = { files: 0, rest: "kept" }, stood = "";
  const paint = (): void => {
    const hands = wiki.filterTiddlers(`[all[tiddlers]field:alert-kind[${UNSAVED_HAND_KIND}]]`).map((alert): UnrestedHand => {
      const fields = wiki.getTiddler(alert)!.fields as Record<string, unknown>;
      return { title: String(fields["hand-title"]), why: String(fields["error"]), waits: fields["alert-waits"] === "yes" };
    });
    const fields = unrestedFields(hands, sealed, (titles) => $tw.utils.stringifyList([...titles])), now = fields === null ? "" : JSON.stringify(fields);
    if (now === stood) return;
    stood = now;
    if (fields === null) wiki.deleteTiddler(UNRESTED_TITLE); else ctx.tw5.setTiddler(fields as never);
  };
  wiki.addEventListener("change", (changes: Record<string, unknown>) => { if (Object.keys(changes).some((title) => title.startsWith(UNSAVED_HAND_ALERTS))) paint(); });
  // A person frees room in another window and comes back: the page tries again what it still owes.
  const again = (): void => { const owed = ctx.owedTitles?.() ?? []; if (owed.length > 0) void ctx.titlesRested?.(owed); };
  (globalThis as { addEventListener?: (type: string, hear: () => void) => void }).addEventListener?.("focus", again);
  return (said) => { sealed = said; paint(); };
}
