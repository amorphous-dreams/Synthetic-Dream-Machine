/**
 * pulama-pass: PŪLAMA HEARS THE LEI (lar:///ha.ka.ba/shrine/sprite/pulama#/kulana), one of kilo's ports, waking where the wiki's kilo
 * pointer names the `pulama` pass (the herm's). The vessel's lei acts land one board per face (`@lararium/mesh/pulama-board`, the
 * cause); this pass derives Pūlama's view of each live lei from it: ONE state record per strung lei, carrying the one msg shape
 * (lar:///ha.ka.ba/memory/rulings/one-msg-shape) and its giver, overwritten in place, never one per act.
 *
 * Yin by construction, at kairos (the operator's steer, 2026-12-16): a view names its kairos (`lei-unstrings`), and the pass burns
 * it the moment no board names its key: an unstring, a lei whose returns ran out, or a board that left. A raise clears the state
 * layer, and the views re-derive from the next board. No agent burns a view; the pass writes nothing where nothing moved.
 *
 * Custody never enters: a view speaks of a lei in house terms (face, rite, branch, reach, returns left, lit/lent), keyed by a hash.
 */
import { faceWho } from "@lararium/mesh/face-who";
import { boardLinesOf, PULAMA_BOARD } from "@lararium/mesh/pulama-board";
import { KILO_POINTER, passesOf } from "./kilo-place.js";

export { PULAMA_BOARD } from "@lararium/mesh/pulama-board";
/** The pass word a kilo pointer names to wake Pūlama. */
export const PULAMA_PASS = "pulama";
/** Pūlama's view of a live lei: `<root><key>`, state layer (derived, re-derivable, never CRDT-synced). */
export const PULAMA_LEI = "$:/state/lares/pulama/lei/";
/** Pūlama's shrine: the view's msg-to. */
export const PULAMA_SHRINE = "lar:///ha.ka.ba/shrine/sprite/pulama";
/** Who strings a lei: the pūlama keeper's hand, across the place boundary. */
export const PULAMA_HAND = "lar:///ha.ka.ba/lararium/hand/pulama";
/** Where the hand that answers (an unstring) stands. */
export const PULAMA_PLACE = "pulama-keeper";
/** The kairos whose arrival burns a view. */
export const LEI_KAIROS = "lei-unstrings";

type Fields = Readonly<Record<string, string>>;

export interface PulamaWiki {
  get(title: string): Fields | undefined;
  put(fields: Fields): void;
  remove(title: string): void;
  titles(prefix: string): string[];
}

/** Whether the wiki's own kilo pointer wakes the pulama pass. */
export const pulamaWakes = (wiki: Pick<PulamaWiki, "get">): boolean => passesOf(wiki.get(KILO_POINTER)).has(PULAMA_PASS);

/** The views every board calls for, by title. Pure. */
export function leiViews(wiki: Pick<PulamaWiki, "get" | "titles">): Map<string, Record<string, string>> {
  const want = new Map<string, Record<string, string>>();
  for (const board of wiki.titles(PULAMA_BOARD)) {
    const f = wiki.get(board);
    const face = (f?.["face"] ?? board.slice(PULAMA_BOARD.length).replace(/^h/, "")).trim();
    const giver = (f?.["giver"] ?? "").trim() || "hand";
    for (const line of boardLinesOf(f?.["text"])) {
      const title = `${PULAMA_LEI}${line.key}`;
      want.set(title, {
        title, state: "lent", face, rite: line.rite, branch: line.branch, reach: line.reach, "returns-left": line.left === null ? "standing" : String(line.left), giver,
        "msg-from": PULAMA_HAND, "msg-to": PULAMA_SHRINE, "caused-by": `h${face}/${line.rite}/${line.branch}@${line.key}`,
        listenable: "lei-strung", subscribable: "unstring", place: PULAMA_PLACE,
        kairos: LEI_KAIROS, yin: "the pulama pass burns this view when its lei leaves the board (unstrung, spent, or the board gone)",
        text: `Pūlama lends ${faceWho(Number(face))} a ${line.reach} ${line.rite} lei on ${line.branch}: ${line.left === null ? "it stands until a hand unstrings it" : `${line.left} return${line.left === 1 ? "" : "s"} left`}.`,
      });
    }
  }
  return want;
}

/** One pass: every live lei's view stands as its board names it, and every view no board names burns. Idempotent. */
export function pulamaPass(wiki: PulamaWiki): string[] {
  const want = leiViews(wiki);
  for (const [title, fields] of want) {
    const was = wiki.get(title);
    // the giver a view first heard stays: a later act on the face names its own giver, never this lei's
    const keep = was?.["giver"] ? { ...fields, giver: was["giver"] } : fields;
    if (was && Object.entries(keep).every(([k, v]) => was[k] === v)) continue;
    wiki.put(keep);
  }
  for (const title of wiki.titles(PULAMA_LEI)) if (!want.has(title)) wiki.remove(title);
  return [...want.keys()];
}
