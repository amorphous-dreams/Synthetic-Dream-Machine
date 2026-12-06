/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/stream
type: application/javascript
module-type: filteroperator
\*/
/**
 * stream — THE LOG GRAPH'S TWO READS, as filter operators in the wiki VM (lar:///ha.ka.ba/kahua/memory/course/comms-ux-enacts
 * landing 15):
 *
 *   [lares.heads[]]                    each stream's heads: an entry no other entry of its stream names as `prev`
 *   [lares.heads[lares-alpha#00003]]   one stream's heads; two read a fork
 *   [lares.inbox[lares-alpha#00003]]   entries addressed to that instance or its entity that no entry of its stream names in `re`
 *   [lares.inbox[lares-alpha]]         entries addressed to the entity or any instance, unseen by every instance's stream
 *   [lares.clues[open]]                entries carrying `drift-ward` and `about` that no entry names in `re`, the pin still standing
 *   [lares.clues[contacted]]           clues some entry names in `re` (that entry's note carries the result)
 *   [lares.clues[moot]]                unnamed clues whose `about` moved off its pinned hash, or left
 *   [lares.clues[open],[skein#1]]      one stream's open clues (an entity names every instance's)
 *   [lares.clues[open],[],[<title>]]   the open clues whose `about` names that title, any stream
 *   [lares.living-lanes[]]             the input titles whose stream's lane lives: an open seat, or no landed `lane-head/<lane>` fact
 *                                      (`living-lanes`); a landed lane whose seat stands closed drops its streams from the profile's root
 *   [<head>lares.chain[]]              that head, then each entry its `prev` names, back to the stream's first (landing 18)
 *   [lares.since[<stream>]]            that stream's entries past the reader's seat cursor (the seat's `heard` field), in chain
 *                                      order, no count (weave#/hearing); a second operand names the seat (`pet#n` or its record)
 *   [lares.heard[<stream>]]            the unread partner entries sliced by writer family through the nalu's crest, the depth
 *                                      the breathing gate sets at the reader's measured pace; the reader reads as the seat's holder
 *   [lares.fresh[<stream>],[<instance>]]  the Spirit stream's entries new to one instance (weave-shows-new): past the cursor its
 *                                      line in the Spirit's sibling record holds (`weave-heard`), the entries that instance wrote
 *                                      (`<pet>#<instance>`) left out; an instance with no line reads the whole stream new
 *   [lares.unanswered[<stream>]]       the partner findings on the stream no entry of the closer answers (weave#/close); a
 *                                      third operand names the closer, else the seat's holder closes
 *
 * Each reads its input titles (the whole wiki where the operator opens a run) as the candidates, and the whole wiki it runs on
 * as the graph, so a narrowed input (`[prefix[…]lares.heads[]]`) still reads every `prev` and `re` that names a candidate. At
 * the tiddler door the wiki holds the caller's view alone, so an entry behind another face's wall names nothing and counts for
 * nothing. `!` answers the input the operator would drop. No clock and no `modified` sort decides an answer
 * (`stream-entries`, the leaf the msg door reads too).
 *
 * ORDINARY MODULES: a layer re-seats either operator by seating a module tiddler at this title, as it re-seats any module
 * (comms-ux-enacts fork 16, mutability at the root).
 *
 * Meme: lar:///engine.msg.lands
 */
import type { TW5FilterOperator, TW5FilterSource, TW5Wiki } from "../types/tiddlywiki.js";
import { CLUE_STATES, chainOf, readStream, clueOf, cluesOf, entryOf, headsOf, inboxOf, type ClueState, type StreamClue, type StreamEntry } from "../stream-entries.js";
import { parseTitleList } from "@lararium/mesh/field-form";
import { livingLanesOf } from "../living-lanes.js";
import { pointerStands, type PinWiki } from "../pointer-stands.js";
import { sideOf } from "@lararium/mesh/spirit-shrine";
import { HEARD_FIELD, WEAVE_HEARD_FIELD, crestOf, depthOf, freshOf, heardCursorOf, heardEntryOf, paceOf, seatNamed, unansweredOf, seatOfStream, oldSeatOfStream, sinceOf, streamNamed, type HeardEntry } from "../stream-hearing.js";

