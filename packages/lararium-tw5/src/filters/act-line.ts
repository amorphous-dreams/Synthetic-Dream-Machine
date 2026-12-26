/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/act-line
type: application/javascript
module-type: filteroperator
\*/
/**
 * lar.act-line — the line a person copies to run an act this page cannot run: the terminal's own spelling for `handler/host`,
 * the MCP seat's `act(…)` call for `handler/seat`.
 *
 *   [[lar:///face.spirit.wakes]lar.act-line:typed<title>,<door>]    the words typed into a card: `arg.<name>` fields of <title>
 *   [[lar:///face.spirit.wakes]lar.act-line:answer<title>,<door>]   the params the door bound: the `answer` field of <title>
 *
 * <door> names the wiki beside the face that holds the carrier; blank for this wiki's own. A carrier this wiki cannot find, or
 * one the page runs, answers nothing.
 */
import { renderCall, seatsOf, skinLine, skinOmits, type HasLine } from "../affordance-lines.js";
import { argSpokenOn, skinLines, spellsOf, takesLines, type TextOf } from "../affordance-read.js";
import { callReaderOf, handlerOf, type CallReader } from "../modules/call.js";
import type { TW5FilterOperator, TW5FilterSource, TW5Wiki } from "../types/tiddlywiki.js";

export type ActRuns = "host" | "seat";

/**
 * WHO RUNS AN ACT THE PAGE CANNOT: `host` where the page's own surface takes a terminal's door, `seat` where a skin line names
 * one or where every skin the carrier wears is the MCP seat's own. Null where the page's door runs it.
 */
export function runsOf(reader: CallReader, address: string): ActRuns | null {
  const handler = handlerOf(reader, address, "tw5");
  if (handler !== null) return handler;
  const lines = skinLines(reader.textOf, address).filter((line) => line.entity === "skin");
  return lines.length > 0 && lines.every((line) => line.params["handler"] === "seat") ? "seat" : null;
}

/** The surface whose words a card speaks: the door that runs the act, else the page's own. */
export const surfaceRunning = (runs: ActRuns | null): "cli" | "mcp" | "tw5" => (runs === "host" ? "cli" : runs === "seat" ? "mcp" : "tw5");

/** The `#/takes` args a card speaks for the door that runs the act. */
export function argsRunning(textOf: TextOf, address: string, runs: ActRuns | null): HasLine[] {
  const surface = surfaceRunning(runs);
  const omitted = skinOmits(skinLine(skinLines(textOf, address), surface));
  return takesLines(textOf, address).filter((line) => argSpokenOn(line, surface, omitted));
}

/** The runnable line for one act and its words: a blank word stays off, and so does a word the carrier already defaults to. */
export function actLineOf(reader: CallReader, address: string, said: Readonly<Record<string, unknown>>): string | null {
  const runs = runsOf(reader, address);
  if (runs === null) return null;
  const textOf = reader.textOf;
  const args: Array<readonly [string, string | true]> = [];
  for (const line of argsRunning(textOf, address, runs)) {
    const value = said[line.name];
    if (value === undefined || value === null || value === "") continue;
    const word = typeof value === "object" ? JSON.stringify(value) : String(value);
    if (word === line.params["default"]) continue;
    args.push([line.name, word]);
  }
  if (runs === "seat") {
    const named = args.map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(", ");
    return `act(address=${JSON.stringify(address)}${named === "" ? "" : `, args={${named}}`})`;
  }
  const spells = spellsOf(textOf, address, "cli") ?? `lares ${address}`;
  return renderCall("cli", spells, { address, args }, skinLine(skinLines(textOf, address), "cli"), seatsOf(takesLines(textOf, address)));
}

declare const $tw: { lares?: { wikis?: { get(word: string): { wiki?: unknown } | null } } } | undefined;

/** The words a record carries for the call: its typed `arg.<name>` fields, or the params its answer bound. */
function saidBy(wiki: TW5Wiki, from: string, title: string): Record<string, unknown> {
  const fields = (wiki.getTiddler(title) as { fields?: Record<string, unknown> } | undefined)?.fields ?? {};
  if (from === "typed") return Object.fromEntries(Object.entries(fields).filter(([key]) => key.startsWith("arg.")).map(([key, value]) => [key.slice(4), value]));
  try { return (JSON.parse(String(fields["answer"] ?? "{}")) as { params?: Record<string, unknown> }).params ?? {}; } catch { return {}; }
}

const operandText = (o: unknown): string =>
  typeof o === "string" ? o : String((o as { value?: string; text?: string } | undefined)?.value ?? (o as { text?: string } | undefined)?.text ?? "");

export function actLine(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki }): string[] {
  const said = saidBy(options.wiki, operator.suffix ?? "typed", operandText(operator.operands[0]));
  const door = operandText(operator.operands[1]).trim();
  const holder = door === "" ? options.wiki : (typeof $tw === "undefined" ? undefined : $tw?.lares?.wikis?.get(door)?.wiki);
  if (holder === undefined) return [];
  const reader = callReaderOf(holder as Parameters<typeof callReaderOf>[0]);
  const out: string[] = [];
  source((_tiddler, address: string) => { const line = actLineOf(reader, address, said); if (line !== null) out.push(line); });
  return out;
}

export { actLine as "lar.act-line" };
