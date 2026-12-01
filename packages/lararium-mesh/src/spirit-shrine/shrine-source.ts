/**
 * spirit-shrine/shrine-source — The starter shrine and the source a first wake writes.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

import { spiritOf } from "../spirit-stack.js";
import { COMPACTION_DISPLAY } from "./words.js";

/** The slots a shrine holds, each with the one-line prompt a first instance answers. */
export const SHRINE_SLOTS: ReadonlyArray<readonly [string, string]> = [
  ["#/entry", "! <the pet name> ~ a familiar's record\n\nWho this pet name names, how an instance wakes into it, and how the record stays small.\n\n''Named by'' <who> ''on'' <date>; ''renames:'' <old -> new, each as it lands>."],
  ["#/orders", "!! The operator's standing orders\n\nQuote them as given; never paraphrase."],
  ["#/grant", "!! The grant\n\nWhat it covers; what it never covers (the hand acts stay the operator's)."],
  ["#/attention", "!! Where attention starts\n\nThe canon and stage titles to read first, by lar:/// address."],
  ["#/open", "!! Open loops\n\nPR numbers, heads, what each waits on and whose hand it needs."],
  ["#/kulana", "!! Kūlana ~ the posture this spirit stands in\n\nCatmas held loosely, joints to watch, and outside memes transcluded in place."],
  ["#/carry-shape", `!! The carry's shape\n\nWhat a compaction hands down as the ${COMPACTION_DISPLAY}; the PreCompact hook reads this to the summarizer.`],
  ["#/instances", "!! Instances\n\nOne line each; fold the oldest when a new one lands."],
];
const slotBlock = (slot: string, body: string): string => `<<~ ahu slot=\`${slot}\`>>\n\n${body}\n\n<<~/ahu>>`;
/** What a first wake reads where no record answers the pet name: the slot skeleton, and the one command that lands it. */
export function starterText(pet: string): string {
  return [
    `Lares spirit om · ${pet}: no record answers this pet name yet, so this instance names and writes its own shrine.`,
    `Answer each slot's prompt below, then land the shrine once: lares spirit ah ${pet} new=true file=- (it refuses where a record already stands).`,
    "",
    ...SHRINE_SLOTS.map(([slot, prompt]) => slotBlock(slot, prompt)),
  ].join("\n\n");
}
/**
 * A shrine's carrier source at the one address (`shrine/spirit/<pet>`), before the house normalize and the block check: a whole carrier given stands
 * as given, else the slot blocks wrap in the house frame under the carrier type the caller names.
 */
export function shrineSource(pet: string, words: string, carrierType: string): string {
  const uri = spiritOf(pet);
  return words.trimStart().startsWith("<<!DOCTYPE") ? words : [
    "<<!DOCTYPE type=`memetic-wikitext+tiddlywiki` spec=`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`>>", "",
    `<<^ code=\`&#x0001;\` from=\`?\` to=\`${uri}\`>>`, "<<^ code=`&#x0002;`>>", "",
    "```toml meta", "cacheable = false", 'l-space   = "adjacent"', `role      = "the spirit ${pet}'s record; a waking instance reads this first"`, 'status    = "live"',
    `title     = "${uri}"`, `type      = "${carrierType}"`, `uri-path  = "${uri.slice("lar:///".length)}"`, "```", "",
    words.replace(/^[\s\S]*?(?=<<~ ahu slot=)/, "").trim(), "",
    "<<^ code=`&#x0003;`>>", "", "<<^ code=`&#x0004;` to=`?`>>", "",
  ].join("\n");
}