type Fields = Readonly<Record<string, unknown>>;

/** Every entry the wiki holds, read once per operator run. */
function graphOf(wiki: TW5Wiki): StreamEntry[] {
  const out: StreamEntry[] = [];
  wiki.each((tiddler, title) => { const entry = entryOf(title, tiddler.fields as Fields); if (entry !== null) out.push(entry); });
  return out;
}

/** The input as entries, beside every input title (for `!`). */
function inputOf(source: TW5FilterSource, wiki: TW5Wiki): { titles: string[]; entries: StreamEntry[] } {
  const titles: string[] = [];
  const entries: StreamEntry[] = [];
  source((tiddler, title) => {
    titles.push(title);
    const entry = entryOf(title, (tiddler ?? wiki.getTiddler(title))?.fields as Fields | undefined);
    if (entry !== null) entries.push(entry);
  });
  return { titles, entries };
}

/** The answer, or under `!` the input titles it leaves out. */
const answered = (operator: TW5FilterOperator, titles: readonly string[], picked: readonly string[]): string[] => {
  if (operator.prefix !== "!") return [...picked];
  const held = new Set(picked);
  return titles.filter((title) => !held.has(title));
};

function heads(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki }): string[] {
  const { titles, entries } = inputOf(source, options.wiki);
  const stream = (operator.operand || "").trim();
  return answered(operator, titles, headsOf(entries, graphOf(options.wiki), stream === "" ? null : stream));
}

function inbox(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki }): string[] {
  const { titles, entries } = inputOf(source, options.wiki);
  const me = (operator.operand || "").trim();
  // AN INBOX NAMES ITS READER: no operand reads no one's, an empty answer rather than every entry addressed anywhere.
  return answered(operator, titles, me === "" ? [] : inboxOf(entries, graphOf(options.wiki), me));
}

/** The input as clues, beside every input title (for `!`). */
function cluesIn(source: TW5FilterSource, wiki: TW5Wiki): { titles: string[]; clues: StreamClue[] } {
  const titles: string[] = [];
  const clues: StreamClue[] = [];
  source((tiddler, title) => {
    titles.push(title);
    const clue = clueOf(title, (tiddler ?? wiki.getTiddler(title))?.fields as Fields | undefined);
    if (clue !== null) clues.push(clue);
  });
  return { titles, clues };
}

/**
 * THE CLUE VIEW: the first operand names the state (`open`, the default; `contacted`; `moot`), the second narrows to a stream (an
 * instance or an entity), the third to an `about` title. A state outside the three throws, since an empty answer for a typo would
 * read as a ledger with nothing open.
 */
function clues(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki }): string[] {
  const word = (operator.operand || "").trim() || "open";
  if (!(CLUE_STATES as readonly string[]).includes(word)) throw new Error(`lares.clues: unknown state "${word}"; states: ${CLUE_STATES.join(" · ")}`);
  // TiddlyWiki hands each operand resolved, as a string (`filters.js`); a spec object reads its value.
  const operand = (i: number): string | null => {
    const raw = (operator.operands as unknown[] | undefined)?.[i];
    const text = (typeof raw === "string" ? raw : typeof raw === "object" && raw !== null ? String((raw as { value?: unknown; text?: unknown }).value ?? (raw as { text?: unknown }).text ?? "") : "").trim();
    return text === "" ? null : text;
  };
  const { titles, clues: candidates } = cluesIn(source, options.wiki);
  const wiki = options.wiki as unknown as PinWiki;
  const picked = cluesOf(candidates, graphOf(options.wiki), word as ClueState, (pointer) => pointerStands(wiki, pointer), { stream: operand(1), about: operand(2) });
  return answered(operator, titles, picked);
}


