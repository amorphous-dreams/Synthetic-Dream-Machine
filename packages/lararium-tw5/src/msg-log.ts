/**
 * msg-log — THE MSG DOOR'S LOG GRAPH (carrier lar:///engine.msg.lands): ONE ENTITY, MANY WRITERS, ONE THREAD. `lares msg` lands
 * each entry here, and kilo's wire pass delivers it as the one msg shape at the addressee's shrine (`msg-wire.ts`). A stream's
 * own breaths land elsewhere: each lands as its own entry `<stream>/ah/<h8>` under the shrine.
 * The grammar every breath keeps reads in `breath-grammar`.
 *
 * A stream holds one Spirit's entries, named by its pet alone (`lares-alpha`): every stream of a Spirit writes as the Spirit, and
 * what tells two writers apart rides each entry's `from` address. Every parser here refuses `#` in a stream name. An entry
 * resting on its writer's side (a thought, a letter to a branch or a place out of reach) lands at
 * `lar:///ha.ka.ba/memory/stream/<pet>-<h8>-<slug>`, `h8` the first eight hex of the SHA-256 over its birth fields.
 *
 * ONE EDGE. `caused-by` names zero or more entries an entry answers or braids, in any stream, as a TW5 list
 * (lar:///ha.ka.ba/memory/rulings/msg-papalohe-one-model).
 *
 * SEEN, WITHOUT FLAGS OR CLOCKS. An entry addressed to a stream counts as seen once an entry of the reading stream names it
 * directly in `caused-by` (direct, never transitive). `to` names a Spirit (`lares-alpha`), a place by its `lar:` address (here,
 * another island's space, or a realm-prefixed crossing: msg.names.another-island) or a repository's branch. The inbox reads
 * over the reader's view alone, so an entry behind another face's wall never counts.
 *
 * A LEAF: pure over the records a caller hands it. The filter operators (`filters/stream`: `[lares.clues[]]`, `[lares.inbox[]]`)
 * and the msg door (`msg-verbs`) read the same law here.
 *
 * Meme: lar:///engine.msg.lands
 */
import { parseTitleList } from "@lararium/mesh/field-form";
import { stageTitleOf } from "@lararium/mesh/stage-roots";
import { placelessTitle } from "@lararium/mesh/realm-prefix";
import { NOTE_MAX, isRepoAddress, pointerOf, readStream, type Pointer } from "./breath-grammar.js";

/** Where every stream's records stand: the stream class of the memory stage. */
export const STREAM_STAGE = stageTitleOf("stream/");

/** The title head a stream's own entries share: `lar:///ha.ka.ba/memory/stream/<pet>`. */
export function streamRootOf(stream: string): string {
  const read = readStream(stream);
  if (read === null) throw new Error(`stream-malformed: "${stream}" reads no pet name (lowercase, hyphen-joined, no #)`);
  return `${STREAM_STAGE}${read.pet}`;
}

/** An entry's title: the stream root, its birth hash's first eight hex, its slug. */
export const entryTitleOf = (stream: string, h8: string, slug: string): string => `${streamRootOf(stream)}-${h8}-${slug}`;

/**
 * A MSG CARRIES WHOLE WORDS (lar:///ha.ka.ba/memory/rulings/msg-carries-whole-words): a msg's words land multi-line and uncapped,
 * in its entry's text; its `note` field keeps the one line a log reads (`noteLineOf`). `NOTE_MAX` stays the ah's own law.
 * The line a msg's whole words read as in a log: their first non-blank line, cut to `NOTE_MAX` characters, an ellipsis marking
 * words beyond it. Pure.
 */
export function noteLineOf(words: string): string {
  const lines = words.split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter((l) => l !== "");
  const first = lines[0] ?? "";
  const chars = [...first];
  const more = lines.length > 1 || chars.length > NOTE_MAX;
  if (!more) return first;
  return `${chars.slice(0, NOTE_MAX - 2).join("").trimEnd()} …`;
}

