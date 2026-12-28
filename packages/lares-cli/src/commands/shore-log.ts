/**
 * lares shore log — the vessel's log as records: one per distinct event (`@lararium/mesh/shore-log`).
 *
 *   lares shore log [kind=<k>] [held=true] [boot=<id>] [limit=<n>]
 *
 * The daemon wiki holds the event records and draws them (lar:///carriage.disk.logs); this door hands the line over whole and prints
 * the page.
 *
 * THE FLAT FALLBACK: a house that cannot draw a page (no vessel answers, or the face stands shut) leaves its log on this computer, and
 * that hour asks for it most. So this reads `run/vessel-live.log` (the live log's closing slice, one record per event) and the month
 * ash older boots folded into (`run/shore-ash/*.jsonl`), and names that it does on its first line. A fallback record carries no ack:
 * every one reads held.
 *
 * Meme: lar:///ha.ka.ba/lararium/api/disk-projection
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { larRuntimeHome, SHORE_ASH_DIR, VESSEL_LIVE_LOG } from "@lararium/node";
import {
  closingSlice, shoreLogHeld,
  type ShoreLogRecord,
} from "@lararium/mesh/shore-log";
import type { ParsedArgs } from "../parse-args.js";
import { emit, exitFor, refusalCode } from "../render.js";
import { verbFailure } from "../verb-call.js";
import { readRefusal } from "../house-reading.js";
import { askCard, printAnswer } from "./call.js";

/** A record as this command reads it: its ack beside it (null where none stands, or on the flat fallback). */
export type ShoreLogEntry = ShoreLogRecord & { readonly ack: number | null };

/** The query a line names. */
export interface ShoreLogQuery {
  readonly kind: string | null;
  readonly held: boolean;
  readonly boot: string | null;
}

/** A word a filter operand can carry whole: no bracket, no newline. */
const OPERAND = /^[^\][\n\r]{1,200}$/;

/** The query, or the usage fault that stops it. */
export function shoreLogQuery(args: ParsedArgs): ShoreLogQuery | { readonly usage: string } {
  const kind = args.options["kind"]?.trim() || null;
  const boot = args.options["boot"]?.trim() || null;
  if (kind !== null && !OPERAND.test(kind)) return { usage: `kind= names a kind (no brackets): "${kind}"` };
  if (boot !== null && !/^[0-9a-f]{1,32}$/.test(boot)) return { usage: `boot= names a boot id (hex, as \`lares shore log\` prints it): "${boot}"` };
  return { kind, held: args.flags["held"] === true, boot };
}

/** The entries a query keeps, newest event change first. */
export function selectShoreLog(entries: readonly ShoreLogEntry[], q: ShoreLogQuery): ShoreLogEntry[] {
  return entries
    .filter((r) => (q.kind === null || r.kind === q.kind) && (q.boot === null || r.boot === q.boot) && (!q.held || shoreLogHeld(r)))
    .sort((a, b) => (a.boot === b.boot ? b.lastSeq - a.lastSeq : 0));
}

/** The flat fallback: the live log's closing slice and every month's ash, each record held (no ack rides a flat file). */
export function readFlatShoreLog(runDir: string): { readonly entries: ShoreLogEntry[]; readonly sources: string[] } {
  const sources: string[] = [];
  const lines: string[] = [];
  const ashDir = join(runDir, SHORE_ASH_DIR);
  if (existsSync(ashDir)) {
    for (const name of readdirSync(ashDir).filter((n) => n.endsWith(".jsonl")).sort()) {
      const path = join(ashDir, name);
      try { lines.push(...readFileSync(path, "utf8").split("\n")); sources.push(path); } catch { /* an unreadable ash reads nothing */ }
    }
  }
  const live = join(runDir, VESSEL_LIVE_LOG);
  if (existsSync(live)) {
    try { lines.push(...readFileSync(live, "utf8").split("\n")); sources.push(live); } catch { /* an unreadable live log reads nothing */ }
  }
  return { entries: closingSlice(lines).map((r) => ({ ...r, ack: null })), sources };
}

