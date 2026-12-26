/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/breath-answers
type: application/javascript
module-type: library
\*/
/**
 * breath-answers: WHAT A HAND LAYS BACK ON THE STREAM THAT ASKED IT: the om a started body takes, the refusal of one that never
 * started, and the breath its end lands. The forge's keeper and the lanai's read this one law. Every word here derives from what the
 * hand saw; no clock, no state.
 */
import type { StreamFields } from "./breath-asks.ts";

/** The field naming the steps that stood before a body woke (the hum core writes it as the body starts). */
export const STOOD_FIELD = "stood";
type Fields = Record<string, string>;
type Code = number | null | undefined;
type Signal = string | null | undefined;
type Standing = StreamFields | null | undefined;
/** What a launch answered: a started body's receipt, or the refusal and its words. */
export interface Receipt {
  readonly ok?: boolean; readonly code?: string; readonly message?: string; readonly bench?: string; readonly branch?: string; readonly pid?: number;
  readonly log?: string; readonly red?: string; readonly doorWait?: { readonly seconds?: number };
}

/** The fields that answer one ask: the breath, then the body's receipt, or the refusal and why. Pure. */
export function answerFields(open: { readonly ask: { readonly cwd?: string } }, result: Receipt | null | undefined): Fields {
  if (result?.ok !== true) return { breath: "refused", refused: String(result?.code ?? "launch-cap-failed"), why: String(result?.message ?? "the forge answered nothing").replace(/\s+/g, " ") };
  return {
    breath: "om", bench: result.bench ?? open.ask.cwd as string,
    ...(typeof result.branch === "string" ? { branch: result.branch } : {}), ...(typeof result.pid === "number" ? { pid: String(result.pid) } : {}), ...(typeof result.log === "string" ? { log: result.log } : {}),
    // A wake that rode the door through a vessel restart names its wait on the stream.
    ...(typeof result.doorWait?.seconds === "number" ? { "door-waited": `${result.doorWait.seconds}s` } : {}),
    // A body that wakes on a red build reads the red on its own stream.
    ...(typeof result.red === "string" ? { why: `your bench's build stood red and you wake to it; cure it or build past it: ${result.red}`.replace(/\s+/g, " ") } : {}),
  };
}

/** The breath a body's end lands on its stream: it hums, and `exit` names how. Pure. */
export const humFields = (code: Code, signal: Signal): Fields => ({ breath: "hum", exit: `code=${code ?? "none"} signal=${signal ?? "none"}` });

/**
 * A BODY THAT DIES WITHOUT ITS RETURN READS REFUSED (probes.rethink.under-the-breath): a body that ends by a failing code or a
 * signal and never handed its words back (its stream names no `returned`) did not carry its stream; its end lands `refused` with
 * its why (the exit, the log's last words) on its own stream, as a launch that never started does, so the asker reads the cause and
 * the stream's residue burns at its next `om` or `hum`. State decides, no clock: a body that returned, or ended clean, hums. Pure.
 */
export const bodyDied = (code: Code, signal: Signal, standing: Standing): boolean => (signal != null || (code ?? 0) !== 0) && !standing?.["returned"];
/** What a harness prints when its account's credits run out. */
const POOL_EMPTY = /out of credits|credits_deplet|usage_limit_exceeded/i;
export const diedFields = (code: Code, signal: Signal, words = "", log: string | null = null): Fields => {
  const empty = POOL_EMPTY.test(words);
  return {
    breath: "refused", refused: empty ? "helper-pool-empty" : "forge-body-died", exit: `code=${code ?? "none"} signal=${signal ?? "none"}`,
    why: `${empty ? "helper-pool-empty: this helper's account has no credits left, so ask again on another model or once it refills;" : "forge-body-died:"} the body ended (exit code=${code ?? "none"} signal=${signal ?? "none"}) and never hummed its words.${log ? ` Its log: ${log}` : ""}${words === "" ? "" : `; the log's last words: ${words}`}`.replace(/\s+/g, " "),
  };
};

/**
 * A BODY THAT ENDS CLEAN AND SILENT READS REFUSED, NEVER HUM: a body that wakes beside a seat listing no tool can exit 0
 * having reached no door, and a `hum` mark there would claim a return no body made. A clean end whose stream names no `returned` and
 * whose wake landed no ah (`stepped`, the steps the hum core's `wakeSteps` counts as this body's own) took no act: it lands `refused`
 * with `forge-body-silent` and the log's last words, as a died body does. Steps nobody read (null) claim nothing, and it hums. Pure.
 */
export const bodySilent = (code: Code, signal: Signal, standing: Standing, stepped: readonly string[] | null = null): boolean => !bodyDied(code, signal, standing) && !standing?.["returned"] && stepped?.length === 0;
export const silentFields = (code: Code, signal: Signal, words = "", log: string | null = null): Fields => ({
  breath: "refused", refused: "forge-body-silent", exit: `code=${code ?? "none"} signal=${signal ?? "none"}`,
  why: `forge-body-silent: refused: no door: the body ended (exit code=${code ?? "none"} signal=${signal ?? "none"}) and landed no ah and no return on its stream, so it reached no house door or took no act.${log ? ` Its log: ${log}` : ""}${words === "" ? "" : `; the log's last words: ${words}`}`.replace(/\s+/g, " "),
});

/** The breath a body's end lands on its stream: a died or silent one refuses, any other hums; a missing return keeps the words. */
export const endFields = (code: Code, signal: Signal, standing: Standing, words = "", log: string | null = null, stepped: readonly string[] | null = null): Fields => {
  if (bodyDied(code, signal, standing)) return diedFields(code, signal, words, log);
  if (bodySilent(code, signal, standing, stepped)) return silentFields(code, signal, words, log);
  return { ...humFields(code, signal), ...(words === "" ? {} : { why: `the body ended (exit code=${code ?? "none"} signal=${signal ?? "none"}) with no return on its stream; its log's last words: ${words}` }) };
};

/**
 * A REFUSAL'S RESIDUE BURNS AT THE NEXT ANSWER (lar:///ha.ka.ba/memory/rulings/every-yang-names-its-yin): a refused answer lays
 * `refused` and `why` on the stream; the asker's re-arm reads them as its `prior` and leaves them. KAIROS: the next breath
 * answer on that stream that moves it on (`om`, `hum`) unsets them in the same put, unless that answer names its own. The launcher's om
 * lays the stream's `wires` before the body starts, so every answer that leaves no body there (`refused`, `hum`) takes them up. Pure.
 */
export const BREATH_RESIDUE: readonly string[] = ["refused", "why"];
export const residueUnset = (fields: StreamFields | null | undefined): string[] => [
  ...(fields?.["breath"] === "om" || fields?.["breath"] === "hum" ? BREATH_RESIDUE.filter((key) => !Object.hasOwn(fields!, key)) : []),
  ...(fields?.["breath"] === "refused" || fields?.["breath"] === "hum" ? ["wires", STOOD_FIELD] : []),
];
