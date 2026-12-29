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
 * reads that msg, awaits this grader and surfaces its answer on the one Alert rail (`surfaceMemeAlert`): `gradeHand` below, armed
 * by `modules/meme-grade-hand` (`armGradeHand`); the routing pass stands in `grade-pass.ts`. Neither names a
 * platform, so both run in every engine that loads the house plugin, a stock TiddlyWiki server or page included.
 */
import { evaluateMeme, readMeme, surfaceMemeAlert, type MemeAlertWiki, type MemeSink } from "./place-meme.js";
import { findAhuBalanceFaults } from "./meme-ast/ahu-scan.js";
import { isGradeMsg, GRADE_SUBSCRIBABLE } from "./grade-pass.js";

export { GRADE_PASS, GRADE_LISTENABLE } from "./grade-pass.js";

/** A composed root's fault: the codes it raises and the one line of prose the Alert rail carries. */
export interface ComposedFault { readonly codes: string[]; readonly why: string }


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
    return { codes: [...new Set(balanceFaults.map((f) => f.code))], why: `the composed root's section marks do not hold together (${[...new Set(balanceFaults.map((f) => `${f.code} ${f.slot}`.trim()))].join(", ")})` };
  }
  return null;
}

/** The wiki a grading hand reads its msg from and raises the rail on. */
export type GradeHandWiki = MemeAlertWiki & {
  addEventListener(type: "change", listener: (changes: Record<string, unknown>) => void): void;
};

/**
 * THE GRADING HAND: read one grade msg, await the grader over its root's current composed render, and raise or clear the one
 * Alert rail. A root whose render stands absent clears its alert. Answers the fault it raised, or null.
 */
export async function gradeHand(wiki: GradeHandWiki, msg: string, sink: Pick<MemeSink, "titles" | "read">): Promise<ComposedFault | null> {
  const fields = (wiki.getTiddler(msg) as { fields?: Record<string, unknown> } | undefined)?.fields;
  if (!fields || fields["subscribable"] !== GRADE_SUBSCRIBABLE) return null;
  const root = String(fields["msg-to"] ?? "");
  if (!root) return null;
  const render = await readMeme(root, sink);
  const fault = render ? await gradeComposedRoot(root, render.text, sink) : null;
  surfaceMemeAlert(wiki, root, fault ? { child: String(fields["child"] ?? root), codes: fault.codes, why: fault.why } : null);
  return fault;
}

/**
 * Arm the grading hand on one wiki: it hears grade msgs land and grades each root once at a time; a msg that moves while its
 * root grades waits and grades again once the earlier run settles (the msg's latest head, never a clock). Answers a settle
 * promise reader for tests: `idle()` resolves when no grade runs.
 */
export function armGradeHand(wiki: GradeHandWiki, sink: Pick<MemeSink, "titles" | "read">): { idle(): Promise<void> } {
  const running = new Map<string, Promise<void>>();
  const again = new Set<string>();
  const run = (msg: string): void => {
    if (running.has(msg)) { again.add(msg); return; }
    const p = gradeHand(wiki, msg, sink).then(() => undefined, () => undefined).finally(() => {
      running.delete(msg);
      if (again.delete(msg)) run(msg);
    });
    running.set(msg, p);
  };
  wiki.addEventListener("change", (changes) => {
    for (const title of Object.keys(changes)) if (isGradeMsg(title) && wiki.getTiddler(title)) run(title);
  });
  return {
    async idle() { while (running.size > 0) await Promise.all([...running.values()]); },
  };
}
