/**
 * stream-hearing — HOW A STREAM HEARS (lar:///ha.ka.ba/lares/api/pono/weave#/hearing, course S6), the leaf the filter operators
 * (`filters/stream`: `[lares.since[]]`, `[lares.heard[]]`, `[lares.unanswered[]]`) and the msg door read alike.
 *
 * THE CURSOR. A reader's seat record (`lar:///ha.ka.ba/kahua/memory/seat/<pet>/<n>`) carries a `heard` field naming the last
 * entry its reader heard. Every entry that entry's `prev` chain reaches counts as heard; the rest of the stream reads unread, in
 * chain order. No count rides the read and no clock orders it: a stream orders by its own `prev` edges, ties by title.
 *
 * THE WRITER. An entry's `writer` field names who wrote it (the seat's floor holder, `<pet>:<gesture>`); an entry with none reads
 * as written by its stream. Two bodies on one shared stream so read as two families.
 *
 * THE CREST. Unread entries group into families by writer, each family ordered by its first entry; the nalu's own crest
 * (`wave-crest`'s `takeCrest`) takes whole families off the head while the next still fits the depth, so no crest cuts inside a
 * family and the first family rides whatever it weighs. The depth comes from the breathing gate (`gate-tuning`) at the reader's
 * measured pace, read off the stream in entries rather than milliseconds: the entries that pass between the reader's own beats
 * stand as its flush cost, and its partners' entries since its first beat stand as the arrivals. A reader with fewer than two
 * beats measures nothing yet and crests one family.
 *
 * Pure over the records a caller hands it.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/weave
 */
import { parseTitleList } from "@lararium/mesh/field-form";
import { OLD_STAGE_ROOT, stageTitleOf, startsWithStage } from "@lararium/mesh/stage-roots";
import { GateMeter, breathingGate, type GateMeasure } from "@lararium/mesh/gate-tuning";
import { takeCrest } from "@lararium/mesh/wave-crest";
import { chainOf, isPetName, readStream } from "./stream-entries.js";

/** Where the wiki mirrors each seat card: the memory stage's seat class. */
export const SEAT_STAGE = stageTitleOf("seat/");
/** The prior era's seat class: read, never written. */
export const OLD_SEAT_STAGE = `${OLD_STAGE_ROOT}seat/`;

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

/** The seat record under the prior era's root, where a seat stands there. */
export function oldSeatOfStream(raw: string): string | null {
  const seat = seatOfStream(raw);
  return seat === null ? null : `${OLD_SEAT_STAGE}${seat.slice(SEAT_STAGE.length)}`;
}

