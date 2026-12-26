/**
 * shrine-hearing — WHAT A STREAM OWES, READ OFF ITS SHRINE (lar:///ha.ka.ba/lares/api/pono/weave#/hearing, #/close), the leaf the
 * filter operator `[lares.owed[<reader>]]` reads (`filters/stream`).
 *
 * THE SHRINE HOLDS THE MSGS. A msg lands in its addressee's shrine in the one msg shape (`<shrine>/msg/hear/<h>`: `msg-to`,
 * `msg-from`, `caused-by` the entry that carries its whole words, its note), and the ewer pours each one whole into a breathing
 * stream once, on the ewer's own cursor. Hearing answers nothing: a msg stands owed to its reader until an entry the reader's stream
 * wrote (the entry's `from` naming that stream) names the msg, or the entry it carries, in `caused-by`.
 *
 * THE READER. A stream address (`lar://<island>/ha.ka.ba/shrine/spirit/<pet>/<bearing>`, the island's host dropped) reads the
 * msgs addressed to that stream or its shrine, from anyone but itself, and answers by the entries its own stream wrote. A bare pet
 * (a familiar, seated with no summons) reads its shrine's msgs and answers by any entry of its pet's stream.
 *
 * THE PARTNER FINDINGS (weave#/close). A return answers its partners first: of the msgs owed, the ones a sibling arm sent (another
 * stream of the same pet) whose note opens `finding:`.
 *
 * Pure over the records a caller hands it. No writer field, no seat cursor and no clock decides an answer; title order lists it.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/weave
 */
import { causedByOf } from "./msg-log.js";
import { readStream } from "./breath-grammar.js";
import { placelessTitle, qualifiedLarOf } from "@lararium/mesh/realm-prefix";
import { titleOfLar } from "@lararium/mesh/lar-uri-shape";

type Fields = Readonly<Record<string, unknown>>;

const SHRINE_PREFIX = "lar:///ha.ka.ba/shrine/spirit/";

/** A reader: its pet, its shrine, and the stream address it reads as (null where a pet reads whole). */
export interface Reader { readonly pet: string; readonly shrine: string; readonly stream: string | null }

const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/**
 * A SHRINE READS A STREAM ON ANY ISLAND AS ONE STREAM, so every compare below drops the place on purpose (`placelessTitle`): a
 * forge-placed stream breathes at `lar://forge/…` and its record rests at `lar:///…`.
 */

/** The reader a word names: a pet by the pet-name grammar, or a stream address under a shrine; null for every other word. */
export function readerOf(word: string): Reader | null {
  const w = word.trim();
  const at = placelessTitle(w);
  const m = /^lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/([a-z0-9][a-z0-9-]*)\/([a-z0-9][a-z0-9._-]*)$/.exec(at);
  if (m !== null) {
    if (readStream(m[1]!)?.pet !== m[1]) return null;
    return { pet: m[1]!, shrine: `${SHRINE_PREFIX}${m[1]}`, stream: at };
  }
  const read = readStream(w);
  return read === null || read.pet !== w ? null : { pet: w, shrine: `${SHRINE_PREFIX}${w}`, stream: null };
}

/** A finding opens its note with `finding:`. */
export const FINDING = /^\s*finding:/i;
export const isFinding = (note: string): boolean => FINDING.test(note);

/** An entry's id: the eight hex of its birth hash, read off its title; null where the title carries none. */
export function entryIdOf(title: string): string | null {
  const m = /\/memory\/stream\/[a-z0-9-]+?-([0-9a-f]{8})-[a-z0-9-]+$/.exec(title);
  return m === null ? null : m[1]!;
}

/** True where a msg's `msg-to` names the reader: its stream, its shrine, or its pet. */
const addressedTo = (to: string, reader: Reader): boolean => {
  const at = placelessTitle(to);
  return at === reader.shrine || to === reader.pet || (reader.stream !== null && at === reader.stream);
};

/** True where a sender's address names a sibling arm of the reader: another stream under the same shrine, in whatever wiki it stands. */
const sibling = (from: string, reader: Reader): boolean => {
  const lar = qualifiedLarOf(from), at = lar === null || lar.grant !== null ? from : titleOfLar(lar);
  return at.startsWith(`${reader.shrine}/`) && !at.slice(reader.shrine.length + 1).includes("/") && at !== reader.stream;
};

/**
 * THE OWED MSGS: each msg in the one msg shape addressed to `reader`, from anyone but the reader's own stream, that no entry the
 * reader's stream wrote answers in `caused-by` (naming the msg or the entry it carries). `findings` narrows to the partner
 * findings. Title order.
 */
export function owedOf(records: Iterable<readonly [string, Fields | undefined]>, reader: Reader, opts: { findings?: boolean } = {}): string[] {
  const msgs: Array<{ title: string; causes: readonly string[] }> = [];
  const answered = new Set<string>();
  for (const [title, fields] of records) {
    if (fields === undefined) continue;
    const to = text(fields["msg-to"]);
    if (to !== "") {
      const from = text(fields["msg-from"]);
      if (addressedTo(to, reader) && !(reader.stream !== null && placelessTitle(from) === reader.stream) &&
          !(opts.findings === true && !(sibling(from, reader) && isFinding(text(fields["note"]))))) {
        msgs.push({ title, causes: text(fields["stream"]) === "" ? causedByOf(fields) : [] });
      }
    }
    // AN ANSWER: an entry of the reader's pet, written by the reader's own stream where the reader names one.
    if (text(fields["stream"]) !== reader.pet || text(fields["note"]) === "") continue;
    if (reader.stream !== null && placelessTitle(text(fields["from"])) !== reader.stream) continue;
    for (const cause of causedByOf(fields)) answered.add(cause);
  }
  return msgs
    .filter((msg) => !answered.has(msg.title) && !msg.causes.some((cause) => answered.has(cause)))
    .map((msg) => msg.title)
    .sort();
}
