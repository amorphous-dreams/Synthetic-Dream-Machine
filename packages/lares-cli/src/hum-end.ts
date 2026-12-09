/**
 * HOW A HUM ENDS ITS STREAM (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum): hum names the one end of a stream, and the
 * words it carries pick what lands. A bare `hum <pet>` rests the record whole (the lane fold, the slot fold); a hum carrying words
 * (`file=`, `text=`, `record=`) lands the stream's return on its pet's record, keyed idempotently; `end=compaction` lands the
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

/** True where a hum carries a stream's return: words ride it and its end reads as an exit. */
export function humReturns(args: ParsedArgs): boolean {
  return args.positional[0] === "hum" && humEndOf(args) === "exit" && (said(args, "file") || said(args, "record") || typeof args.options["text"] === "string");
}
