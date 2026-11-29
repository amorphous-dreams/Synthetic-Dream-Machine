/**
 * spirit-shrine/burn-card — OTAKIAGE and the card-backed spirit: the burn lines, the held card fields and the card's record.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

import { SPIRIT_CAPS } from "../spirit-stack.js";
import { COMPACTION_WORD, MEMORY_PREFIX, PET_NAME, RECORD_BUDGET_BYTES, TRUE_UP_EVERY, sideOf } from "./words.js";
import type { SpiritRow } from "./om-card.js";
import { bytesOf, shq } from "./digests.js";
import { countField, fieldsAndHashOf, leaseOf, type SpiritRecord } from "./record.js";
import { SpiritRefusal } from "./refusal.js";

/** The filter listing every residue under a spirit's keys. */
export const residueFilter = (keys: readonly string[]): string =>
  keys.flatMap((k) => [`[prefix[${MEMORY_PREFIX}${COMPACTION_WORD}/${k}-]]`, `[prefix[${MEMORY_PREFIX}spirit/${k}-handback-]]`]).join(" ");
/** The parents a standing carry names: a carry one names holds the chain, so the child burns first. */
export const carryParents = (rows: readonly SpiritRow[], titles: readonly string[]): Set<string> =>
  new Set(rows.filter((r) => titles.includes(r.title)).map((r) => r.fields["parent"] ?? "").filter((p) => p !== ""));
/** Why the distill mark holds a residue (no mark yet, or landed after it); null where the mark covers it. */
export const distillHold = (distilled: string | null, landed: string): string | null =>
  (distilled === null || landed === "" || landed >= distilled ? (distilled === null ? "no distill mark stands yet" : "landed after the last distill mark") : null);
/** The ash line a burn writes ahead for one residue. */
export function burnLine(day: string, pet: string, title: string, text: string, textHash: string | null | undefined): string {
  const first = text.split("\n").find((l) => l.trim() !== "")?.trim().slice(0, 200) ?? "";
  return `* ${day} · otakiage ${pet} burning ${title} (${bytesOf(text)} bytes, ${textHash ?? "?"})${first ? `: ${first}` : ""}`;
}
/** The ash line a burn closes on: how many burned, and what still stands. */
export const burnTally = (day: string, pet: string, burned: readonly string[], burnable: readonly string[]): string =>
  `* ${day} · otakiage ${pet} burned ${burned.length} of ${burnable.length}${burned.length < burnable.length ? `; still standing: ${burnable.filter((t) => !burned.includes(t)).join(", ")}` : ""}`;
/**
 * A SPIRIT HOLDING A CARD ALONE (`spirit-card/<pet>`: metadata as fields, a text that transcludes its template) answers the
 * slot verbs through its FIELDS: `#/<name>` reads and writes the card's field `<name>` (reference/tasked-spirit names the card
 * "metadata as FIELDS only", and its brief bids each instance "true it (`instances`, `open`)"), so no shrine gets minted beside a
 * card, and the template renders each truing where it already reads. These fields hold the card's identity and its frame (the
 * lane a bare `--offer` takes as its mandate, and the fields the template renders as wikitext), so no slot verb writes them.
 */
export const CARD_HELD_FIELDS: ReadonlySet<string> = new Set([
  "title", "text", "tags", "type", "pet", "description", "created", "modified", "creator", "modifier", "revision", "bag",
  "spirit-id", "slot-budget", "record-budget", "true-up-every", "distilled", "aliases",
  // THE FRAME: the lane a bare offer takes as its mandate, and the fields the template renders as wikitext; the hand sets them.
  "lane", "model", "feeds", "wave", "waits",
  // A MASK'S FRAME: its keepers hold the pen, so a wearer's slot verbs true the instances and the story, never the character.
  "canon", "keepers", "stage", "look", "voice", "handle", "goals", "sealed", "template",
  // THE STACK'S OWN FIELDS: each cap's value lands through `#/has` (or the door's own act), never as a loose field write.
  ...SPIRIT_CAPS.map((k) => k.field), "offer-seq", "offered-by",
]);
/** The card field a slot names (`#/open` -> `open`), or null where the slot names no writable field. */
export function cardField(slot: string): string | null {
  const name = /^#\/([a-z][a-z0-9-]{0,62})$/.exec(slot)?.[1];
  return name === undefined || CARD_HELD_FIELDS.has(name) ? null : name;
}
/** A card field a slot verb never writes: the card's identity or frame, or a name no field takes. */
export const cardSlotHeld = (rec: Pick<SpiritRecord, "uri" | "pet">, slot: string): SpiritRefusal =>
  new SpiritRefusal("spirit-slot-held", `spirit-slot-held: ${rec.uri} answers ${slot} as no writable field (a card's slot names one lower-case field outside ${[...CARD_HELD_FIELDS].join(" ")}); nothing landed. The card's own fields: \`lares get title=${shq(rec.uri)}\``, 2);
/** The record a card answers as: its fields as the slots, its record hash as the base every field write names. */
export function cardRecordOf(pet: string, uri: string, out: Record<string, unknown>, sideFields: Record<string, string>): SpiritRecord {
  const { fields, hash } = fieldsAndHashOf(out);
  const slots = Object.keys(fields).filter((k) => cardField(`#/${k}`) !== null).sort().map((k) => {
    const v = String(fields[k] ?? "");
    return { slot: `#/${k}`, bytes: bytesOf(v), first: v.split("\n")[0] ?? null };
  });
  const base = hash ?? "";
  return {
    pet, uri, kind: "card", has: String(out["has"] ?? ""), base, bytes: slots.reduce((n, s) => n + s.bytes, 0), slots, fields,
    budgets: { slot: fields["slot-budget"] === undefined ? null : countField(fields["slot-budget"], 0) || null, record: countField(fields["record-budget"], RECORD_BUDGET_BYTES) },
    every: countField(fields["true-up-every"], TRUE_UP_EVERY),
    id: PET_NAME.test(fields["spirit-id"] ?? "") ? fields["spirit-id"]! : null,
    lease: leaseOf(sideFields["lease"]), distilled: sideFields["distilled"] || fields["distilled"] || null, crossing: sideFields["crossing"] || null,
    side: sideOf(pet), sideFields,
  };
}
