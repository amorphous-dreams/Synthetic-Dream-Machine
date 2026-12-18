/**
 * spirit-shrine/shrine-source — The starter shrine and the source a first wake writes.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

import { SPIRIT_BEARING } from "../shrine-pin.js";
import { INTENT_SLOT, KULANA_SLOT, STREAMS_SLOT, spiritOf, streamTitleOf, streamsViewBody } from "../spirit-stack.js";
import { SpiritRefusal } from "./refusal.js";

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
/** What a title's offer reads where no record answers the pet name: the slot skeleton, and the two acts that found it with its intent. */
export function starterText(pet: string): string {
  return [
    `Lares spirit om · ${pet}: no record answers this pet name yet, and no shrine founds without its intent.`,
    `Found it with its intent in one line: lares spirit om ${pet} intent='<what this spirit wants>'; or answer each slot's prompt below and land the whole shrine once: lares spirit ah ${pet} new=true file=- (it refuses where a record already stands).`,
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

/**
 * THE SHRINE HOLDS ONE CLEAR INTENT, AND EACH STREAM CLARIFIES AN ASPECT OF IT (operator, 2026-12-18): no pet founds without its
 * `#/intent`, and every stream child `<shrine>/<bearing>` opens on the aspect its bearing clarifies. `intent=` names the intent
 * on the founding om alone; the bearing carries the aspect, so no `aspect=` rides beside it.
 */
export const INTENT_PARAM = "intent";

/** The intent's heading: its first line holding words, its heading marks (`!`) dropped; null where the slot holds none. */
export function intentHeadingOf(body: string | null | undefined): string | null {
  const line = (body ?? "").split("\n").map((l) => l.replace(/^\s*!+\s*/, "").trim()).find((l) => l !== "");
  return line === undefined ? null : line;
}

/** The founding cure a refusal names: the om that seeds the intent. */
const seedCure = (pet: string): string => `lares spirit om ${pet} intent='<what this spirit wants>'`;

/** Where a shrine or its `#/intent` stands blank: no pet wakes without its intent, and the refusal names the act that seeds it. */
export const intentUnseeded = (pet: string, shrineStands: boolean): SpiritRefusal =>
  new SpiritRefusal("spirit-intent-unseeded", `spirit-intent-unseeded: ${shrineStands ? `${spiritOf(pet)} holds no ${INTENT_SLOT}` : `no shrine stands for ${pet}, so it holds no ${INTENT_SLOT}`}; nothing woke and nothing founded. Seed the intent on the founding om: \`${seedCure(pet)}\``, 4);

/** Where `intent=` rides an om onto a shrine whose `#/intent` already stands: the shrine's intent holds, and the refusal names it. */
export const intentStands = (pet: string, heading: string): SpiritRefusal =>
  new SpiritRefusal("spirit-intent-stands", `spirit-intent-stands: ${spiritOf(pet)} already holds its ${INTENT_SLOT} ("${heading.slice(0, 160)}"), so intent= seeds nothing; nothing woke. Wake it without intent=: \`lares spirit om ${pet}\`, or true the intent itself: \`lares spirit ah ${pet} slot='${INTENT_SLOT}' file=<path>\``, 4);

/**
 * THE INTENT GATE, pure: what an om asks of a shrine's `#/intent`. `standing` names the slot's body (null where no shrine or no
 * slot stands), `named` the words `intent=` carries (null where it names none). Reads `read` where an intent stands and none
 * rides; `seed` where none stands and one rides; refuses otherwise. The two refusals stand as the only gate.
 */
export function intentAsk(pet: string, standing: string | null, named: string | null, shrineStands: boolean): { readonly act: "read" } | { readonly act: "seed"; readonly words: string } {
  const heading = intentHeadingOf(standing);
  const words = named === null || named.trim() === "" ? null : named.trim();
  if (heading !== null && words !== null) throw intentStands(pet, heading);
  if (heading !== null) return { act: "read" };
  if (words === null) throw intentUnseeded(pet, shrineStands);
  return { act: "seed", words };
}

/** A bearing's three terms (heading.angle.dynamic) in words: hyphens read as spaces. Null where the bearing reads malformed. */
export function bearingTermsOf(bearing: string): { readonly heading: string; readonly angle: string; readonly dynamic: string } | null {
  if (!SPIRIT_BEARING.test(bearing)) return null;
  const [heading, angle, dynamic] = bearing.split(".").map((t) => t.replace(/-/g, " ")) as [string, string, string];
  return { heading, angle, dynamic };
}

/**
 * THE ASPECT LINE a stream child opens on: the bearing names which aspect of the shrine's intent this stream clarifies, its three
 * terms read as heading (the territory it faces), angle (the quality it meets) and dynamic (the motion it carries).
 */
export function aspectLineOf(pet: string, bearing: string, intentHeading: string): string {
  const terms = bearingTermsOf(bearing);
  const said = terms === null ? bearing : `it faces ${terms.heading}, meets it as ${terms.angle}, and carries ${terms.dynamic}`;
  return `''Aspect.'' ${bearing} clarifies ${pet}'s intent (${intentHeading.replace(/\s+/g, " ").trim().slice(0, 160)}): ${said}.`;
}

/** The stream child a bearing names, and the words it opens on where it stands blank. */
export const streamSeedOf = (pet: string, bearing: string, intentHeading: string): { readonly title: string; readonly words: string } =>
  ({ title: streamTitleOf(pet, bearing), words: aspectLineOf(pet, bearing, intentHeading) });
