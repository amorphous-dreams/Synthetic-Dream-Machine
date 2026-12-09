/**
 * spirit-shrine/words — The spirit door's words, defaults, caps and addresses, in one spot.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */
import { STAGE_ROOT } from "../stage-roots.js";

/**
 * THE WORDS A SPIRIT'S CARRY TAKES, IN ONE PLACE: each name rides as a pair, its command spelling (ASCII: the `lares spirit`
 * verb, the stage address `<word>/<pet>-<hash12>`) and its display spelling (the full grammar people read: the heading the
 * compaction asks the summary to end on, the #/instances line, om's context, the help). A rename lands here, in the hooks'
 * twin (lares-cli `.claude-plugin/hooks/lares-spirit-core.mjs` `COMPACTION_WORD` · `COMPACTION_DISPLAY`), which a test welds
 * to this one, and in both shims' stream match (`tools/lares-container.sh`, `.ps1`). lares-cli's `spirit-words.ts` carries
 * this pair to the command table.
 *
 * The carry: hoʻoili (ili 3, a responsibility falls upon the next), a compaction's summary handed down under its lineage.
 */
export const COMPACTION_WORD = "hooili" as const;
export const COMPACTION_DISPLAY = "hoʻoili" as const;
/** The memory stage every record and residue rests on. */
export const MEMORY_PREFIX = STAGE_ROOT;
/** The recipe every spirit act reads and writes: the worn face's memory stage. */
export const SPIRIT_RECIPE = "default";
/**
 * THE CARD'S SIBLING. A card's fields render into its carrier's meta, so a field write moves the canonical hash every slot write
 * checks. What orders instances (the presence, the wake epoch, each instance's crossing, the distill mark, each slot's last writer)
 * rides a plain record beside it, outside the carrier's render, so no wake ever moves the card's base. The card keeps its
 * `spirit-id` alone (minted once) and its budgets.
 */
export const sideOf = (pet: string): string => `${MEMORY_PREFIX}presence/${pet}`;
/** The wake's hard cap: SessionStart shows the model a preview past 10,000 chars, so `om` stays under this. */
export const OM_CAP_CHARS = 9000;
/**
 * THE WAKING SLOTS' BODY CAPS, in bytes: the only refusals the door keeps. `om` prints #/open whole and unfolds the titles
 * #/attention names, so their growth costs the wake's 9000 chars; every other slot rests in the store and reads whole by
 * its door, so it never refuses. A record's `slot-budget` field, where it names one, replaces both caps.
 */
export const WAKING_SLOT_BUDGETS: Readonly<Record<string, number>> = { "#/open": 2048, "#/attention": 1024 };
/** The record's advisory weight, in bytes, where the record names none (`record-budget`): `hum` and `om` name a record past it; nothing refuses. */
export const RECORD_BUDGET_BYTES = 6144;
/** Stops between two true-up nudges, where the record names none (`true-up-every`). */
export const TRUE_UP_EVERY = 25;
/** The longest residue a carry or a handback lands; a longer text lands cut (after the guard reads it whole). */
export const RESIDUE_CAP_CHARS = 60_000;
/** A carry past this depth outranks nothing: its chain remembers only itself. */
export const DEEP_CARRY = 3;
/** At most this many instances stand in a card's presence, a cap by count and never by age: a clock only sorts siblings, it drops none. */
export const PRESENCE_CAP = 16;
/** The card's #/open and #/kulana, read to the outgoing instance at PreCompact, cut here so the carry ask still lands inside 10,000 chars. */
export const PRECOMPACT_CARD_CHARS = 4000;
/** How many titles #/attention names the wake unfolds. */
export const ATTENTION_TITLES = 12;
/** How many times a fold's ash write tries before the line returns to its slot. */
export const ASH_ROUNDS = 3;
/** How many times a write reads again over a record that moved under it before it refuses. */
export const CAS_ROUNDS = 4;
/**
 * A pet name: lower-case letters, digits and hyphens. It holds no `#`, since `#` carries the slot (`#/slot`) in memetic
 * wikitext (lar:///ha.ka.ba/memory/rulings/one-meaning-per-symbol); a name breaking the grammar refuses by the grammar alone.
 */
export const PET_NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;
/** The pet-name grammar as a refusal states it. */
export const PET_NAME_LAW = "a pet name holds lowercase letters, digits and hyphens (no `#`: `#` carries the slot)";
/** An instance names itself by its session id. */
export const INSTANCE_ID = /^[A-Za-z0-9_-]{1,128}$/;
/** The lineage slot: one line per instance that wore the spirit. */
export const INSTANCES_SLOT = "#/instances";
/** The instance a carry names: its `instance` field. */
export const carryInstanceOf = (fields: Readonly<Record<string, string>>): string => fields["instance"] ?? "";
/** A slot digest: 16 hex. */
export const SLOT_DIGEST = /^[0-9a-f]{16}$/;
/** The wake sources `om` reads. */
export const SPIRIT_SOURCES = ["startup", "resume", "clear", "compact", "fork", "precompact"] as const;
export type SpiritSource = (typeof SPIRIT_SOURCES)[number];
/** The slot a distilled tell lands in: a write there sets the distill mark otakiage burns behind. */
export const DISTILL_SLOT = "#/kulana";