/** One entry as the log graph reads it. */
export interface StreamEntry {
  readonly title: string;
  readonly stream: string;
  readonly causedBy: readonly string[];
  readonly to: string | null;
}

const fieldText = (value: unknown): string => (typeof value === "string" ? value : Array.isArray(value) ? value.map(String).join(" ") : "");

/**
 * An entry read off one record's fields, or null where the record stands as no entry: an entry carries a `stream` and a
 * `note`. A stream's root carries a `stream` and no `note`, so it never reads as an entry.
 */
export function entryOf(title: string, fields: Readonly<Record<string, unknown>> | undefined): StreamEntry | null {
  if (fields === undefined) return null;
  const stream = fieldText(fields["stream"]).trim();
  if (stream === "" || fieldText(fields["note"]).trim() === "") return null;
  const to = fieldText(fields["to"]).trim();
  return { title, stream, causedBy: causedByOf(fields), to: to === "" ? null : to };
}

/** The field a record names what it answers in: a TW5 list (lar:///ha.ka.ba/memory/rulings/msg-papalohe-one-model). */
export const CAUSED_BY = "caused-by";

/** The titles a record names in `caused-by`, entry or not: a return's `caused-by` may name a shrine pin. */
export const causedByOf = (fields: Readonly<Record<string, unknown>> | undefined): readonly string[] =>
  fields === undefined ? [] : Array.isArray(fields[CAUSED_BY]) ? (fields[CAUSED_BY] as unknown[]).map(String) : [...(parseTitleList(fieldText(fields[CAUSED_BY])) ?? [])];

/** A cause list in its canonical order: each title once, sorted, so a braid keys by its causes and never by the order a hand named them. */
export const canonicalCauses = (titles: readonly string[]): string[] => [...new Set(titles.map((t) => t.trim()).filter((t) => t !== ""))].sort();

/** A Spirit's shrine, where its msgs rest and under which each of its streams takes one more segment. */
const SHRINE_PREFIX = "lar:///ha.ka.ba/shrine/spirit/";

/**
 * True where an entry's `to` reaches the reader `me`: the Spirit or the branch it names, the Spirit's shrine, or one stream under
 * that shrine on any island (every stream of a Spirit writes the Spirit's one stream, so a letter to one arm reads in the pet's
 * inbox), and no other.
 */
export const addressedTo = (to: string | null, me: string): boolean => {
  if (to === null) return false;
  if (to === me) return true;
  const at = placelessTitle(to);
  const shrine = `${SHRINE_PREFIX}${me}`;
  return at === shrine || (at.startsWith(`${shrine}/`) && !at.slice(shrine.length + 1).includes("/"));
};

/** True where a stream writes as the reader `me`: the Spirit's one stream. */
export const writesAs = (stream: string, me: string): boolean => stream === me;

/**
 * THE INBOX: each entry of `candidates` addressed to `me` that no entry the reader writes (among `all`) names directly in `caused-by`,
 * ordered by title. The shape `[field:to<me>] :except[field:stream<me>get[caused-by]enlist-input[]]`.
 */
export function inboxOf(candidates: readonly StreamEntry[], all: readonly StreamEntry[], me: string): string[] {
  const seen = new Set<string>();
  // A repository branch writes no stream of its own: an entry any stream names in `caused-by` (a verdict) reads as seen.
  const repo = isRepoAddress(me);
  for (const entry of all) if (repo || writesAs(entry.stream, me)) for (const title of entry.causedBy) seen.add(title);
  return candidates.filter((entry) => addressedTo(entry.to, me) && !seen.has(entry.title)).map((entry) => entry.title).sort();
}

/** The tag `hum` leaves on each entry it folds into a shrine: the entry stays, and o-takiage may sweep it (comms-ux-enacts landing 17). */
export const ASH_READY = "ash-ready";

/** True where some entry a reader of `to` writes names `entry` directly in `caused-by`: an addressed entry read as seen. */
function seenBy(entry: StreamEntry, all: readonly StreamEntry[]): boolean {
  if (entry.to === null) return true;
  return all.some((other) => writesAs(other.stream, entry.to!) && other.causedBy.includes(entry.title));
}

