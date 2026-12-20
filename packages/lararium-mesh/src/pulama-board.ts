/**
 * pulama-board — THE LEI BOARD CROSSES AS A CAUSE, IN HOUSE TERMS (lar:///ha.ka.ba/shrine/sprite/pulama#/kulana;
 * lar:///ha.ka.ba/memory/forge/causes-cross-derivations-stay). A lei rests in the vessel's sealed custody (`hand-store-tiddlers`),
 * and no wiki reads custody; so each lei act (a kui, an unstring, a restring, a hand record landed from the pūlama) lands ONE board
 * record per face in the herm wiki's state layer, replaced whole: the face's live lei, each one line, keyed by a hash of its face,
 * rite, branch and tip, so no cid, signature or key byte crosses. Kilo's `pulama` pass (`@lararium/tw5` `pulama-pass.ts`) derives
 * Pūlama's view of each live lei from it.
 *
 * Yin by construction: the board never accrues. The next lei act on the face replaces it whole; a lei that unstrings or spends its
 * returns leaves the next board, and that leaving burns its view. A raise clears the state layer; the views re-derive from the
 * next board (owed: the vessel's boot feeds the board once, so a raise re-derives at once).
 */
import { sha256HexSync } from "./crypto.js";

/** Where a face's board rests in the herm: `<root>h<face>`, state layer (never CRDT-synced). */
export const PULAMA_BOARD = "$:/state/lares/pulama/board/";
/** The giver a board names: the face's hand, by way of the vessel's ward or the pūlama's hand door. */
export type LeiGiver = "hand" | "pulama";

/** One lei line as `lei-show` answers it (`data.leis[]`). */
export interface LeiShowLine {
  readonly rite: string;
  readonly branch: string;
  readonly lei?: { readonly standing?: boolean; readonly reach?: string; readonly returnsLeft?: number | null; readonly after?: string | null } | undefined;
}

/** A live lei in house terms: no cid, no head, no signature. `left` reads null for a standing grant, which counts nothing. */
export interface LeiBoardLine { readonly key: string; readonly rite: string; readonly branch: string; readonly reach: string; readonly left: number | null }

/** The key a live lei rides under: its face, rite, branch and tip, hashed, so the tip's cid never crosses. Pure. */
export const leiKey = (face: number, rite: string, branch: string, tip: string): string => sha256HexSync(`h${face}\n${rite}\n${branch}\n${tip}`).slice(0, 16);

/** The live lei of a face, from the `lei-show` board: a line whose lei stands, names its tip and holds a return. Pure. */
export function leiBoardLines(face: number, leis: readonly LeiShowLine[]): LeiBoardLine[] {
  const out: LeiBoardLine[] = [];
  for (const line of leis) {
    const lei = line.lei;
    if (!lei?.standing || typeof lei.after !== "string" || lei.after === "") continue;
    const standing = lei.reach === "standing";
    const left = standing ? null : typeof lei.returnsLeft === "number" ? lei.returnsLeft : 0;
    if (left !== null && left < 1) continue;
    // a branch with whitespace cannot ride a line; git names none
    if (/\s/.test(line.rite) || /\s/.test(line.branch)) continue;
    out.push({ key: leiKey(face, line.rite, line.branch, lei.after), rite: line.rite, branch: line.branch, reach: standing ? "standing" : lei.reach === "head" ? "head" : "wide", left });
  }
  return out.sort((a, b) => a.key.localeCompare(b.key));
}

/** A board's text: one `<key> <rite> <branch> <reach> <left>` line per live lei (`-` for a standing grant's left). Pure. */
export const boardText = (lines: readonly LeiBoardLine[]): string => lines.map((l) => `${l.key} ${l.rite} ${l.branch} ${l.reach} ${l.left ?? "-"}`).join("\n");

/** Read a board's text back into lines; a line that does not form reads as absent. Pure. */
export function boardLinesOf(text: string | undefined): LeiBoardLine[] {
  const out: LeiBoardLine[] = [];
  for (const raw of (text ?? "").split("\n")) {
    const [key, rite, branch, reach, left, ...rest] = raw.trim().split(/\s+/);
    if (rest.length > 0 || !key || !/^[0-9a-f]{16}$/.test(key) || !rite || !branch || (reach !== "wide" && reach !== "head" && reach !== "standing")) continue;
    if (reach === "standing") { if (left === "-") out.push({ key, rite, branch, reach, left: null }); continue; }
    const n = Number(left);
    if (!Number.isSafeInteger(n) || n < 1) continue;
    out.push({ key, rite, branch, reach, left: n });
  }
  return out;
}

/**
 * The `tiddler-put` one lei act rides into the herm wiki: the face's whole board, naming the act that moved it (`caused-by`), its
 * giver, and its kairos (the next lei act replaces it). Pure.
 */
export function leiBoardVerb(face: number, leis: readonly LeiShowLine[], act: string, giver: LeiGiver): { readonly verb: "tiddler-put"; readonly args: Record<string, string>; readonly requestedBy: string } {
  const lines = leiBoardLines(face, leis);
  return {
    verb: "tiddler-put",
    args: {
      title: `${PULAMA_BOARD}h${face}`, face: String(face), "caused-by": act, giver, lent: String(lines.length),
      kairos: "lei-act", yin: "the next lei act on this face replaces this board whole; a raise clears it",
      text: boardText(lines),
    },
    requestedBy: "pulama",
  };
}
