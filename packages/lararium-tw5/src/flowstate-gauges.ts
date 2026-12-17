/**
 * flowstate-gauges — THE HERM'S GAUGE ENTRY PER ARM PER CYCLE (move 4).
 *
 * Each cycle the herm hands this the arms it reads (the mana ledger's burn per arm in percent per hour, the arm's commits,
 * returns and stalls) and the settled pace dial; each arm's entry lands under `lar:///ha.ka.ba/herm/floor/gauge/<holder>`.
 * `against` carries burn over pace (1 spends exactly at the pace; blank where no pace stands). An entry moves only where a field
 * moved, and the entries of arms that left the cycle go. The river shows these entries; this module only writes them.
 */
import { FLOOR_ROOT, type Fields, type LedgerWiki } from "./floor-ledger.js";

export const GAUGE_PREFIX = `${FLOOR_ROOT}/gauge/`;

/** What the herm reads of one arm in one cycle. */
export interface ArmReading { readonly burn: number; readonly commits: number; readonly returns: number; readonly stalls: number }

/** An arm's gauge title: the holder rides percent-encoded, so an address holder (`<pet>:<grant>/<bearing>`) stays one path segment. */
export const gaugeTitle = (arm: string): string => `${GAUGE_PREFIX}${encodeURIComponent(arm)}`;

/** One arm's entry for one cycle; `pace` is the settled pace dial or null. */
export function gaugeEntryOf(arm: string, r: ArmReading, pace: number | null, cycle: number): Fields {
  return {
    title: gaugeTitle(arm), arm, burn: String(r.burn), pace: pace === null ? "" : String(pace), against: pace === null || pace <= 0 ? "" : String(r.burn / pace),
    commits: String(r.commits), returns: String(r.returns), stalls: String(r.stalls), cycle: String(cycle),
  };
}

/** Write one cycle: each named arm's entry where a field moved, and remove the entries of arms the cycle stops naming. */
export function writeGauges(wiki: LedgerWiki, arms: Readonly<Record<string, ArmReading>>, pace: number | null, cycle: number): void {
  const named = new Set<string>();
  for (const [arm, reading] of Object.entries(arms)) {
    const entry = gaugeEntryOf(arm, reading, pace, cycle);
    named.add(entry["title"]!);
    const was = wiki.get(entry["title"]!);
    if (was && Object.entries(entry).every(([k, v]) => was[k] === v)) continue;
    wiki.put(entry);
  }
  for (const title of wiki.titles(GAUGE_PREFIX)) if (!named.has(title)) wiki.remove(title);
}