/**
 * THE SETTLED ENTRIES (`hum`'s fold, comms-ux-enacts landing 17): each entry of `candidates` that a stream written as `me`
 * holds, that its addressee has seen (an entry with no `to` needs no reader), and that no unseen entry still answers (names it in
 * `caused-by`). Ordered by title. No clock decides; the same records answer the same set.
 */
export function settledOf(candidates: readonly StreamEntry[], all: readonly StreamEntry[], me: string): string[] {
  return candidates
    .filter((entry) => writesAs(entry.stream, me) && seenBy(entry, all))
    .filter((entry) => !all.some((other) => other.causedBy.includes(entry.title) && !seenBy(other, all)))
    .map((entry) => entry.title)
    .sort();
}

/**
 * THE CLUES (the clue view): each spirit turn lands an entry whose
 * `drift-ward` names the joint that breaks first on outside contact, beside the `about` it points at (`<title>@<hash>`). The
 * ledger stands as a VIEW over those entries, never as entries of its own:
 *
 *   open       no entry names the clue in `caused-by`, and its `about` still stands at the pinned hash
 *   contacted  some entry names it in `caused-by`; that entry's note carries the result
 *   moot       no entry names it, and its `about` title hashes otherwise, or stands nowhere
 *
 * A contact outranks a moved pin: once tested, the clue's answer stands in the history whatever its pointer did since. The pin
 * check rides `stands` (`pointer-stands` reads it off a wiki), so this leaf stays pure over what a caller hands it; no clock decides.
 */
export const CLUE_STATES = ["open", "contacted", "moot"] as const;
export type ClueState = (typeof CLUE_STATES)[number];

/** One clue: its entry, the `about` it points at, its ward's words. */
export interface StreamClue {
  readonly entry: StreamEntry;
  readonly about: string;
  readonly ward: string;
}

/** A clue read off one record's fields, or null where the record stands as no entry or carries no `drift-ward` and `about`. */
export function clueOf(title: string, fields: Readonly<Record<string, unknown>> | undefined): StreamClue | null {
  const entry = entryOf(title, fields);
  if (entry === null) return null;
  const about = fieldText(fields!["about"]).trim();
  const ward = fieldText(fields!["drift-ward"]).trim();
  return about === "" || ward === "" ? null : { entry, about, ward };
}

/** The entries (among `all`) that name the clue in `caused-by`: its contacts, ordered by title. */
export const contactsOf = (clue: StreamClue, all: readonly StreamEntry[]): string[] =>
  all.filter((other) => other.title !== clue.entry.title && other.causedBy.includes(clue.entry.title)).map((other) => other.title).sort();

/** A clue's state: contacted where an entry names it, else open while its pointer stands, else moot. */
export function clueStateOf(clue: StreamClue, all: readonly StreamEntry[], stands: (pointer: Pointer) => boolean): ClueState {
  if (contactsOf(clue, all).length > 0) return "contacted";
  return stands(pointerOf(clue.about)) ? "open" : "moot";
}

/**
 * THE CLUES IN ONE STATE: each clue of `candidates` in `state`, ordered by title. `stream` narrows to the clues one stream holds, and `about` to the clues whose pointer names that title (its
 * pin, where the narrowing names one, left off).
 */
export function cluesOf(
  candidates: readonly StreamClue[], all: readonly StreamEntry[], state: ClueState, stands: (pointer: Pointer) => boolean,
  narrow: { readonly stream?: string | null; readonly about?: string | null } = {},
): string[] {
  const about = narrow.about ? pointerOf(narrow.about).title : null;
  return candidates
    .filter((clue) => (narrow.stream ? writesAs(clue.entry.stream, narrow.stream) : true) && (about === null || pointerOf(clue.about).title === about))
    .filter((clue) => clueStateOf(clue, all, stands) === state)
    .map((clue) => clue.entry.title)
    .sort();
}
