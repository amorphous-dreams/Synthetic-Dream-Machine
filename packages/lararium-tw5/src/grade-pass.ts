/**
 * grade-pass: KILO'S `grade` PASS, THE ROUTING HALF (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo #/passes `grade`). The
 * grader (`meme-grade.ts`, `gradeComposedRoot`) reads through an async sink, and no kilo pass awaits inside the change event, so
 * this pass ROUTES and a hand grades (the async port, decided in wiring.folds.into-kilo).
 *
 * A composed root moves when one of its slot children (`<root>#/<slot>`) moves. For each such root that stands, the pass lays ONE
 * grade msg under the root's address, in the one msg shape: `msg-to` the root, `msg-from` kilo's grade pass, `listenable`
 * `composed-root-moved`, `subscribable` `grade`, `caused-by` the root's composed head (a hash over the root's fields and every
 * slot child's), and `child` the slot that moved. It writes only what lacks: a msg already carrying the head stands, so a
 * rewrite of identical content asks no second grade. The grading hand (`meme-grade.ts`, `armGradeHand`) hears the msg, awaits
 * the grader and raises or clears the one Alert rail (`surfaceMemeAlert`). A leaf beside mesh `crossing/papalohe-wires.ts`: kilo bundles it
 * without the grader's placement machinery.
 */
import { hash53, sourceHead, PAPALOHE_MSG_SEGMENT } from "@lararium/mesh/crossing/papalohe-wires";

/** The pass's name in a kilo pointer's `passes`, and the msg's pins. */
export const GRADE_PASS = "grade";
export const GRADE_LISTENABLE = "composed-root-moved";
export const GRADE_SUBSCRIBABLE = "grade";
/** Who sends the grade msg: kilo's grade pass. */
export const GRADE_FROM = "lar:///ha.ka.ba/lararium/kilo/grade";

const SLOT = "#/";

export type GradeFields = Readonly<Record<string, string>>;
/** The reads and writes the pass takes; a Map in a test, a TW5 wiki behind `modules/kilo` in an island. */
export interface GradeWiki {
  get(title: string): GradeFields | undefined;
  put(fields: GradeFields): void;
  titles(prefix: string): string[];
}

/** The grade msg's title for one root: under the root, in the papalohe msg segment, keyed like a wire from the pass. */
export function gradeMsgTitle(root: string): string {
  return `${root}${PAPALOHE_MSG_SEGMENT}${GRADE_SUBSCRIBABLE}/${hash53(`${GRADE_FROM}\0${GRADE_LISTENABLE}`)}`;
}

/** Is this title a grade msg (what the hand hears by)? */
export const isGradeMsg = (title: string): boolean => title.includes(`${PAPALOHE_MSG_SEGMENT}${GRADE_SUBSCRIBABLE}/`);

/** The root a slot child composes into, or null for any other title (a root, a msg, a plain record). */
export function composedRootOf(title: string): string | null {
  if (title.includes(PAPALOHE_MSG_SEGMENT)) return null;
  const at = title.indexOf(SLOT);
  return at > 0 ? title.slice(0, at) : null;
}

/** A composed root's head: the root's own head and each slot child's, in title order. Reads the moved root's children alone. */
export function composedHead(wiki: Pick<GradeWiki, "get" | "titles">, root: string): string | null {
  const own = wiki.get(root);
  if (!own) return null;
  const parts = [sourceHead(own)];
  for (const child of wiki.titles(`${root}${SLOT}`)) {
    const f = wiki.get(child);
    if (f) parts.push(`${child}\0${sourceHead(f)}`);
  }
  return hash53(parts.join("\0\0"));
}

/** The pass: one grade msg per composed root a changed slot child moved, written only where it lacks. Answers the msgs written. */
export function gradePass(wiki: GradeWiki, changed: readonly string[]): string[] {
  const moved = new Map<string, string>();
  for (const t of changed) {
    const root = composedRootOf(t);
    if (root !== null) moved.set(root, t);
  }
  const written: string[] = [];
  for (const [root, child] of moved) {
    const head = composedHead(wiki, root);
    if (head === null) continue; // no root stands above the child: the orphan rail names it, not this pass
    const title = gradeMsgTitle(root);
    if (wiki.get(title)?.["caused-by"] === head) continue;
    wiki.put({ title, "msg-to": root, "msg-from": GRADE_FROM, listenable: GRADE_LISTENABLE, subscribable: GRADE_SUBSCRIBABLE, "caused-by": head, child });
    written.push(title);
  }
  return written;
}