function chain(source: TW5FilterSource, _operator: TW5FilterOperator, options: { wiki: TW5Wiki }): string[] {
  const prevOf = (title: string): string | null => {
    const prev = options.wiki.getTiddler(title)?.fields["prev"];
    return typeof prev === "string" && prev.trim() !== "" && options.wiki.getTiddler(prev.trim()) !== undefined ? prev.trim() : null;
  };
  const out: string[] = [];
  source((_tiddler, title) => { if (options.wiki.getTiddler(title) !== undefined) out.push(...chainOf(title, prevOf)); });
  return out;
}

/** The input titles whose stream's lane lives; `!` answers the input the operator would drop. */
function livingLanes(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki }): string[] {
  const wiki = options.wiki;
  const titles: string[] = [];
  source((_tiddler, title) => { titles.push(title); });
  const fieldsOf = (title: string): Fields | undefined => wiki.getTiddler(title)?.fields as Fields | undefined;
  const world = {
    get: fieldsOf,
    titles: (prefix: string): string[] => wiki.filterTiddlers(`[prefix[${prefix}]]`),
  };
  return answered(operator, titles, livingLanesOf(titles, fieldsOf, world));
}

/** Topic entries read over the visible causal graph. A supersedes edge itself establishes succession. */
function scent(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki }): string[] {
  const wiki = options.wiki;
  const graph = graphOf(wiki);
  const byTitle = new Map(graph.map(entry => [entry.title, entry]));
  const parents = (title: string): string[] => {
    const entry = byTitle.get(title);
    if (!entry) return [];
    const raw = wiki.getTiddler(title)?.fields["supersedes"];
    const supersedes = Array.isArray(raw) ? raw.map(String) : [...(parseTitleList(typeof raw === "string" ? raw : "") ?? [])];
    return [...(entry.prev ? [entry.prev] : []), ...entry.re, ...supersedes];
  };
  const ancestors = new Map<string, Set<string>>();
  for (const entry of graph) {
    const seen = new Set<string>([entry.title]);
    const todo = parents(entry.title);
    while (todo.length) { const title = todo.pop()!; if (seen.has(title)) continue; seen.add(title); todo.push(...parents(title)); }
    seen.delete(entry.title); ancestors.set(entry.title, seen);
  }
  const topic = (operator.operand || "").trim();
  const topical = graph.filter(e => topic !== "" && wiki.getTiddler(e.title)?.fields["topic"] === topic);
  const { titles, entries } = inputOf(source, wiki);
  const candidates = new Set(entries.map(e => e.title));
  const sorted = topical.filter(e => candidates.has(e.title)).sort((a, b) => {
    const d = (ancestors.get(b.title)?.size ?? 0) - (ancestors.get(a.title)?.size ?? 0);
    return d || (a.title < b.title ? -1 : a.title > b.title ? 1 : 0);
  });
  const strengths = new Map<string, string>();
  for (const entry of sorted) {
    const later = topical.filter(other => other.stream !== entry.stream && ancestors.get(other.title)?.has(entry.title));
    const replaced = topical.some(other => {
      if (!ancestors.get(other.title)?.has(entry.title)) return false;
      const raw = wiki.getTiddler(other.title)?.fields["supersedes"];
      return (Array.isArray(raw) ? raw.map(String) : [...(parseTitleList(typeof raw === "string" ? raw : "") ?? [])]).includes(entry.title);
    });
    strengths.set(entry.title, String(replaced ? 0 : Math.max(0.05, Math.pow(0.8, later.length))));
  }
  (wiki as unknown as Record<string, unknown>)["laresScentStrength"] = strengths;
  return answered(operator, titles, sorted.map(e => e.title));
}

/** An operand by its place, resolved to text (TiddlyWiki hands each resolved, as a string; a spec object reads its value). */
function operandAt(operator: TW5FilterOperator, i: number): string | null {
  const raw = (operator.operands as unknown[] | undefined)?.[i] ?? (i === 0 ? operator.operand : undefined);
  const text = (typeof raw === "string" ? raw : typeof raw === "object" && raw !== null ? String((raw as { value?: unknown; text?: unknown }).value ?? (raw as { text?: unknown }).text ?? "") : "").trim();
  return text === "" ? null : text;
}

