/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/stream
type: application/javascript
module-type: filteroperator
\*/
/**
 * stream — THE LOG GRAPH'S TWO READS, as filter operators in the wiki VM:
 *
 *   [lares.heads[]]                    each stream's heads: an entry no other entry of its stream names as `prev`
 *   [lares.heads[lares-alpha]]         one stream's heads (a stream reads its Spirit's pet, never a `#`); two read a fork
 *   [lares.inbox[lares-alpha]]         entries addressed to that Spirit that no entry of its stream names in `caused-by`
 *   [lares.clues[open]]                entries carrying `drift-ward` and `about` that no entry names in `caused-by`, the pin still standing
 *   [lares.clues[contacted]]           clues some entry names in `caused-by` (that entry's note carries the result)
 *   [lares.clues[moot]]                unnamed clues whose `about` moved off its pinned hash, or left
 *   [lares.clues[open],[skein]]        one stream's open clues
 *   [lares.clues[open],[],[<title>]]   the open clues whose `about` names that title, any stream
 *   [lares.living-lanes[]]             the input titles whose stream's lane lives: an open seat, or no landed `lane-head/<lane>` fact
 *                                      (`living-lanes`); a landed lane whose seat stands closed drops its streams from the profile's root
 *   [<head>lares.chain[]]              that head, then each entry its `prev` names, back to the stream's first (landing 18)
 *   [lares.owed[<reader>]]             the msgs the reader's shrine holds for it (a stream address, or a pet) that no entry its
 *                                      stream wrote answers in `caused-by` (weave#/hearing; `shrine-hearing`)
 *   [lares.owed[<reader>],[findings]]  of those, the partner findings a return answers first (weave#/close)
 *
 * Each reads its input titles (the whole wiki where the operator opens a run) as the candidates, and the whole wiki it runs on
 * as the graph, so a narrowed input (`[prefix[…]lares.heads[]]`) still reads every `prev` and `caused-by` that names a candidate. At
 * the tiddler door the wiki holds the caller's view alone, so an entry behind another face's wall names nothing and counts for
 * nothing. `!` answers the input the operator would drop. No clock and no `modified` sort decides an answer
 * (`msg-log`, the leaf the msg door reads too).
 *
 * ORDINARY MODULES: a layer re-seats either operator by seating a module tiddler at this title, as it re-seats any module
 * (comms-ux-enacts fork 16, mutability at the root).
 *
 * Meme: lar:///engine.msg.lands
 */
import type { TW5FilterOperator, TW5FilterSource, TW5Wiki } from "../types/tiddlywiki.js";
import { CLUE_STATES, chainOf, clueOf, cluesOf, entryOf, headsOf, inboxOf, type ClueState, type StreamClue, type StreamEntry } from "../msg-log.js";
import { livingLanesOf } from "../living-lanes.js";
import { pointerStands, type PinWiki } from "../pointer-stands.js";
import { owedOf, readerOf } from "../shrine-hearing.js";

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

/** An operand by its place, resolved to text (TiddlyWiki hands each resolved, as a string; a spec object reads its value). */
function operandAt(operator: TW5FilterOperator, i: number): string | null {
  const raw = (operator.operands as unknown[] | undefined)?.[i] ?? (i === 0 ? operator.operand : undefined);
  const text = (typeof raw === "string" ? raw : typeof raw === "object" && raw !== null ? String((raw as { value?: unknown; text?: unknown }).value ?? (raw as { text?: unknown }).text ?? "") : "").trim();
  return text === "" ? null : text;
}

/** The input titles, kept in the order `picked` names them. */
function pickedFrom(source: TW5FilterSource, picked: readonly string[]): string[] {
  const input = new Set<string>();
  source((_tiddler, title) => { input.add(title); });
  return picked.filter((title) => input.has(title));
}

/** OWED: the msgs the reader's shrine holds that its stream has not answered; `findings` narrows to the partner findings. A word naming no reader answers nothing. */
function owed(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki }): string[] {
  const reader = readerOf(operandAt(operator, 0) ?? "");
  if (reader === null) return [];
  const records: Array<readonly [string, Fields]> = [];
  options.wiki.each((tiddler, title) => { records.push([title, tiddler.fields as Fields]); });
  return pickedFrom(source, owedOf(records, reader, { findings: operandAt(operator, 1) === "findings" }));
}

export { owed as "lares.owed", heads as "lares.heads", inbox as "lares.inbox", chain as "lares.chain", clues as "lares.clues", livingLanes as "lares.living-lanes" };
