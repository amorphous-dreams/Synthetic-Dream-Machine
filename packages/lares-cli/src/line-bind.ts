/**
 * line-bind — A LINE BINDS WHERE ITS CARRIER LIVES.
 *
 * Before a door's handler runs, a line that carries params, or words past its verb, asks the vessel's `call` to bind it alone (`bind: true`): the
 * vessel routes the line's words, longest spelling first, through the worn face's live stack, binds the params against the
 * carrier's `#/takes`, and runs nothing. A word no seat of the carrier holds (`word-unseated`), a param it takes nowhere (`param-unknown`), a word its kind refuses
 * (`param-malformed`), a wiki named beside the address (`recipe-unspoken`) or a write aimed at another face (`cross-face-write-refused`) refuses here by name, with the vessel's cure, before any act. Every other answer lets the handler run:
 * the handler reads its positionals and its needs itself.
 *
 * The ask rides this process's one door to its house (`house-door.ts`): the vessel's socket inside the vessel, the record
 * road's relay for a door the host runs. A line that reaches no house (a house standing down) runs on its own code's reading
 * of its params: no copy of a carrier stands in the terminal to bind against.
 *
 * Law: lar:///ha.ka.ba/lares/api/pono/affordance · lar:///ha.ka.ba/lares/docs/pono/cli-test-laws#/L1
 */
import { houseAsk } from "./house-door.js";
import { isCallWord } from "./parse-args.js";
import { readVerbOutcome } from "./verb-result.js";
import { verbDepth, type VerbTable } from "./verb-table.js";

/** A line the binder refused: the vessel's code and its line, cure included. */
export interface LineRefusal { readonly code: string; readonly message: string }

/** The refusals that stop a line before its handler runs; every other answer leaves the handler its own reading. */
const STOPS: ReadonlySet<string> = new Set(["word-unseated", "param-unknown", "param-malformed", "recipe-unspoken", "cross-face-write-refused"]);

/** What binds one line: its words (the door, then its positionals) and its named params. */
export type LineBinder = (words: readonly string[], params: Readonly<Record<string, unknown>>) => Promise<LineRefusal | null>;

/** The live binder: the vessel's `call`, bind alone, on this process's door to its house. */
export const vesselBinder: LineBinder = async (words, params) => {
  try {
    const ask = await houseAsk();
    if (ask === null) return null;
    const result = await ask("call", { words: [...words], params, surface: "cli", bind: true });
    const outcome = readVerbOutcome(result);
    if (outcome.ok) return null;
    const message = outcome.error ?? "";
    const code = outcome.named ?? "";
    return STOPS.has(code) ? { code, message } : null;
  } catch {
    // A vessel that answers nothing binds nothing; the handler meets the house on its own road.
    return null;
  }
};

let seated: LineBinder = vesselBinder;

/** Seat the binder a line asks (a test seats its own); answers the one it replaced. */
export function seatLineBinder(binder: LineBinder): LineBinder {
  const was = seated;
  seated = binder;
  return was;
}

/** A breath binds in its own one ask: its card refuses a word it never took (`spirit/ah.ts`). */
const breathes = (words: readonly string[], params: Readonly<Record<string, unknown>>): boolean =>
  words[0] === "spirit" && words[1] === "ah" && !["slot", "new", "distill"].some((name) => params[name] !== undefined);

/**
 * True where a line says words past its verb. A call line (`get`, `put`, an address) keeps its params among its words and binds them in
 * its own one ask, where the vessel seats them, so nothing asks twice.
 */
export const wordsPast = (door: string, verbs: VerbTable | null, words: readonly string[]): boolean => !isCallWord(door) && words.length > verbDepth(verbs, words);

/** Bind one line through the seated binder; a line with no params and no word past its verb (`past`) binds nothing and asks nobody. */
export async function bindLine(words: readonly string[], params: Readonly<Record<string, unknown>>, past = false): Promise<LineRefusal | null> {
  if ((Object.keys(params).length === 0 && !past) || breathes(words, params)) return null;
  return await seated(words, params);
}

/**
 * THE PARAMS A LINE BINDS TO, its address folded: what a door that runs its own plan reads to learn the wiki `title=lar://<wiki>/…`
 * names. Null where no house answers or the carrier takes the line another way; the door then reads the words as written.
 */
export async function boundParams(words: readonly string[], params: Readonly<Record<string, unknown>>): Promise<Readonly<Record<string, unknown>> | null> {
  const ask = await houseAsk();
  if (ask === null) return null;
  const outcome = readVerbOutcome(await ask("call", { words: [...words].slice(0, 4), params, surface: "cli", bind: true }));
  const bound = outcome.ok ? outcome.output["params"] : undefined;
  return typeof bound === "object" && bound !== null && !Array.isArray(bound) ? bound as Record<string, unknown> : null;
}

/**
 * THE WIKI A LINE NAMES, for a door whose own handler runs the act: the house reads the word by the names the worn face holds, and answers
 * the space that wiki runs under. A name the house refuses comes back with its words. A house that answers nothing, or a line its carrier
 * refuses for another reason, leaves the word as typed, and the act answers for it. What the line says `beside` the wiki comes back as the
 * house heard it, so a bag's word reads as its address.
 */
export async function wikiOfLine(words: readonly string[], said: string, beside: Readonly<Record<string, string>> = {}, houses: typeof houseAsk = houseAsk): Promise<{ readonly slug: string; readonly beside: Readonly<Record<string, string>> } | LineRefusal | null> {
  const ask = await houses();
  if (ask === null) return null;
  const outcome = readVerbOutcome(await ask("call", { words, params: { ...beside, slug: said }, surface: "cli", bind: true }));
  const code = outcome.ok ? "" : outcome.named ?? "";
  if (code.startsWith("address-")) return { code, message: outcome.ok ? "" : outcome.error ?? "" };
  const params = (outcome.ok ? outcome.output["params"] as Record<string, unknown> | undefined : undefined) ?? {}, slug = params["slug"];
  const heard = Object.fromEntries(Object.entries(beside).map(([name, typed]) => [name, typeof params[name] === "string" ? params[name] as string : typed]));
  return typeof slug === "string" && slug !== "" ? { slug, beside: heard } : null;
}
