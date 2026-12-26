/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/stream
type: application/javascript
module-type: filteroperator
\*/
/**
 * stream — THE MSG GRAPH'S READS, as filter operators in the wiki VM:
 *
 *   [lares.inbox[<reader>]]            THE ONE INBOX (weave#/hearing; `shrine-hearing`): the letters resting on the reader's trail
 *                                      (a stream address or a person's trail: its own letters; a bare pet: the pet's letters; a
 *                                      repository branch) that no entry of the reader answers in `caused-by`
 *   [lares.inbox[<reader>],[findings]] of those, the partner findings a return answers first (weave#/close)
 *   [lares.clues[open]]                entries carrying `drift-ward` and `about` that no entry names in `caused-by`, the pin still standing
 *   [lares.clues[contacted]]           clues some entry names in `caused-by` (that entry's note carries the result)
 *   [lares.clues[moot]]                unnamed clues whose `about` moved off its pinned hash, or left
 *   [lares.clues[open],[skein]]        one stream's open clues
 *   [lares.clues[open],[],[<title>]]   the open clues whose `about` names that title, any stream
 *   [lares.living-lanes[]]             the input titles whose stream's lane lives: an open seat, or no landed `lane-head/<lane>` fact
 *                                      (`living-lanes`); a landed lane whose seat stands closed drops its streams from the profile's root
 *
 * Each reads its input titles (the whole wiki where the operator opens a run) as the candidates, and the whole wiki it runs on
 * as the graph, so a narrowed input (`[prefix[…]lares.inbox[…]]`) still reads every `caused-by` that names a candidate. At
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
import { CLUE_STATES, clueOf, cluesOf, entryOf, type ClueState, type StreamClue, type StreamEntry } from "../msg-log.js";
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

/** The answer, or under `!` the input titles it leaves out. */
const answered = (operator: TW5FilterOperator, titles: readonly string[], picked: readonly string[]): string[] => {
  if (operator.prefix !== "!") return [...picked];
  const held = new Set(picked);
  return titles.filter((title) => !held.has(title));
};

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

/** THE INBOX: the letters on the reader's trail that nothing answers; `findings` narrows to the partner findings. A word naming no reader answers nothing. */
function inbox(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki }): string[] {
  const reader = readerOf(operandAt(operator, 0) ?? "");
  const titles: string[] = [];
  source((_tiddler, title) => { titles.push(title); });
  if (reader === null) return answered(operator, titles, []);
  const records: Array<readonly [string, Fields]> = [];
  options.wiki.each((tiddler, title) => { records.push([title, tiddler.fields as Fields]); });
  const owed = owedOf(records, reader, { findings: operandAt(operator, 1) === "findings" });
  const held = new Set(titles);
  return answered(operator, titles, owed.filter((title) => held.has(title)));
}

export { inbox as "lares.inbox", clues as "lares.clues", livingLanes as "lares.living-lanes" };
