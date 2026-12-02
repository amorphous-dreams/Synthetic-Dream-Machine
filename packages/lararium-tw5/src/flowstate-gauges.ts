/**
 * flowstate-gauges — THE HERM'S GAUGE ROW PER ARM PER CYCLE (lar:///ha.ka.ba/kahua/memory/work/seat-depth, move 4).
 *
 * Each cycle the herm hands this the arms it reads (the mana ledger's burn per arm in percent per hour, the arm's commits,
 * hand-backs and stalls) and the settled pace dial; each arm's row lands under `lar:///ha.ka.ba/herm/floor/gauge/<holder>`.
 * `against` carries burn over pace (1 spends exactly at the pace; blank where no pace stands). A row moves only where a field
 * moved, and the rows of arms that left the cycle go. The river shows these rows; this module only writes them.
 */
import { FLOOR_ROOT, type Fields, type LedgerWiki } from "./floor-ledger.js";

export const GAUGE_PREFIX = `${FLOOR_ROOT}/gauge/`;

/** What the herm reads of one arm in one cycle. */
export interface ArmReading { readonly burn: number; readonly commits: number; readonly handbacks: number; readonly stalls: number }

/** An arm's gauge title: the holder rides percent-encoded, since `#` would read as a fragment. */
export const gaugeTitle = (arm: string): string => `${GAUGE_PREFIX}${encodeURIComponent(arm)}`;

/** One arm's row for one cycle; `pace` is the settled pace dial or null. */
export function gaugeRowOf(arm: string, r: ArmReading, pace: number | null, cycle: number): Fields {
  return {
    title: gaugeTitle(arm), arm, burn: String(r.burn), pace: pace === null ? "" : String(pace), against: pace === null || pace <= 0 ? "" : String(r.burn / pace),
    commits: String(r.commits), handbacks: String(r.handbacks), stalls: String(r.stalls), cycle: String(cycle),
  };
}

/** Write one cycle: each named arm's row where a field moved, and remove the rows of arms the cycle no longer names. */
export function writeGauges(wiki: LedgerWiki, arms: Readonly<Record<string, ArmReading>>, pace: number | null, cycle: number): void {
  const named = new Set<string>();
  for (const [arm, reading] of Object.entries(arms)) {
    const row = gaugeRowOf(arm, reading, pace, cycle);
    named.add(row["title"]!);
    const was = wiki.get(row["title"]!);
    if (was && Object.entries(row).every(([k, v]) => was[k] === v)) continue;
    wiki.put(row);
  }
  for (const title of wiki.titles(GAUGE_PREFIX)) if (!named.has(title)) wiki.remove(title);
}
