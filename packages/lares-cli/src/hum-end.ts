/**
 * HOW A HUM ENDS ITS STREAM (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum): hum names the one end of a stream, and the
 * stream it names picks what lands. A bare `hum <pet>` rests the record whole (the lane fold, the slot fold); a hum naming its
 * stream (`bearing=`, `stream=`, or no pet at all in a process a summons started) lands the stream's return, its words on stdin
 * (the one road a breath's words ride); `end=compaction` lands the
 * carry a compaction hands down (hoʻoili), its lineage per instance. One door, read here by the dispatcher and the host router
 * alike, so a returning hum runs its seat's host half where the bench stands.
 */
import type { ParsedArgs } from "./parse-args.js";

/** The ends a hum names: a body's exit (the default) and a context compaction. */
export const HUM_ENDS = ["exit", "compaction"] as const;
export type HumEnd = (typeof HUM_ENDS)[number];

const said = (args: ParsedArgs, name: string): boolean => {
  const v = args.options[name];
  return (typeof v === "string" && v !== "") || args.flags[name] === true;
};

/** The end a hum names, else null where `end=` names a word no end holds. */
export function humEndOf(args: ParsedArgs): HumEnd | null {
  const v = args.options["end"];
  if (v === undefined) return "exit";
  return (HUM_ENDS as readonly string[]).includes(String(v)) ? (String(v) as HumEnd) : null;
}

/** The params a breath's words once rode (burned: stdin carries them); a hum naming one reads as a return, so its refusal names the road. */
const BURNED = ["file", "text", "record"] as const;
/**
 * True where a hum carries a stream's return: it names its stream (`bearing=`, `stream=`), its filing key (`key=`, a subagent's
 * handback), or no pet at all (its summons names it), and its end reads as an exit.
 */
export function humReturns(args: ParsedArgs): boolean {
  if (args.positional[0] !== "hum" || humEndOf(args) !== "exit") return false;
  return said(args, "bearing") || said(args, "stream") || said(args, "key") || args.positional[1] === undefined || BURNED.some((name) => said(args, name) || typeof args.options[name] === "string");
}
