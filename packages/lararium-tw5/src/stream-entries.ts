/**
 * stream-entries — ONE ENTITY, MANY STREAMS, ONE LOG GRAPH (carrier lar:///engine.msg.lands).
 *
 * A stream holds one Spirit's log, named by its pet alone (`lares-alpha`): every stream of a Spirit writes the Spirit's one
 * stream and acts as the Spirit, and what tells two writers apart rides each entry's `bearing` field (the ha.ka.ba bearing the
 * writer takes), never a counter (lar:///ha.ka.ba/memory/rulings/one-meaning-per-symbol: `#` marks a slot, never an instance).
 * Every parser here refuses `#` in a stream name. Its root record stands at `lar:///ha.ka.ba/memory/stream/<pet>` and names the
 * stream's face; each entry lands as one record at `<root>-<h8>-<slug>`, where `h8` reads the first eight hex of the SHA-256
 * over the entry's birth fields and never recomputes, so an edit of its note keeps its title. Every title holds four path
 * segments past the root (`memory/stream/<x>`), the seed's URI anatomy, and reads as a two-segment stage path
 * (`stream/<x>`), the stage meme law.
 *
 * TWO EDGES, NEVER ONE. `prev` names the one entry before it in its own stream; `re` names zero or more entries it answers or
 * braids, in any stream. A stream's HEAD reads as an entry no other entry of that stream names as `prev`: no clock and no
 * `modified` sort decides it, so two writers on one stream leave two heads, a fork the next writer names.
 *
 * SEEN, WITHOUT FLAGS OR CLOCKS. An entry addressed to a stream counts as seen once an entry of the reading stream names it
 * directly in `re` (direct, never transitive). `to` names a Spirit (`lares-alpha`), a place by its `lar:` address (here,
 * another island's space, or a realm-prefixed crossing: msg.names.another-island) or a repository's branch. The inbox reads
 * over the reader's view alone, so an entry behind another face's wall never counts.
 *
 * A LEAF: pure over the records a caller hands it. The filter operators (`filters/stream`: `[lares.heads[]]`, `[lares.inbox[]]`)
 * and the msg door (`msg-verbs`) read the same law here.
 *
 * Meme: lar:///engine.msg.lands
 */
import { parseTitleList } from "@lararium/mesh/field-form";
import { stageTitleOf } from "@lararium/mesh/stage-roots";
import { refSplit } from "@lararium/mesh/spirit-summons";
import { qualifiedLarOf } from "@lararium/mesh/realm-prefix";

/** Where every stream's records stand: the stream class of the memory stage. */
export const STREAM_STAGE = stageTitleOf("stream/");

/** The longest note an entry carries, in characters: one line, the role law. */
export const NOTE_MAX = 300;

/** One segment of a name: lowercase letters and digits, hyphen-joined (the stage path segment). */
const SEGMENT = "[a-z0-9]+(?:-[a-z0-9]+)*";
const PET_NAME = new RegExp(`^${SEGMENT}$`);
/** A bearing: a three-term `ha.ka.ba` root, bare or under a `lar:` URI (local or session form), a path and a slot past it optional. */
const BEARING = new RegExp(`^(?:lar://[^/\\s]*/)?${SEGMENT}\\.${SEGMENT}\\.${SEGMENT}(?:/[^\\s#]*)?(?:#\\S*)?$`);
/** A repository's branch, named industry-style (a Go module@version): `<host>/<owner>/<repo>@<branch>`, the branch a wave lands
 *  on. The host carries a dot and may carry a port; the path carries two segments or more (a group's subgroup); the branch may
 *  carry slashes (`spirit/x`). */
