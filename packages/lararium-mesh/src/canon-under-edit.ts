/**
 * canon-under-edit — CANON MOVES, AND AN EDIT OF ONE OF ITS PAGES MEETS IT (lar:///ha.ka.ba/memory/rulings/canon-edits-rest-in-the-herm).
 *
 * An edit of a canon page rests in a working layer, over the canon the floor holds. The edit carries the canon words it began from
 * (`meta.canonWords`), beside the mark that names them (`meta.overrideBase`): a superseded floor's pages leave the store, and a phone
 * holds no git, so the page itself is the one place every vessel can open them. When canon moves, base, edit and new canon meet
 * (`floorMerge`): edits of different fields and different lines both stand, and one line worded twice shows canon with the edit's
 * words in a draft beside it. An edit canon now carries whole leaves.
 *
 * AN EDIT THAT CAME WITHOUT ITS WORDS (off a disk that kept the mark alone): where its mark names the canon standing now, the words get written in; where the mark names another
 * canon, every differing field stands in the draft, never guessed; where it carries no mark, it waits as it stands
 * (`listBaseUnknown` names it for a person).
 */
import { carrierHashOf } from "./carrier-form.js";
import { FLOOR_ADOPT_ORIGIN, floorDraftOf, floorMerge } from "./floor-overlay.js";
import { floorEntryOf } from "./floor-manifest.js";
import { canonText, floorPlainForm } from "./floor-envelope.js";
import { OVERRIDE_BASE_META, basesEqual, overrideBaseOf } from "./override-base.js";
import type { FloorBag } from "./floor-bag.js";
import type { LarTiddlerRecord, LarTiddlerStore } from "./tiddler-store.js";
import { headsEqual } from "./wiki-recipe.js";

/** The `meta` key an edit carries its canon words under: the plain form of the record it began from, as one text. */
export const CANON_WORDS_META = "canonWords";

/** The marks a fork of `canon` carries: the words it began from, and their identity. Every save road writes them in the edit's own change. */
export const forkMarks = (title: string, canon: LarTiddlerRecord): Record<string, string> =>
  ({ [OVERRIDE_BASE_META]: carrierHashOf(canon.tiddler), [CANON_WORDS_META]: wordsOf(title, canon) });

/** The canon words of `record`, as one text. */
const wordsOf = (title: string, record: LarTiddlerRecord): string => canonText((floorPlainForm(floorEntryOf(title, record)!) as { tiddler: unknown }).tiddler);

/** The canon record an edit began from, off its own envelope; null where it carries none, or carries words its mark does not name. */
export function canonWordsOf(record: LarTiddlerRecord): LarTiddlerRecord | null {
  const words = record.meta?.[CANON_WORDS_META];
  if (typeof words !== "string") return null;
  try {
    const held = { tiddler: JSON.parse(words) as LarTiddlerRecord["tiddler"] };
    return basesEqual(carrierHashOf(held.tiddler), overrideBaseOf(record)) ? held : null;
  } catch { return null; }
}

/** What one edit does under the canon standing now: nothing, leave, or stand as `record` with `draft` beside it. */
export type EditUnderCanon =
  | { readonly act: "rest" }
  | { readonly act: "leave"; readonly draft?: LarTiddlerRecord }
  | { readonly act: "stand"; readonly record: LarTiddlerRecord; readonly draft?: LarTiddlerRecord };

/** THE ONE DECISION, pure: `edit` meets `canon` (null where canon carries the page no more: the edit stands on its own). */
export function editUnderCanon(title: string, edit: LarTiddlerRecord, canon: LarTiddlerRecord | null): EditUnderCanon {
  const marked = (tiddler: unknown, base: string | null, words: string | null): LarTiddlerRecord =>
    ({ tiddler: tiddler as LarTiddlerRecord["tiddler"], meta: { ...(edit.meta ?? {}), [OVERRIDE_BASE_META]: base, [CANON_WORDS_META]: words } });
  const base = overrideBaseOf(edit);
  if (canon === null) return base === null ? { act: "rest" } : { act: "stand", record: marked(edit.tiddler, null, null) };
  const now = carrierHashOf(canon.tiddler);
  if (basesEqual(carrierHashOf(edit.tiddler), now)) return { act: "leave" };
  if (base === null) return { act: "rest" };
  const held = canonWordsOf(edit);
  if (basesEqual(base, now)) return held ? { act: "rest" } : { act: "stand", record: marked(edit.tiddler, now, wordsOf(title, canon)) };
  const merge = floorMerge(title, held, edit, canon);
  const draft = merge.conflicts.length > 0 ? { draft: floorDraftOf(title, merge) } : {};
  return merge.settlesToTheirs ? { act: "leave", ...draft } : { act: "stand", record: marked(merge.merged, now, wordsOf(title, canon)), ...draft };
}

