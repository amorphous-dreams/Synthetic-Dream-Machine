/**
 * stream-hearing — HOW A STREAM HEARS (lar:///ha.ka.ba/lares/api/pono/weave#/hearing, course S6), the leaf the filter operators
 * (`filters/stream`: `[lares.since[]]`, `[lares.crest[]]`, `[lares.unanswered[]]`) and the msg door read alike.
 *
 * THE CURSOR. A reader's seat record (`lar:///ha.ka.ba/kahua/memory/seat/<pet>/<n>`) carries a `heard` field naming the last
 * entry its reader heard. Every entry that entry's `prev` chain reaches counts as heard; the rest of the stream reads unread, in
 * chain order. No count rides the read and no clock orders it: a stream orders by its own `prev` edges, ties by title.
 *
 * THE WRITER. An entry's `writer` field names who wrote it (the seat's floor holder, `<pet>:<gesture>`); an entry with none reads
 * as written by its stream. Two bodies on one shared stream so read as two families.
 *
 * Pure over the records a caller hands it.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/weave
 */
import { parseTitleList } from "@lararium/mesh/field-form";
import { chainOf, isPetName, readStream } from "./stream-entries.js";

/** Where the wiki mirrors each seat card: the memory stage's seat class. */
export const SEAT_STAGE = "lar:///ha.ka.ba/kahua/memory/seat/";

/** The seat field that holds the reader's cursor. */
export const HEARD_FIELD = "heard";

/** One entry as hearing reads it: the log graph's edges, its note and its writer. */
export interface HeardEntry {
  readonly title: string;
  readonly stream: string;
  readonly prev: string | null;
  readonly re: readonly string[];
  readonly note: string;
  readonly writer: string;
}

const fieldText = (value: unknown): string => (typeof value === "string" ? value : Array.isArray(value) ? value.map(String).join(" ") : "");

/** A stream name read whole: a bare pet names its weave, the first instance (`weave` reads `weave#1`), as the msg door reads it. */
export function streamNamed(raw: string): string | null {
  const word = raw.trim();
  if (isPetName(word)) return `${word}#1`;
  return readStream(word) === null ? null : word;
}

/** The seat record a stream's reader holds by default: `seat/<pet>/<n>`. Null where the name reads no stream. */
export function seatOfStream(raw: string): string | null {
  const stream = streamNamed(raw);
  if (stream === null) return null;
  const read = readStream(stream)!;
  return `${SEAT_STAGE}${read.pet}/${read.n}`;
}

/** A seat named by its record title or by its instance (`pet#n`); null where the word names neither. */
export function seatNamed(raw: string): string | null {
  const word = raw.trim();
  if (word.startsWith(SEAT_STAGE)) return word;
  return readStream(word) === null ? null : seatOfStream(word);
}

/** An entry read for hearing, or null where the record stands as no entry (no `stream`, or no `note`). */
export function heardEntryOf(title: string, fields: Readonly<Record<string, unknown>> | undefined): HeardEntry | null {
  if (fields === undefined) return null;
  const stream = fieldText(fields["stream"]).trim();
  const note = fieldText(fields["note"]).trim();
  if (stream === "" || note === "") return null;
  const prev = fieldText(fields["prev"]).trim();
  const re = Array.isArray(fields["re"]) ? (fields["re"] as unknown[]).map(String) : [...(parseTitleList(fieldText(fields["re"])) ?? [])];
  const writer = fieldText(fields["writer"]).trim();
  return { title, stream, prev: prev === "" ? null : prev, re, note, writer: writer === "" ? stream : writer };
}

/**
 * A STREAM IN ITS OWN ORDER: the entries of `stream`, each after the entry its `prev` names. The depth along the chain orders
 * them, ties (a fork) by title; a `prev` naming nothing the stream holds starts a chain of its own. A hand-made cycle stops at
 * its first repeat.
 */
export function streamOrderOf(all: readonly HeardEntry[], stream: string): HeardEntry[] {
  const mine = all.filter((entry) => entry.stream === stream);
  const byTitle = new Map(mine.map((entry) => [entry.title, entry]));
  const depth = new Map<string, number>();
  const depthOf = (title: string): number => {
    const known = depth.get(title);
    if (known !== undefined) return known;
    const chain = chainOf(title, (t) => { const prev = byTitle.get(t)?.prev ?? null; return prev !== null && byTitle.has(prev) ? prev : null; });
    chain.forEach((t, i) => { if (!depth.has(t)) depth.set(t, chain.length - 1 - i); });
    return depth.get(title)!;
  };
  return [...mine].sort((a, b) => depthOf(a.title) - depthOf(b.title) || (a.title < b.title ? -1 : a.title > b.title ? 1 : 0));
}

/**
 * SINCE THE CURSOR: the entries of `stream` that the cursor's `prev` chain never reaches, in chain order. No cursor, or a cursor
 * naming no entry of the stream, hears nothing yet: the whole stream reads unread.
 */
export function sinceOf(all: readonly HeardEntry[], stream: string, cursor: string | null): HeardEntry[] {
  const order = streamOrderOf(all, stream);
  const byTitle = new Map(order.map((entry) => [entry.title, entry]));
  if (cursor === null || !byTitle.has(cursor)) return order;
  const heard = new Set(chainOf(cursor, (t) => { const prev = byTitle.get(t)?.prev ?? null; return prev !== null && byTitle.has(prev) ? prev : null; }));
  return order.filter((entry) => !heard.has(entry.title));
}