/** One entry's line. */
export function shoreLogEntryLine(r: ShoreLogEntry): string {
  const held = shoreLogHeld(r) ? " held" : "";
  const subject = r.subject !== "" ? ` ${r.subject}` : "";
  return `${r.severity.padEnd(5)} ${r.kind}${subject} ×${r.count} seq ${r.firstSeq}..${r.lastSeq} boot ${r.boot}${held}\n      ${r.line}`;
}

/** The counts by kind, most first: the page's first rung. */
export function shoreLogKindCounts(entries: readonly ShoreLogEntry[]): Array<{ readonly kind: string; readonly records: number; readonly lines: number }> {
  const by = new Map<string, { records: number; lines: number }>();
  for (const r of entries) { const k = by.get(r.kind) ?? { records: 0, lines: 0 }; k.records++; k.lines += r.count; by.set(r.kind, k); }
  return [...by.entries()].map(([kind, v]) => ({ kind, ...v })).sort((a, b) => b.lines - a.lines || a.kind.localeCompare(b.kind));
}

/** Why the house drew no page: it stands dark, or its face stands shut. Null where it answered, or judged the line and refused it. */
const undrawn = (message: string, named: string | null): string | null =>
  named === "face-not-open" || readRefusal(message, named) !== "refused" ? message : null;

/** `lares shore log`. Exit: 0 read · 2 usage · 3 neither the house nor the flat fallback answered. */
export async function cmdShoreLog(args: ParsedArgs): Promise<number> {
  let dark: string;
  try {
    const answer = await askCard(args);
    if (answer.ok) return printAnswer(args, answer);
    const why = undrawn(answer.message, answer.named);
    if (why === null) {
      const code = refusalCode(answer.named ?? "");
      emit(args, { ok: false, requestId: answer.requestId, error: { code, message: answer.message }, human: () => console.error(`lares shore log: ${answer.message}`) });
      return exitFor(code);
    }
    dark = why;
  } catch (err) { dark = verbFailure(err).message; }
  return flatShoreLog(args, dark);
}

/** The log off this computer's own files, for the hour the house draws no page. */
function flatShoreLog(args: ParsedArgs, dark: string): number {
  const q = shoreLogQuery(args);
  if ("usage" in q) {
    emit(args, { ok: false, error: { code: "usage", message: q.usage }, human: () => console.error(`lares shore log: ${q.usage}`) });
    return exitFor("usage");
  }
  const unread = (message: string): number => {
    emit(args, { ok: false, error: { code: "unavailable", message }, human: () => console.error(`lares shore log: ${message}`) });
    return 3;
  };
  let runDir: string;
  try { runDir = larRuntimeHome(); } catch (err) {
    return unread(`no page drew (${dark}), and the flat fallback names no run dir (${err instanceof Error ? err.message : String(err)})`);
  }
  const flat = readFlatShoreLog(runDir);
  if (flat.sources.length === 0) return unread(`no page drew (${dark}), and no flat log stands at ${join(runDir, VESSEL_LIVE_LOG)}`);
  const kept = selectShoreLog(flat.entries, q);
  const kinds = shoreLogKindCounts(kept);
  emit(args, {
    ok: true,
    data: { source: "flat", fallback: { reason: dark, sources: flat.sources }, kinds, records: kept },
    human: () => {
      console.log(`no page drew (${dark}); reading the flat fallback: ${flat.sources.join(", ")}`);
      if (kept.length === 0) { console.log("no record answers this query"); return; }
      if (q.kind === null) for (const k of kinds) console.log(`${String(k.lines).padStart(7)} line(s) ${String(k.records).padStart(4)} record(s)  ${k.kind}`);
      for (const r of kept) console.log(shoreLogEntryLine(r));
    },
  });
  return 0;
}
