/**
 * wake-reads — what om reads beside the card, each compact at the wake's own aperture.
 *
 * THE INTENT DRIVES (lar:///ha.ka.ba/lares/api/pono/weave#/the-intent-drives): a Spirit's shrine holds its intent, and its
 * streams (`#/streams`, a view over the stream tiddlers `<shrine>/<stream>`) hold its OPEN ACTS; each stream wakes from that view
 * to claim one. The slot names its acts in either of two shapes a hand already writes:
 * inline, `(1) … (2) … (3) …` (each act ending at its line and its sentence), or as TiddlyWiki numbered lines (`# …`). An act whose text opens on `✓`, `✔`, `[x]`, `~~` (struck),
 * `done` or `landed` reads closed. The reader takes no clock and writes nothing; the line it gives back names the read that shows
 * the streams whole.
 */
import { stageTitleOf } from "@lararium/mesh/stage-roots";
import { streamsFilterOf, streamsSlotOf } from "@lararium/mesh/spirit-stack";
import type { UnfoldRank } from "@lararium/mesh/spirit-unfold";

/** Where a Spirit's open acts show: its shrine's streams view, `shrine/spirit/<pet>#/streams`. */
export const streamsOf = streamsSlotOf;
/** The read that shows a Spirit's streams whole: the view's filter over `<shrine>/<stream>`. */
export const streamsReadOf = (pet: string): string => `lares get filter='${streamsFilterOf(pet)}' recipe=default`;

export interface WorkAct { readonly n: number; readonly text: string; readonly open: boolean }

const CLOSED = /^(?:~~|✓|✔|\[x\]|done\b|landed\b)/i;
const actOf = (n: number, raw: string): WorkAct => {
  const text = raw.replace(/\s+/g, " ").replace(/[;,]\s*$/, "").trim();
  return { n, text, open: !CLOSED.test(text) };
};