/** Whether two drafts of one page say the same words. */
const sameWords = (a: LarTiddlerRecord, b: LarTiddlerRecord): boolean => wordsOf(a.tiddler.title, a) === wordsOf(b.tiddler.title, b);

/** What the watch over one working layer reads. */
export interface CanonUnderEditPorts {
  /** The canon bag whose index names a title, or null; one whose bytes still travel answers `has` false, and its edit waits. */
  readonly bagFor: (title: string) => FloorBag | null;
  /** Whether a layer between this one and the floor holds the title: the edit began from that record, and the floor's says nothing of it. */
  readonly heldBetween?: (title: string) => boolean;
  /** The titles each canon move touched. */
  readonly canonMoved: (fn: (titles: readonly string[]) => void) => () => void;
}

/** One pass over `titles` (absent: every live one). False where the layer moved under the pass: nothing landed, ask again. */
export async function settleEditsUnderCanon(layer: LarTiddlerStore, ports: Omit<CanonUnderEditPorts, "canonMoved">, titles?: readonly string[]): Promise<boolean> {
  const heads = layer.headsNow?.() ?? null;
  const puts: LarTiddlerRecord[] = [], leaves: string[] = [];
  for (const title of titles ?? await layer.listVisible()) {
    const edit = await layer.get(title);
    if (!edit || edit.meta?.deleted === true || ports.heldBetween?.(title)) continue;
    const bag = ports.bagFor(title);
    if (bag !== null && !bag.has(title)) continue;
    const does = editUnderCanon(title, edit, bag?.read(title) ?? null);
    if (does.act === "rest") continue;
    // A DRAFT A PERSON HAS NOT SETTLED KEEPS ITS WORDS: one draft stands per page, so an edit that would stand other words in it waits.
    const standing = does.draft ? await layer.get(does.draft.tiddler.title) : null;
    if (does.draft && standing && standing.meta?.deleted !== true && !sameWords(standing, does.draft)) continue;
    if (does.draft) puts.push(does.draft);
    if (does.act === "leave") leaves.push(title); else puts.push(does.record);
  }
  if (puts.length === 0 && leaves.length === 0) return true;
  if (!layer.writeFamily) throw new Error("canon-under-edit: a working layer writes an edit and its draft in one change, and this one writes no family");
  let moved = false;
  const guard = (): void => { if (heads !== null && !headsEqual(layer.headsNow?.() ?? [], heads)) { moved = true; throw new Error("the layer moved under the pass"); } };
  try { await layer.writeFamily(puts, [], FLOOR_ADOPT_ORIGIN, { ...(leaves.length > 0 ? { retracts: leaves } : {}), guard }); }
  catch (error) { if (!moved) throw error; }
  return !moved;
}

/** Keep one working layer settled under canon: a whole pass now, then each title an edit or a canon move names. Returns the disarm. */
export function watchEditsUnderCanon(layer: LarTiddlerStore, ports: CanonUnderEditPorts, onFault?: (error: unknown) => void): () => void {
  let running = false, whole = true;
  const named = new Set<string>();
  const drain = async (): Promise<void> => {
    if (running) return;
    running = true;
    try {
      while (whole || named.size > 0) {
        const titles = whole ? undefined : [...named];
        whole = false;
        named.clear();
        if (await settleEditsUnderCanon(layer, ports, titles)) continue;
        if (titles) for (const title of titles) named.add(title); else whole = true;
      }
    } catch (error) { onFault?.(error); } finally { running = false; }
  };
  const hear = (titles: readonly string[]): void => { for (const title of titles) named.add(title); void drain(); };
  // A page that leaves may name the draft an edit waits on, so every edit gets read again.
  const offLayer = layer.subscribe((change) => { if (change.record !== null) hear([change.title]); else { whole = true; void drain(); } });
  const offCanon = ports.canonMoved(hear);
  void drain();
  return () => { offLayer(); offCanon(); };
}
