/**
 * meme-grade — THE READ HALF OF THE MEME BACKSTOP, lifted out of its module (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo
 * #/passes `grade`). One grader over a composed root's text: the three-way gate's read half (`evaluateMeme`, which grades and
 * never lands) and the ahu balance scan the gate's NOOP-equivalence leg misses. It writes nothing and reads no host; the sink
 * it reads through names every record it sees, so a caller grades a real root or a hypothetical one (one child read fenced).
 *
 * THE ASYNC PORT (decided, wiring.folds.into-kilo): the grade reads through `evaluateMeme`, whose sink answers may arrive as
 * promises, while every kilo pass runs synchronously inside the wiki's change event. The grade therefore never runs inside a
 * pass. Kilo's `grade` pass routes: a composed root moving lays one grade msg (`msg-to` the root, `listenable`
 * `composed-root-moved`, `subscribable` `grade`, `caused-by` the root's head), written only where it lacks; a grading hand
 * reads that msg, awaits this grader and surfaces its answer on the one Alert rail (`surfaceMemeAlert`). The backstop's act
 * half (`modules/meme-backstop`, the plain fork server) reads the same grader, so both altitudes speak the same codes.
 */
import { evaluateMeme, type MemeSink } from "./place-meme.js";
import { findAhuBalanceFaults } from "./meme-ast/ahu-scan.js";

/** A composed root's fault: the codes it raises and the one line of prose the Alert rail carries. */
export interface ComposedFault { readonly codes: string[]; readonly why: string }

/** The pass's name in a kilo pointer's `passes`, and the msg's pins. */
export const GRADE_PASS = "grade";
export const GRADE_LISTENABLE = "composed-root-moved";

/** Grade one composed root's text through `sink`: its fault, or null where it holds together. Reads only; writes nothing. */
export async function gradeComposedRoot(root: string, text: string, sink: Pick<MemeSink, "titles" | "read">): Promise<ComposedFault | null> {
  const receipt = await evaluateMeme({ uri: root, text }, sink);
  if (receipt.grade === "error") {
    const codes = receipt.diagnostics.filter((d) => d.severity === "error").map((d) => d.code);
    const why = receipt.warnings[0] ?? receipt.diagnostics[0]?.message ?? "the carrier does not hold together";
    return { codes, why };
  }
  // WIDENING (#/quoteblock-floor, option (iv)): the NOOP-equivalence leg grades below error even though an unclosed ahu or a
  // stray closer corrupted the COMPOSED root; the ahu-scan stack knows both shapes and raises them on the same rail.
  const balanceFaults = findAhuBalanceFaults(text);
  if (balanceFaults.length > 0) {
    return { codes: [...new Set(balanceFaults.map((f) => f.code))], why: "the composed root's ahu blocks do not balance" };
  }
  return null;
}
