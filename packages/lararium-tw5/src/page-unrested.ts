/**
 * page-unrested — WHAT NO STORAGE TOOK YET, said on the page that wrote it, before its person closes it.
 *
 * One volatile tiddler, `$:/temp/lares/unrested`, stands while a change of this page rests nowhere, or while the browser's own worker keeps
 * sealed words its storage refused. The board, the corner mark and the unload warning all read it; it leaves once everything rests.
 *
 *   list    the titles this page wrote that no storage took
 *   waits   those among them the worker keeps sealed: they outlive this page while another tab of the house stands
 *   files   how many sealed files wait in the worker, a locked face's among them; a page that came later hears this number and no title
 *   cause   `no-room` where the storage stands full, else `refused`
 *   text    the sentence for the person
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/page-island
 */
import { noRoom } from "@lararium/mesh/document-backend";
import type { IslandContext } from "./island-context.js";
import { UNSAVED_HAND_ALERTS, UNSAVED_HAND_KIND } from "./island-adaptor.js";

export const UNRESTED_TITLE = "$:/temp/lares/unrested";
/** The verb the vessel tells a page by how many sealed files wait in its worker. */
export const UNRESTED_VERB = "unrested-state";

interface UnrestedHand { readonly title: string; readonly why: string; readonly waits: boolean }

/** The tiddler's fields for these refused titles and this many sealed files; null where everything rests. */
export function unrestedFields(hands: readonly UnrestedHand[], files: number, listed: (titles: readonly string[]) => string): Record<string, string> | null {
  if (hands.length === 0 && files === 0) return null;
  const titles = hands.map(({ title }) => title), full = titles.length === 0 || hands.some(({ why }) => noRoom(why));
  const names = titles.slice(0, 12).map((title) => `<$text text="""${title}"""/>`).join(", ") + (titles.length > 12 ? `, and ${titles.length - 12} more` : "");
  const said = titles.length === 0
    ? "Words written here before still wait for room on this device, sealed. Free some space and they get saved. Keep a tab of this house open until then: closing the last one loses them."
    : `${full ? "This device has no room left" : "This device's storage refused a save"}, so ${titles.length === 1 ? "one change waits" : `${titles.length} changes wait`} to be saved: ${names}. ${full ? "Free some space and come back to this page, and they get saved" : "The next change tries again"}. Keep this page open until then: closing it can lose them.`;
  return {
    title: UNRESTED_TITLE, list: listed(titles), waits: listed(hands.filter(({ waits }) => waits).map(({ title }) => title)),
    files: String(files), cause: full ? "no-room" : "refused", text: said,
  };
}

/** Stand the tiddler in this page's wiki. Answers the hand the vessel's word arrives by. */
export function seatUnrested(ctx: Pick<IslandContext, "tw5" | "owedTitles" | "titlesRested">): (files: number) => void {
  const { $tw } = ctx.tw5, wiki = $tw.wiki;
  let files = 0, stood = "";
  const paint = (): void => {
    const hands = wiki.filterTiddlers(`[all[tiddlers]field:alert-kind[${UNSAVED_HAND_KIND}]]`).map((alert): UnrestedHand => {
      const fields = wiki.getTiddler(alert)!.fields as Record<string, unknown>;
      return { title: String(fields["hand-title"]), why: String(fields["error"]), waits: fields["alert-waits"] === "yes" };
    });
    const fields = unrestedFields(hands, files, (titles) => $tw.utils.stringifyList([...titles])), now = fields === null ? "" : JSON.stringify(fields);
    if (now === stood) return;
    stood = now;
    if (fields === null) wiki.deleteTiddler(UNRESTED_TITLE); else ctx.tw5.setTiddler(fields as never);
  };
  wiki.addEventListener("change", (changes: Record<string, unknown>) => { if (Object.keys(changes).some((title) => title.startsWith(UNSAVED_HAND_ALERTS))) paint(); });
  // A person frees room in another window and comes back: the page tries again what it still owes.
  const again = (): void => { const owed = ctx.owedTitles?.() ?? []; if (owed.length > 0) void ctx.titlesRested?.(owed); };
  (globalThis as { addEventListener?: (type: string, hear: () => void) => void }).addEventListener?.("focus", again);
  return (count) => { files = count; paint(); };
}
