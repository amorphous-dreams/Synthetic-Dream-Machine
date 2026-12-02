/**
 * spirit-shrine/refusal — The refusals the spirit door names by code.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

import { handRefusalOf, type HandRefusalCode } from "../hand-refusal.js";
import { SPIRIT_PREFIX, maskCardOf, spiritOf } from "../spirit-stack.js";
import { MEMORY_PREFIX } from "./words.js";

/** A refusal the spirit door names by its code: the message names the cure command, the exit the CLI's code for it. */
export class SpiritRefusal extends Error {
  constructor(readonly code: string, message: string, readonly exit = 4) { super(message); }
}
/** A release by the hand refused: an AI seat on the command's branch (`hand-act-only`), or a branch nothing attests. */
export function handRefusal(code: HandRefusalCode, line: string): SpiritRefusal {
  return new SpiritRefusal(code, handRefusalOf(code, { act: "a release", reads: "branch", line }).message, 5);
}
/** No record answers a pet name. */
export const spiritUnknown = (pet: string): SpiritRefusal =>
  new SpiritRefusal("spirit-unknown", `spirit-unknown: no record answers the pet name "${pet}" at ${spiritOf(pet)} or a card naming it at ${MEMORY_PREFIX}spirit-card/${pet} or ${maskCardOf(pet)}; list the records: \`lares get filter='[prefix[${SPIRIT_PREFIX}]!regexp[#]] [prefix[${MEMORY_PREFIX}spirit-card/]] [prefix[${MEMORY_PREFIX}mask-card/]]'\`; a writing verb (\`lares spirit ah ${pet} …\`) founds the shrine there`, 3);
