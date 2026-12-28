/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/lar-ddate
type: application/javascript
module-type: filteroperator
\*/
/**
 * The one calendar a wiki reads, `lar.ddate`: the titles that come in are `ddate(1)`'s own words (`+FORMAT`, then day, month and year,
 * or none) and the operand names today as YYYY-MM-DD.
 *
 *   =[[+%A]] =19 =2 =2025 +[lar.ddate[2026-12-28]]   -> the weekday of the named day
 *   [lar.ddate[2026-12-28]]                          -> today's default line
 *
 * It reads no clock and draws no chance of its own: a `%.` draws from a door keyed on today, so a page renders the same words all day.
 * A line that names no day answers the words the terminal prints for it.
 */
import { readDdate, dayEntropy, DDATE_INVALID, DDATE_USAGE } from "@lararium/mesh/ddate";

type Source = (callback: (tiddler: unknown, title: string) => void) => void;

function ddate(source: Source, operator: { operand: string }): string[] {
  const argv: string[] = [];
  source((_tiddler, title) => argv.push(title));
  const [year = 0, month = 0, day = 0] = operator.operand.split("-").map(Number);
  const today = { year, month, day };
  const reading = readDdate(argv, today, dayEntropy(today));
  return [reading.kind === "ok" ? reading.text : reading.kind === "invalid" ? DDATE_INVALID : DDATE_USAGE];
}

export { ddate as "lar.ddate" };