/** Every entry the wiki holds, read for hearing. */
function heardGraphOf(wiki: TW5Wiki): HeardEntry[] {
  const out: HeardEntry[] = [];
  wiki.each((tiddler, title) => { const entry = heardEntryOf(title, tiddler.fields as Fields); if (entry !== null) out.push(entry); });
  return out;
}

/** The reading a hearing operator names: its stream, the reader's seat record and that seat's cursor. Null where no stream reads. */
function readingOf(operator: TW5FilterOperator, wiki: TW5Wiki): { stream: string; seat: string | null; cursor: string | null; reader: string } | null {
  const stream = streamNamed(operandAt(operator, 0) ?? "");
  if (stream === null) return null;
  const named = operandAt(operator, 1);
  const seat = named === null ? seatOfStream(stream) : seatNamed(named);
  const oldSeat = seat === null || named !== null ? null : oldSeatOfStream(stream);
  const fields = seat === null ? undefined : (wiki.getTiddler(seat) ?? (oldSeat === null ? undefined : wiki.getTiddler(oldSeat)))?.fields;
  const heard = String(fields?.[HEARD_FIELD] ?? "").trim();
  // THE READER: the seat's floor holder, the writer its beats carry; a seat with none reads as the stream itself.
  const holder = String(fields?.["holder"] ?? "").trim();
  return { stream, seat, cursor: heard === "" ? null : heard, reader: holder === "" ? stream : holder };
}

/** The input titles, kept in the order `picked` names them. */
function pickedFrom(source: TW5FilterSource, picked: readonly string[]): string[] {
  const input = new Set<string>();
  source((_tiddler, title) => { input.add(title); });
  return picked.filter((title) => input.has(title));
}

/** SINCE: the stream's entries past the reader's cursor, in chain order. No stream named answers nothing. */
function since(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki }): string[] {
  const reading = readingOf(operator, options.wiki);
  if (reading === null) return [];
  return pickedFrom(source, sinceOf(heardGraphOf(options.wiki), reading.stream, reading.cursor).map((entry) => entry.title));
}

/** HEARD: the unread partner families the reader's pace admits, family by family. */
function heard(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki }): string[] {
  const reading = readingOf(operator, options.wiki);
  if (reading === null) return [];
  const all = heardGraphOf(options.wiki);
  const depth = depthOf(paceOf(all, reading.stream, reading.reader));
  return pickedFrom(source, crestOf(sinceOf(all, reading.stream, reading.cursor), reading.reader, depth).map((entry) => entry.title));
}

/** UNANSWERED: the partner findings on the stream the closer has not answered, in chain order. The closer reads the third operand (the closing stream's holder), else the seat's holder. */
function unanswered(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki }): string[] {
  const reading = readingOf(operator, options.wiki);
  if (reading === null) return [];
  const closer = operandAt(operator, 2) ?? reading.reader;
  return pickedFrom(source, unansweredOf(heardGraphOf(options.wiki), reading.stream, closer).map((entry) => entry.title));
}

/** FRESH: the Spirit stream's entries new to one instance, in chain order; no stream or no instance named answers nothing. */
function fresh(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki }): string[] {
  const stream = streamNamed(operandAt(operator, 0) ?? "");
  const instance = operandAt(operator, 1);
  if (stream === null || instance === null) return [];
  const pet = readStream(stream)!.pet;
  const ledger = options.wiki.getTiddler(sideOf(pet))?.fields[WEAVE_HEARD_FIELD];
  const cursor = heardCursorOf(typeof ledger === "string" ? ledger : undefined, instance);
  return pickedFrom(source, freshOf(heardGraphOf(options.wiki), stream, cursor, `${pet}#${instance}`).map((entry) => entry.title));
}

export { fresh as "lares.fresh", since as "lares.since", heard as "lares.heard", unanswered as "lares.unanswered", scent, heads as "lares.heads", inbox as "lares.inbox", chain as "lares.chain", clues as "lares.clues", livingLanes as "lares.living-lanes" };