const REPO_BRANCH = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::[0-9]+)?(?:\/[A-Za-z0-9._-]+){2,}@[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/;

/** A stream's name read: the pet it names. Null where the name breaks the pet-name grammar (a `#` among it: `#` carries the slot). */
export function readStream(raw: string): { readonly pet: string } | null {
  const word = raw.trim();
  return PET_NAME.test(word) ? { pet: word } : null;
}

/** True where a name reads a bare pet: the Spirit, and the one stream every stream of it writes. */
export const isPetName = (raw: string): boolean => PET_NAME.test(raw.trim());

/** True where a `to` names a repository's branch (`github.com/<owner>/<repo>@develop`): no stream writes as it (talos-gates). */
export const isRepoAddress = (raw: string): boolean => REPO_BRANCH.test(raw);

/** A handle petname as a `<who>@<slug>` word speaks it (who-at-island); a session form's `alias:grant` reads as none. */
const HANDLE_WORD = /^[a-z][a-z0-9-]{0,62}$/;

/**
 * True where a `to` names a PLACE by its `lar:` address (msg.names.another-island): a hostless `lar:///<root>/…` (here), an
 * island's space `lar://<slug>/<root>/…` or `lar://<who>@<slug>/…`, or a realm-prefixed crossing `<realm>:lar://<slug>/…`, its
 * path opening on a three-term bearing root, read through the one parser (`@lararium/mesh` `readQualifiedLar`). A speaker's
 * session form (`lar://alias:grant@host/…`) names a turn's speaker, never a place, and reads as none. Kilo's `wire` pass reads the
 * space through the island book when the entry lands; this reads the grammar alone.
 */
export function isPlaceAddress(raw: string): boolean {
  const lar = qualifiedLarOf(raw.trim());
  return lar !== null && (lar.who === null || HANDLE_WORD.test(lar.who)) && (lar.slug !== null || lar.owner === null);
}

/** True where a `to` names a Spirit (`lares-alpha`), a place by its `lar:` address, or a repository's branch. */
export const isAddress = (raw: string): boolean => PET_NAME.test(raw) || isPlaceAddress(raw) || isRepoAddress(raw);

/** True where a word reads a bearing: a three-term `ha.ka.ba` root, bare or under a `lar:` URI (`spirit.names.drop-the-hash`). */
export const isBearing = (raw: string): boolean => BEARING.test(raw.trim());

/** A stream's root record title: `lar:///ha.ka.ba/memory/stream/<pet>`. */
export function streamRootOf(stream: string): string {
  const read = readStream(stream);
  if (read === null) throw new Error(`stream-malformed: "${stream}" reads no pet name (lowercase, hyphen-joined, no #)`);
  return `${STREAM_STAGE}${read.pet}`;
}

/** An entry's slug: lowercase words, hyphen-joined, the first few of the source (a given slug, or the note), never empty. */
export function slugOf(source: string): string {
  const words = source.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean).slice(0, 6);
  let slug = "";
  for (const word of words) {
    const next = slug === "" ? word : `${slug}-${word}`;
    if (next.length > 48) break;
    slug = next;
  }
  return slug === "" ? "msg" : slug;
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

/** The fault a note carries, or null where it lands: one line, `NOTE_MAX` characters or fewer, never blank. */
export function noteFault(note: string): "note-needed" | "note-one-line" | "note-too-long" | null {
  if (note.trim() === "") return "note-needed";
  if (/[\r\n]/.test(note)) return "note-one-line";
  return [...note].length > NOTE_MAX ? "note-too-long" : null;
}

/** One entry as the log graph reads it. */
export interface StreamEntry {
  readonly title: string;
  readonly stream: string;
  readonly prev: string | null;
  readonly re: readonly string[];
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
  const prev = fieldText(fields["prev"]).trim();
  const to = fieldText(fields["to"]).trim();
  const re = Array.isArray(fields["re"]) ? (fields["re"] as unknown[]).map(String) : [...(parseTitleList(fieldText(fields["re"])) ?? [])];
  return { title, stream, prev: prev === "" ? null : prev, re, to: to === "" ? null : to };
}

/** The titles a record names in `re`, entry or not: a return's `re` may name a shrine pin. */
export const reOf = (fields: Readonly<Record<string, unknown>> | undefined): readonly string[] =>
  fields === undefined ? [] : Array.isArray(fields["re"]) ? (fields["re"] as unknown[]).map(String) : [...(parseTitleList(fieldText(fields["re"])) ?? [])];

/**
 * THE HEADS: each entry of `candidates` that no entry of its own stream (among `all`) names as `prev`, ordered by stream, then
 * title. `stream` narrows to one stream's heads; absent, every stream's.
 */
export function headsOf(candidates: readonly StreamEntry[], all: readonly StreamEntry[], stream?: string | null): string[] {
  const named = new Set<string>();
  for (const entry of all) if (entry.prev !== null) named.add(`${entry.stream}\u0000${entry.prev}`);
  return candidates
    .filter((entry) => (stream ? entry.stream === stream : true) && !named.has(`${entry.stream}\u0000${entry.title}`))
    .sort((a, b) => (a.stream === b.stream ? (a.title < b.title ? -1 : a.title > b.title ? 1 : 0) : a.stream < b.stream ? -1 : 1))
    .map((entry) => entry.title);
}

/**
 * THE CHAIN (comms-ux-enacts landing 18, the stream view): a head, then the entry its `prev` names, and on back, until a `prev`
 * names nothing the wiki holds. A cycle stops at the first title it would repeat, so a hand-made loop renders once and never
 * hangs. Flat, never recursive: a long stream walks no deeper than a short one.
 */
export function chainOf(head: string, prevOf: (title: string) => string | null): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (let at: string | null = head; at !== null && !seen.has(at); at = prevOf(at)) { seen.add(at); out.push(at); }
  return out;
}

