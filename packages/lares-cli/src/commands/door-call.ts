/**
 * door-call — the flag-blind half the call door and the wiki engine verbs share (`lares get · put · delete · rename`,
 * `lares wiki render | status`): the planned call, the option readers that take a VALUE (each host reads its own flags by name, so
 * the accepts law walks them), the one runner that hands back the daemon verb's own answer, and the shared fault guard.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/wiki-surface-scout
 */

import { readRefusal, type HouseReading } from "../house-reading.js";
import { vesselDid } from "../env.js";
import { runVerb, verbFailure } from "../verb-call.js";
import { readVerbOutcome } from "../verb-result.js";
import { emit, exitFor, refusalCode } from "../render.js";
import type { ParsedArgs } from "../parse-args.js";

export class DoorUsage extends Error {}

/** One planned call: the daemon verb and the args it receives. */
export interface DoorPlan {
  readonly verb: string;
  readonly args: Record<string, unknown>;
}

/** An option's value, trimmed; null where the line named none. */
export const wordOf = (raw: string | undefined): string | null => (typeof raw === "string" && raw.trim() !== "" ? raw.trim() : null);

/** A count option's value (`limit=`, `max-bytes=`): digits alone, at least one. */
export function countOf(raw: string | undefined, name: string): number | null {
  const word = wordOf(raw);
  if (word === null) return null;
  if (!/^[0-9]+$/.test(word) || Number(word) < 1) throw new DoorUsage(`${name}= takes a count of at least 1 (got "${word}")`);
  return Number(word);
}

/** A comma-joined list option's value (`fields=a,b`, `unset=a,b`) as names. */
export function namesOf(raw: string | undefined): string[] | null {
  const word = wordOf(raw);
  return word === null ? null : word.split(",").map((part) => part.trim()).filter((part) => part !== "");
}

/** One planned call's answer: the verb's own output, or the refusal as the vessel worded it, its code where it named one. */
export type DoorAnswer = { /** What the person still owes this device, each as one sentence. */ readonly waits?: readonly string[] } & (
  | { readonly ok: true; readonly requestId: string; readonly output: Record<string, unknown> }
  | { readonly ok: false; readonly requestId: string; readonly message: string; readonly named: string | null;
      /** The vessel does not stand yet: nothing ran (`verb-result.ts` `VESSEL_RISING`). */
      readonly dark?: true;
      /** `owed`: the verb ran and its write waits unsealed (the answer's `rest` band); `output` carries the receipt beside it. */
      readonly owed?: { readonly output: Record<string, unknown> } });

/**
 * RUN ONE PLANNED CALL AND HAND BACK ITS ANSWER, printing nothing: a caller holding another way to read (a fold falling back to
 * the unfolded text) reads the refusal and goes on. `runDoor` prints the refusal and names the exit.
 */
export async function tryDoor(_args: ParsedArgs, plan: DoorPlan, opts: { readonly requestId?: string } = {}): Promise<DoorAnswer> {
  // THE WORN FACE REACHES (rulings/the-worn-face-is-the-default-reach): the one-shot acts for the face the house wears, and the
  // plan's own `recipe`, `realm` or `target` reach any other wiki or face.
  const result = await runVerb(plan.verb, plan.args, await vesselDid(), opts.requestId === undefined ? {} : { requestId: opts.requestId });
  const outcome = readVerbOutcome(result);
  const output = outcome.output;
  const waits = result.waits === undefined ? {} : { waits: result.waits };
  if (outcome.ok) return { ok: true, requestId: result.requestId, output, ...waits };
  const message = outcome.error ?? "the verb refused";
  return { ok: false, requestId: result.requestId, message, named: outcome.named ?? null, ...waits,
    ...(outcome.dark === true ? { dark: true as const } : {}),
    ...(outcome.code === "owed" ? { owed: { output } } : {}) };
}

/**
 * RUN ONE PLANNED CALL AND HAND BACK THE VERB'S OWN ANSWER, or emit the refusal and its exit. A refusal crosses with
 * the house's own code where the vessel named one (`filter-malformed`, `tiddler-delete-in-a-family`, `cap-denied`, …):
 * the code leads the message, so a script branches on it.
 */
/** `carryOwed`: an owed answer hands back its receipt (with `rest`) unprinted, for a caller that names the band itself in its
 *  own testimony (the wake's bookkeeping writes): the band still rides the output, never dropped. */
export async function runDoor(args: ParsedArgs, label: string, plan: DoorPlan, opts: { readonly carryOwed?: boolean; readonly requestId?: string; readonly heard?: (answer: DoorAnswer) => void } = {}): Promise<{ ok: true; requestId: string; output: Record<string, unknown> } | { ok: false; exit: number; house: HouseReading }> {
  const answer = await tryDoor(args, plan, opts);
  opts.heard?.(answer);
  if (answer.ok) return answer;
  if (answer.owed !== undefined && opts.carryOwed === true) return { ok: true, requestId: answer.requestId, output: answer.owed.output };
  return refusedDoor(args, label, answer);
}

/** A refused answer said under its own code, with the exit that code names. */
export function refusedDoor(args: ParsedArgs, label: string, answer: DoorAnswer & { readonly ok: false }): { ok: false; exit: number; house: ReturnType<typeof readRefusal> } {
  const { message, named } = answer;
  const code = answer.owed !== undefined ? "owed" : refusalCode(named ?? "");
  // A visit's refusals name themselves in the hint (`cross-face-private`, `cross-face-write-refused`, `target-unknown`, …).
  emit(args, {
    ok: false, requestId: answer.requestId,
    // An owed write carries what the verb answered beside the band: the write ran, and the receipt names what it moved.
    ...(answer.owed !== undefined ? { data: answer.owed.output } : {}),
    error: { code, message, ...(named && named !== "cap-denied" && code !== "owed" ? { hint: `refusal: ${named}` } : {}), ...(answer.dark === true ? { dark: true as const } : {}) },
    human: () => console.error(`lares ${label}: ${message}`),
  });
  return { ok: false, exit: exitFor(code), house: readRefusal(message, named) };
}

/** A door's shared fault handling: usage and container refusals exit 2, a transport fault names itself. */
export async function guardDoor(args: ParsedArgs, label: string, run: () => Promise<number>): Promise<number> {
  try { return await run(); }
  catch (err) {
    if (typeof err === "object" && err !== null && ((err as { code?: unknown }).code === "no-container" || (err as { code?: unknown }).code === "wiki-not-anchored")) {
      const msg = err instanceof Error ? err.message : String(err);
      emit(args, { ok: false, error: { code: String((err as { code?: unknown }).code), message: msg }, human: () => console.error(msg) });
      return 2;
    }
    if (err instanceof DoorUsage) {
      const msg = err.message;
      emit(args, { ok: false, error: { code: "usage", message: msg }, human: () => console.error(`lares ${label}: ${msg}`) });
      return exitFor("usage");
    }
    const f = verbFailure(err);
    emit(args, {
      ok: false, ...(f.requestId !== undefined ? { requestId: f.requestId } : {}),
      error: { code: f.code, message: f.message, ...(f.hint !== undefined ? { hint: f.hint } : {}), ...(f.dark === true ? { dark: true as const } : {}) },
      human: () => console.error(`lares ${label}: ${f.message}`),
    });
    return exitFor(f.code);
  }
}
