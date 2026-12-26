/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/raise-halves
type: application/javascript
module-type: library
\*/
/**
 * raise-halves: A RAISE LANDS ONCE EVERY FACE'S HALF RESTS. A rite begins one half per face before the vessel turns and lands each
 * after; this module reads which halves a hand may land, which it sets down, and which wait for their face. It decides from what the
 * rite said and what the vessel runs; the hand carries the acts.
 *
 * A half that binds an image no vessel ran lands nowhere: landing it would rest a host half over an image that never ran.
 */
import { sameRevision, shortRev } from "./raise-revision.ts";

/** One face's half, in the rite's own words. */
export interface Half { readonly tessera: string; readonly head?: string; readonly image?: string; readonly ordinal?: number; readonly face?: string }
/** What a rite's last line said (`data`), as far as the raise reads it. */
export interface RiteWord {
  readonly refusal?: string; readonly ran?: string | null; readonly begun?: boolean; readonly awaits?: string; readonly hand?: string; readonly why?: string;
  readonly owed?: unknown; readonly setDown?: unknown; readonly stale?: unknown;
}
export type Settled = { readonly ok: boolean; readonly landed: readonly string[]; readonly why: string };

const TESSERA = /^[0-9a-f]{64}$/;
const halvesIn = (list: unknown): Half[] =>
  Array.isArray(list) ? list.filter((o): o is Half => !!o && typeof (o as Half).tessera === "string" && TESSERA.test((o as Half).tessera)) : [];
const key = (o: Half): string => o.tessera.slice(0, 12);
/** A half's face as the answers name it. Pure. */
export const faceName = (o: Half): string => o.face ?? (Number.isInteger(o.ordinal) ? `h${o.ordinal}` : key(o));

/** The halves a kūkulu answer names owed at its landing (phase 8), each with a tessera; empty where it names none. Pure. */
export const owedOf = (data: RiteWord | null | undefined): Half[] => halvesIn(data?.owed);

/** One owed half's landing, and one half's set-down (which records no landing, so it names no head or image), in the rite's own words. Pure. */
const faceArg = (o: Half): string[] => (Number.isInteger(o.ordinal) ? [`face=${o.ordinal}`] : []);
export const landArgs = (o: Half): string[] => ["rite", "land", `tessera=${o.tessera}`, ...(o.head ? [`head=${o.head}`] : []), ...(o.image ? [`image=${o.image}`] : []), ...faceArg(o)];
export const abandonArgs = (o: Half): string[] => ["rite", "land", "abandon=true", `tessera=${o.tessera}`, ...faceArg(o)];

/**
 * THE HALVES NO VESSEL RAN: where the rite stopped at rite-land-differs, each owed half whose image differs from the image the
 * raised vessel runs (`data.ran`), or every owed half where the rite names no image it ran (an unknown never licenses a landing). Pure.
 */
export function unranOf(data: RiteWord | null | undefined, owed: readonly Half[] = owedOf(data)): { halves: readonly Half[]; faces: string[]; why: string } | null {
  if (data?.refusal !== "rite-land-differs") return null;
  const ran = typeof data.ran === "string" && data.ran !== "" ? data.ran : null;
  const halves = owed.filter((o) => ran === null || (o.image ?? "") !== ran);
  const first = halves[0];
  if (first === undefined) return null;
  return { halves, faces: halves.map(faceName), why: `the begun half ${faceName(first)} (tessera ${key(first)}) binds ${first.image || "no image"}, an image no vessel ran (the vessel runs ${ran ?? "an image the rite never named"}); the hand lands no half over it and begins no other rite for this head` };
}

/** The lei's own read of its debt: `standing` the halves a lit face lands, `pending` the whole debt. */
export interface Rests { readonly standing: readonly Half[]; readonly pending: readonly Half[] }
/**
 * THE HALVES A RAISE LEFT BEGUN AT ITS HEAD: `{owed}` the hand lands, or `{why}` naming what no landing takes (a read that answered
 * nothing, a face that stands shut, an image no vessel ran). A half begun at another head counts for neither. Pure.
 */
export function restingAt(rests: Rests | null, { head, ran, branch }: { head: string; ran: string | null; branch: string }): { owed: Half[]; why?: undefined } | { owed?: undefined; why: string } {
  if (rests === null) return { why: `the begun halves read unknown, so whether the raise onto ${shortRev(head)} landed reads unknown (read them: lares rite receipts rite=kukulu branch=${branch})` };
  const landable = new Map(rests.standing.map((o) => [o.tessera, o]));
  const owed: Half[] = [];
  for (const p of rests.pending) {
    if (!sameRevision(p.head, head)) continue;
    const half = landable.get(p.tessera);
    if (half === undefined) return { why: `${faceName(p)} (tessera ${key(p)}) rests begun at ${shortRev(head)} and waits for its face to stand again` };
    if (ran === null || p.image !== ran) return { why: `the begun half ${faceName(p)} (tessera ${key(p)}) binds ${p.image || "no image"}, an image no vessel ran (the vessel runs ${ran ?? "an image that reads nowhere"})` };
    owed.push(half);
  }
  return { owed };
}

/** The kūkulu refusals that name a debt the run could not resume (`setDown` names each half a lit face holds). */
export const DEBT_REFUSALS: ReadonlySet<string> = new Set(["kukulu-begun-stale", "kukulu-begun-unmatched"]);

export type Clearing = { readonly land: readonly Half[]; readonly setDown: readonly Half[]; readonly why?: undefined };
/**
 * THE CLEARING one kūkulu answer licenses (rite.abandons.by-the-lei): what the hand lands and what it sets down before it raises
 * once more. `house`: the revision the vessel stands on; `ran`: the digest it runs (null: unread). Answers null where the answer
 * names no debt the hand clears; `{why}` where it names one the hand cannot clear (a half no lit face holds, or none named at all). A
 * half lands only where its head reads as the house's and its image as the one the vessel runs; every other half sets down. Pure.
 */
export function clearingOf(data: RiteWord | null | undefined, { house = null, ran = null }: { house?: string | null; ran?: string | null } = {}): Clearing | { why: string } | null {
  const refusal = data?.refusal;
  if (refusal === undefined || !DEBT_REFUSALS.has(refusal)) {
    const unran = unranOf(data);
    return unran === null ? null : { land: [], setDown: unran.halves };
  }
  const named = halvesIn(data?.setDown), held = new Set(named.map((o) => o.tessera));
  const waiting = halvesIn(data?.stale).filter((o) => !held.has(o.tessera));
  if (waiting.length > 0) return { why: `${waiting.map((o) => `${faceName(o)} tessera ${key(o)}`).join(", ")} waits for its face to stand again, so the hand clears nothing (${refusal})` };
  if (named.length === 0) return { why: `the rite refused ${refusal} and named no half to set down` };
  const landsHere = (o: Half): boolean => ran !== null && o.image === ran && sameRevision(o.head, house);
  return { land: named.filter(landsHere), setDown: named.filter((o) => !landsHere(o)) };
}
