/**
 * spirit-shrine/shrine-source — The starter shrine and the source a first wake writes.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

import { INTENT_SLOT, KULANA_SLOT, STREAMS_SLOT, spiritOf, streamsViewBody } from "../spirit-stack.js";

/**
 * The slots a shrine holds, each with the one-line prompt a first instance answers. The shrine reads as one sentence
 * (lar:///ha.ka.ba/memory/rulings/shrine-streams-as-tiddlers): a spirit holds an intent, stands somewhere, and breathes through
 * streams. `#/streams` takes no prompt: its body stands as the view over `<shrine>/<stream>` (`streamsViewBody`), no words of its own.
 */
export const SHRINE_SLOTS: ReadonlyArray<readonly [string, string]> = [
  [INTENT_SLOT, "! <the pet name> ~ <what this spirit wants>\n\nIts bearing, and the grounds to read first, by lar:/// address.\n\n''Founded by'' <who> ''on'' <date> · realm: <realm>."],
  [KULANA_SLOT, "Where this spirit stands now: the open threads, the next step, in plain words. Every distill lands here."],
  [STREAMS_SLOT, ""],
];
/** A slot's founding body for a pet: the streams view for `#/streams`, else the slot's prompt. */
export const shrineSlotBody = (pet: string, slot: string, prompt: string): string => (slot === STREAMS_SLOT ? streamsViewBody(pet) : prompt);
const slotBlock = (slot: string, body: string): string => `<<~ ahu slot=\`${slot}\`>>\n\n${body}\n\n<<~/ahu>>`;
/** What a first wake reads where no record answers the pet name: the slot skeleton, and the one command that lands it. */
export function starterText(pet: string): string {
  return [
    `Lares spirit om · ${pet}: no record answers this pet name yet, so this instance names and writes its own shrine.`,
    `Answer each slot's prompt below, then land the shrine once: lares spirit ah ${pet} new=true file=- (it refuses where a record already stands).`,
    "",
    ...SHRINE_SLOTS.map(([slot, prompt]) => slotBlock(slot, shrineSlotBody(pet, slot, prompt))),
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
    "```toml meta", "cacheable = false", `role      = "the spirit ${pet}'s record; a waking instance reads this first"`, 'status    = "live"',
    `title     = "${uri}"`, `type      = "${carrierType}"`, `uri-path  = "${uri.slice("lar:///".length)}"`, "```", "",
    words.replace(/^[\s\S]*?(?=<<~ ahu slot=)/, "").trim(), "",
    "<<^ code=`&#x0003;`>>", "", "<<^ code=`&#x0004;` to=`?`>>", "",
  ].join("\n");
}