/** The acts the streams' words name: its numbered lines where it carries any, else its inline `(n)` run. */
export function actsOf(text: string): WorkAct[] {
  const listed = text.split("\n").flatMap((line) => { const m = /^#\s+(.+)$/.exec(line); return m ? [m[1]!] : []; });
  if (listed.length > 0) return listed.map((line, i) => actOf(i + 1, line));
  // THE INLINE RUN: `(1)` opens it, and each next number in order opens the next act; the last runs to its sentence's end.
  const acts: WorkAct[] = [];
  let at = text.indexOf("(1) ");
  for (let n = 1; at >= 0; n++) {
    const from = at + `(${n}) `.length;
    const next = text.indexOf(`(${n + 1}) `, from);
    // AN INLINE ACT ENDS AT ITS LINE AND ITS SENTENCE: a later paragraph's prose, and its own acts, never ride inside it.
    let body = (next >= 0 ? text.slice(from, next) : text.slice(from)).split("\n")[0]!;
    const end = /\.(?:\s|$)/.exec(body);
    if (end) body = body.slice(0, end.index);
    acts.push(actOf(n, body));
    at = next;
  }
  return acts;
}

/** How many acts each rank names, and how many characters each act keeps; theme names every act whole. */
const ACT_GRAIN: Readonly<Record<UnfoldRank, { readonly acts: number; readonly chars: number }>> = Object.freeze({
  pulse: { acts: 0, chars: 0 }, beat: { acts: 3, chars: 60 }, measure: { acts: 5, chars: 120 }, arc: { acts: 8, chars: 240 }, theme: { acts: Infinity, chars: Infinity },
});
const cut = (text: string, chars: number): string => (text.length <= chars ? text : `${text.slice(0, Math.max(0, chars - 1)).trimEnd()}…`);

/**
 * The wake's one line for the streams: their open acts, compact at the rank, and the read that shows them whole. Streams that
 * name no act, or hold every act closed, say so; no streams (`null`) give no line.
 */
export function openActsLine(uri: string, acts: readonly WorkAct[] | null, rank: UnfoldRank, read: string = `lares get title=${uri} recipe=default aperture=arc`): string | null {
  if (acts === null) return null;
  if (acts.length === 0) return `The streams ${uri} name no numbered act ((1) … or # lines); read them: ${read}`;
  const open = acts.filter((a) => a.open);
  if (open.length === 0) return `In ${uri} every act (${acts.length}) reads closed; read what remains: ${read}`;
  const grain = ACT_GRAIN[rank];
  const shown = open.slice(0, grain.acts).map((a) => `(${a.n}) ${cut(a.text, grain.chars)}`);
  const more = open.length > shown.length && shown.length > 0 ? `; ${open.length - shown.length} more` : "";
  return `${open.length} open act${open.length === 1 ? "" : "s"} in ${uri} (claim one with a beat \`claims: <act>\`)${shown.length > 0 ? `: ${shown.join("; ")}${more}` : ""} · read it whole: ${read}`;
}

/**
 * THE ACTS THE CARD INLINES: each open act as `(n) text` on its own line, compact at the rank (the same grain `openActsLine` keeps),
 * and `scan`, the open acts' whole text for the card's affordance reader. Null where the rank names no act (pulse) or none stands open.
 */
export function openActLines(acts: readonly WorkAct[] | null, rank: UnfoldRank): { readonly lines: string; readonly scan: string } | null {
  if (acts === null) return null;
  const open = acts.filter((a) => a.open);
  const grain = ACT_GRAIN[rank];
  if (open.length === 0 || grain.acts === 0) return null;
  const shown = open.slice(0, grain.acts).map((a) => `(${a.n}) ${cut(a.text, grain.chars)}`);
  const more = open.length > shown.length ? [`… ${open.length - shown.length} more open: read the streams whole`] : [];
  return { lines: [...shown, ...more].join("\n"), scan: open.map((a) => a.text).join("\n") };
}

/** Who wrote an entry: its writer, else the stream or the seat that holds it, else a question mark the card never prints bare. */
export const authorOf = (fields: Readonly<Record<string, unknown>>): string => {
  for (const key of ["writer", "stream", "seat"]) {
    const word = String(fields[key] ?? "").trim();
    if (word !== "") return word;
  }
  return "?";
};

/**
 * COMMS VIA TIDDLYWIKI (lar:///ha.ka.ba/lares/api/pono/weave#/hearing): `[lares.heard[<stream>]]` answers the partner beats past the
 * seat's `heard` cursor, sliced by writer family at the reader's own pace. The wake names how many stand unread and each one's
 * writer and note, compact at the rank as the acts are; the read that shows them rides last. The read advances no cursor.
 */
export interface HeardBeat { readonly title: string; readonly fields: Readonly<Record<string, unknown>> }

/** The hearing read: the Spirit's one stream (its pet), and the seat whose cursor it reads where one is named. */
export const heardFilter = (stream: string, seat: string | null = null): string => `[lares.heard[${stream}]${seat === null ? "" : `,[${seat}]`}]`;

/** The close read (weave#/close): the partner findings on the stream no entry of the closer answers, the seat's holder closing. */
export const unansweredFilter = (stream: string, seat: string | null = null): string => `[lares.unanswered[${stream}]${seat === null ? "" : `,[${seat}]`}]`;

export function heardLine(stream: string, entries: readonly HeardBeat[] | null, rank: UnfoldRank, seat: string | null = null): string | null {
  if (entries === null) return null;
  if (entries.length === 0) return `Nothing unread on ${stream}: your heard cursor holds every partner beat.`;
  const grain = ACT_GRAIN[rank];
  const shown = entries.slice(0, grain.acts).map((entry) => {
    const note = String(entry.fields["note"] ?? "").replace(/\s+/g, " ").trim();
    return `${authorOf(entry.fields)}: ${cut(note, grain.chars)}`;
  });
  const more = entries.length > shown.length && shown.length > 0 ? `; ${entries.length - shown.length} more` : "";
  return `${entries.length} unread on ${stream}${shown.length > 0 ? `: ${shown.join("; ")}${more}` : ""} · read them: lares get filter='${heardFilter(stream, seat)}' recipe=default`;
}

/** Where each Spirit's heard cursor stands: the memory stage's seat class (the msg door's `heard=<pet>`). */
export const SEAT_PREFIX = stageTitleOf("seat/");
/**
 * The cursor record a stream reads: hearing's per-spirit cursor, `seat/<pet>/<pet>`, the record the msg door's `heard=<pet>`
 * moves (`@lararium/tw5/stream-hearing` `seatOfStream`). A stream breaking the pet-name grammar reads none.
 */
export function seatOf(stream: string): string | null {
  const m = /^([a-z0-9][a-z0-9-]*)$/.exec(stream.trim());
  return m === null ? null : `${SEAT_PREFIX}${m[1]}/${m[1]}`;
}