/** True where an entry's `to` reaches the reader `me`: the Spirit or the branch it names, and no other. */
export const addressedTo = (to: string | null, me: string): boolean => to !== null && to === me;

/** True where a stream writes as the reader `me`: the Spirit's one stream. */
export const writesAs = (stream: string, me: string): boolean => stream === me;

/**
 * THE INBOX: each entry of `candidates` addressed to `me` that no entry the reader writes (among `all`) names directly in `re`,
 * ordered by title. The shape `[field:to<me>] :except[field:stream<me>get[re]enlist-input[]]`.
 */
export function inboxOf(candidates: readonly StreamEntry[], all: readonly StreamEntry[], me: string): string[] {
  const seen = new Set<string>();
  // A repository branch writes no stream of its own: an entry any stream names in `re` (a verdict) reads as seen.
  const repo = isRepoAddress(me);
  for (const entry of all) if (repo || writesAs(entry.stream, me)) for (const title of entry.re) seen.add(title);
  return candidates.filter((entry) => addressedTo(entry.to, me) && !seen.has(entry.title)).map((entry) => entry.title).sort();
}

/** The tag `hum` leaves on each entry it folds into a shrine: the entry stays, and o-takiage may sweep it (comms-ux-enacts landing 17). */
export const ASH_READY = "ash-ready";

/** True where some entry a reader of `to` writes names `entry` directly in `re`: an addressed entry read as seen. */
function seenBy(entry: StreamEntry, all: readonly StreamEntry[]): boolean {
  if (entry.to === null) return true;
  return all.some((other) => writesAs(other.stream, entry.to!) && other.re.includes(entry.title));
}

/**
 * THE SETTLED ENTRIES (`hum`'s fold, comms-ux-enacts landing 17): each entry of `candidates` that a stream written as `me`
 * holds, that stands as no head of its stream, that its addressee has seen (an entry with no `to` needs no reader), and that no
 * unseen entry still answers (names it in `re`). A head stays out: the stream's next entry follows it. Ordered by title. No clock
 * decides; the same records answer the same set.
 */
export function settledOf(candidates: readonly StreamEntry[], all: readonly StreamEntry[], me: string): string[] {
  const heads = new Set(headsOf(all, all));
  return candidates
    .filter((entry) => writesAs(entry.stream, me) && !heads.has(entry.title) && seenBy(entry, all))
    .filter((entry) => !all.some((other) => other.re.includes(entry.title) && !seenBy(other, all)))
    .map((entry) => entry.title)
    .sort();
}

/**
 * THE CLUES (the clue view): each spirit turn lands an entry whose
 * `drift-ward` names the joint that breaks first on outside contact, beside the `about` it points at (`<title>@<hash>`). The
 * ledger stands as a VIEW over those entries, never as entries of its own:
 *
 *   open       no entry names the clue in `re`, and its `about` still stands at the pinned hash
 *   contacted  some entry names it in `re`; that entry's note carries the result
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

/** A pointer read: the title it names and the hash it pins, null where the word names no hash. */
export interface Pointer {
  readonly title: string;
  readonly hash: string | null;
}

/** `<title>@<hash>` split on the last `@` whose tail holds no `/` (a session form's authority keeps its own `@`); a bare title pins nothing. */
export function pointerOf(raw: string): Pointer {
  const { head, hash } = refSplit(raw);
  return { title: head, hash };
}

/** A clue read off one record's fields, or null where the record stands as no entry or carries no `drift-ward` and `about`. */
export function clueOf(title: string, fields: Readonly<Record<string, unknown>> | undefined): StreamClue | null {
  const entry = entryOf(title, fields);
  if (entry === null) return null;
  const about = fieldText(fields!["about"]).trim();
  const ward = fieldText(fields!["drift-ward"]).trim();
  return about === "" || ward === "" ? null : { entry, about, ward };
}

/** The entries (among `all`) that name the clue in `re`: its contacts, ordered by title. */
export const contactsOf = (clue: StreamClue, all: readonly StreamEntry[]): string[] =>
  all.filter((other) => other.title !== clue.entry.title && other.re.includes(clue.entry.title)).map((other) => other.title).sort();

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
