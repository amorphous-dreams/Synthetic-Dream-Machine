/**
 * shrine-hearing — THE ONE INBOX: what rests on a reader's trail that nothing answers (lar:///ha.ka.ba/lares/api/pono/weave#/hearing,
 * #/close), the leaf the filter operator `[lares.inbox[<reader>]]` reads (`filters/stream`) beside the msg door.
 *
 * A MSG RESTS ON ITS READER'S TRAIL, in the one msg shape (`<trail>/msg/hear/<h>`: `msg-to`, `msg-from`, its words, or the entry
 * that carries them in `caused-by`), and the ewer pours each one whole into a breathing stream once. Hearing answers nothing: a
 * msg stands until an entry written by its reader names it, or the entry it carries, in `caused-by`.
 *
 * WHO OWES WHAT. A stream (`lar://<island>/ha.ka.ba/shrine/spirit/<pet>/<bearing>`, the island's host dropped) owes the letters
 * to its own bearing, from anyone but itself, and answers by the entries its own stream wrote. A person's trail
 * (`lar:///ha.ka.ba/shrine/daemon/<key>`) reads the same way. A letter to the bare pet (its shrine) belongs to the pet: it is no
 * stream's debt, and any one stream's entry answers it for all; a bare pet reads those. A repository branch writes no stream,
 * so an entry any stream names in `caused-by` answers it.
 *
 * THE PARTNER FINDINGS (weave#/close). A return answers its partners first: of the letters its stream owes, the ones a sibling arm
 * sent (another stream of the same pet) whose note opens `finding:`.
 *
 * Pure over the records a caller hands it. No writer field, no seat cursor and no clock decides an answer; title order lists it.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/weave
 */
import { causedByOf } from "./msg-log.js";
import { isRepoAddress, readStream } from "./breath-grammar.js";
import { placelessTitle, qualifiedLarOf, titleOfLar } from "@lararium/mesh/realm-prefix";

type Fields = Readonly<Record<string, unknown>>;

const SHRINE_PREFIX = "lar:///ha.ka.ba/shrine/spirit/";
const TRAIL_PREFIX = "lar:///ha.ka.ba/shrine/daemon/";

/** A reader: the name its entries write as (`writer`), its shrine, and the stream or trail it reads as (null: a bare pet). */
export interface Reader { readonly writer: string; readonly shrine: string; readonly stream: string | null; readonly repo?: true }

const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/**
 * A SHRINE READS A STREAM ON ANY ISLAND AS ONE STREAM, so every compare below drops the place on purpose (`placelessTitle`): a
 * forge-placed stream breathes at `lar://forge/…` and its record rests at `lar:///…`.
 */

/** The reader a word names: a stream under a shrine, a person's trail, a bare pet or a repository branch; null for every other word. */
export function readerOf(word: string): Reader | null {
  const w = word.trim();
  const at = placelessTitle(w);
  const m = /^lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/([a-z0-9][a-z0-9-]*)\/([a-z0-9][a-z0-9._-]*)$/.exec(at);
  if (m !== null) {
    if (readStream(m[1]!)?.pet !== m[1]) return null;
    return { writer: m[1]!, shrine: `${SHRINE_PREFIX}${m[1]}`, stream: at };
  }
  // A bare pet's own shrine reads as the pet.
  const bare = at.startsWith(SHRINE_PREFIX) ? at.slice(SHRINE_PREFIX.length) : w;
  if (at.startsWith(TRAIL_PREFIX)) {
    const key = at.slice(TRAIL_PREFIX.length);
    return /^[^/#\s]+$/.test(key) ? { writer: `daemon-${key}`, shrine: at, stream: at } : null;
  }
  if (isRepoAddress(w)) return { writer: w, shrine: w, stream: null, repo: true };
  const read = readStream(bare);
  return read === null || read.pet !== bare ? null : { writer: bare, shrine: `${SHRINE_PREFIX}${bare}`, stream: null };
}

/** A finding opens its note with `finding:`. */
export const FINDING = /^\s*finding:/i;
export const isFinding = (note: string): boolean => FINDING.test(note);

/** An entry's id: the eight hex of its birth hash, read off its title; null where the title carries none. */
export function entryIdOf(title: string): string | null {
  const m = /\/memory\/stream\/[a-z0-9-]+?-([0-9a-f]{8})-[a-z0-9-]+$/.exec(title);
  return m === null ? null : m[1]!;
}

/** True where a letter's address names the reader: a stream or trail by its own address alone, a bare pet by its pet or shrine. */
const addressedTo = (to: string, reader: Reader): boolean => {
  if (reader.stream !== null) return placelessTitle(to) === reader.stream;
  return to === reader.writer || placelessTitle(to) === reader.shrine;
};

/** True where a sender's address names a sibling arm of the reader: another stream under the same shrine, in whatever wiki it stands. */
const sibling = (from: string, reader: Reader): boolean => {
  const lar = qualifiedLarOf(from), at = lar === null || lar.grant !== null ? from : titleOfLar(lar);
  return at.startsWith(`${reader.shrine}/`) && !at.slice(reader.shrine.length + 1).includes("/") && at !== reader.stream;
};

/**
 * THE INBOX: each letter addressed to `reader`, from anyone but the reader's own stream, that no entry of the reader answers in
 * `caused-by` (naming the letter or the entry it carries). `findings` narrows to the partner findings. Title order.
 */
export function owedOf(records: Iterable<readonly [string, Fields | undefined]>, reader: Reader, opts: { findings?: boolean } = {}): string[] {
  const msgs: Array<{ title: string; causes: readonly string[] }> = [];
  const answered = new Set<string>();
  for (const [title, fields] of records) {
    if (fields === undefined) continue;
    // A branch reads the entry itself: nothing delivers a letter to a repository.
    const to = text(fields["msg-to"]) || (reader.repo === true ? text(fields["to"]) : "");
    if (to !== "") {
      const from = text(fields["msg-from"]);
      if (addressedTo(to, reader) && !(reader.stream !== null && placelessTitle(from) === reader.stream) &&
          !(opts.findings === true && !(sibling(from, reader) && isFinding(text(fields["note"]))))) {
        msgs.push({ title, causes: text(fields["stream"]) === "" ? causedByOf(fields) : [] });
      }
    }
    // AN ANSWER: an entry of the reader's writer, from the reader's own stream where it names one.
    if ((reader.repo !== true && text(fields["stream"]) !== reader.writer) || text(fields["stream"]) === "" || text(fields["note"]) === "") continue;
    if (reader.stream !== null && placelessTitle(text(fields["from"])) !== reader.stream) continue;
    for (const cause of causedByOf(fields)) answered.add(cause);
  }
  return msgs
    .filter((msg) => !answered.has(msg.title) && !msg.causes.some((cause) => answered.has(cause)))
    .map((msg) => msg.title)
    .sort();
}