/** A seat named by its record title or by its instance (`pet#n`); null where the word names neither. */
export function seatNamed(raw: string): string | null {
  const word = raw.trim();
  if (startsWithStage(word, "seat/")) return word;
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

/**
 * THE FAMILIES: `entries` grouped by writer, each family in the order its entries came, the families ordered by each one's
 * first entry.
 */
export function familiesOf(entries: readonly HeardEntry[]): HeardEntry[][] {
  const byWriter = new Map<string, HeardEntry[]>();
  for (const entry of entries) {
    const family = byWriter.get(entry.writer);
    if (family === undefined) byWriter.set(entry.writer, [entry]); else family.push(entry);
  }
  return [...byWriter.values()];
}

/**
 * THE READER'S PACE, measured off the stream through the nalu's own meter (`GateMeter`), one entry standing as one unit of time:
 * each gap between two of the reader's beats runs as a flush span, every partner entry after its first beat arrives, and the
 * span runs from that first beat to the stream's end. Null where the reader has beaten fewer than twice, or heard no partner.
 */
export function paceOf(all: readonly HeardEntry[], stream: string, reader: string): GateMeasure | null {
  const order = streamOrderOf(all, stream);
  const born = order.findIndex((entry) => entry.writer === reader);
  if (born < 0) return null;
  const meter = new GateMeter(born);
  let last = born;
  order.forEach((entry, i) => {
    if (i <= born) return;
    if (entry.writer === reader) { meter.ran(i - last); last = i; } else meter.arrived(1);
  });
  return meter.measured(order.length);
}

/** The depth a reader crests at: the breathing gate's depth at its pace (one, unmeasured). */
export const depthOf = (pace: GateMeasure | null): number => breathingGate(pace).depth;

/**
 * THE CREST: whole partner families off the head of `unread` (the reader's own beats left out), while the running count with the
 * next family still fits `depth`; the first family always rides. Answers the crest's entries, family by family.
 */
export function crestOf(unread: readonly HeardEntry[], reader: string, depth: number): HeardEntry[] {
  const queue = familiesOf(unread.filter((entry) => entry.writer !== reader));
  const limit = Number.isFinite(depth) && depth >= 1 ? Math.floor(depth) : 1;
  return takeCrest(queue, (family) => ({ count: family.length }), { count: limit, bytes: Number.POSITIVE_INFINITY, ops: Number.POSITIVE_INFINITY }).flat();
}

/**
 * THE CLOSE'S DEBT (weave#/close). A finding opens its note with `finding:`; its id reads the eight hex its title carries
 * (`<root>-<h8>-<slug>`). A partner's finding stands answered once any entry the closer writes, in any stream, names it in `re`
 * or quotes its id or its whole title in the note.
 */
export const FINDING = /^\s*finding:/i;
export const isFinding = (note: string): boolean => FINDING.test(note);

/** An entry's id: the eight hex of its birth hash, read off its title; null where the title carries none. */
export function entryIdOf(title: string): string | null {
  const m = /\/memory\/stream\/[a-z0-9-]+?-([0-9a-f]{8})-[a-z0-9-]+$/.exec(title);
  return m === null ? null : m[1]!;
}

/** True where `answer` names `finding` in `re` or quotes its id or title. */
const answers = (answer: HeardEntry, finding: HeardEntry): boolean => {
  if (answer.re.includes(finding.title) || answer.note.includes(finding.title)) return true;
  const id = entryIdOf(finding.title);
  return id !== null && answer.note.includes(id);
};

/**
 * THE UNANSWERED FINDINGS: each partner finding (written by anyone but `closer`) anywhere on the stream that no entry `closer`
 * writes answers. In chain order. The closer's own findings never bind its close. The cursor paces hearing and never clears a
 * debt: streams sharing a seat share its cursor, so any beat moves it past a finding nobody answered (last-close, finding 420328b4).
 */
export function unansweredOf(all: readonly HeardEntry[], stream: string, closer: string): HeardEntry[] {
  const mine = all.filter((entry) => entry.writer === closer);
  return streamOrderOf(all, stream)
    .filter((entry) => entry.writer !== closer && isFinding(entry.note))
    .filter((finding) => !mine.some((answer) => answers(answer, finding)));
}

/**
 * THE WEAVE'S PER-INSTANCE CURSOR (weave-shows-new). One small field on the Spirit's sibling record holds it, a line per
 * instance (`<instance> <last entry heard>`), never a record per read. An instance hears the Spirit's stream through its own
 * line: the entries past that entry's `prev` chain that another writer wrote.
 */
export const WEAVE_HEARD_FIELD = "weave-heard";
/** The most instances the ledger keeps; the newest-moved stay. */
export const WEAVE_HEARD_CAP = 16;

/** The ledger a field holds, in the order its lines stand (the oldest-moved first). */
export function heardLedgerOf(raw: string | undefined): Array<{ instance: string; title: string }> {
  return String(raw ?? "").split("\n").flatMap((line) => {
    const m = /^(\S+) (\S.*)$/.exec(line.trim());
    return m === null ? [] : [{ instance: m[1]!, title: m[2]!.trim() }];
  });
}

/** The cursor one instance holds in a ledger, or null where it has heard nothing. */
export const heardCursorOf = (raw: string | undefined, instance: string): string | null => heardLedgerOf(raw).find((row) => row.instance === instance)?.title ?? null;

/**
 * The ledger with `instance` moved to `title`, that instance last (newest-moved). Past the cap the oldest-moved line leaves, but
 * a line whose instance stands awake (`live`) stays: a returning live instance never reads the whole stream new.
 */
export function heardLedgerMove(raw: string | undefined, instance: string, title: string, live: ReadonlySet<string> = new Set()): string {
  const rows = [...heardLedgerOf(raw).filter((row) => row.instance !== instance), { instance, title }];
  let over = rows.length - WEAVE_HEARD_CAP;
  const kept = rows.filter((row, i) => {
    if (over <= 0 || i === rows.length - 1 || live.has(row.instance)) return true;
    over--;
    return false;
  });
  return kept.map((row) => `${row.instance} ${row.title}`).join("\n");
}

/** True where moving a cursor from `current` to `proposed` goes forward along `order` (the stream in chain order); a title the order never read counts as newer. */
export function movesForward(order: readonly string[], current: string | null, proposed: string): boolean {
  const at = current === null ? -1 : order.indexOf(current);
  if (at < 0) return true;
  const to = order.indexOf(proposed);
  return to < 0 || to > at;
}

/**
 * THE ENTRIES NEW TO ONE INSTANCE: the stream's entries past its cursor in chain order, the ones its own `writer` (`<pet>#<instance>`)
 * wrote left out. No cursor reads the whole stream new.
 */
export const freshOf = (all: readonly HeardEntry[], stream: string, cursor: string | null, own: string | null): HeardEntry[] =>
  sinceOf(all, stream, cursor).filter((entry) => own === null || entry.writer !== own);
