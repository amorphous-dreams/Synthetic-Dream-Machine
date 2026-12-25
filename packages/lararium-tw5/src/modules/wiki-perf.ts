/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/wiki-perf
type: application/javascript
module-type: global
\*/
/**
 * wiki-perf: ONE WIKI'S READING OF THE THREAD IT RUNS ON, behind TiddlyWiki's own switch.
 *
 * The engine builds `$tw.perf` from the `Performance` its global modules export, before it compiles its first filter; the last
 * title wins, so this one stands in every house wiki. `$:/config/Performance/Instrumentation` (Control Panel, Settings) reading
 * `yes` hands each compiled filter and each page draw to it; any other value leaves them as the engine made them. The switch acts as
 * the wiki boots and again whenever it moves (`perf-switch`).
 *
 * What it hears goes to the ledger the host keeps for this thread (`@lararium/mesh/thread-share`), beside the Repo's own timings:
 * the engine's stock timer reaches for a `window` no island holds. Each reading rests in one tiddler, `WIKI_PERF`, that the next
 * overwrites, so any door, filter or watch reads it on any vessel. A plain TiddlyWiki, with no host ledger, keeps the stock class's ways.
 */
import type { ShareLine, ThreadReading, ThreadShare } from "@lararium/mesh/thread-share";

type Fn = (this: unknown, ...args: unknown[]) => unknown;
interface StockPerformance { readonly enabled: boolean; measure(name: string, fn: Fn): Fn; report(name: string, fn: Fn): Fn; log(): void }

declare const $tw: {
  readonly perf: StockPerformance;
  readonly wiki: { addTiddler(fields: Record<string, string>): void; getTiddlerText(title: string, fallback: string): string };
  /** The host's ledger for this thread (`bootWithHostBridge`); a plain TiddlyWiki stands none. */
  readonly larariumThread?: (hear: (reading: ThreadReading) => void) => ThreadShare;
};
declare const require: (title: string) => { Performance: new (enabled: boolean) => StockPerformance };
const { Performance: Stock } = require("$:/core/modules/utils/performance.js");

/** The latest reading. `$:/state/`: it stays in this wiki's memory, off every document and mirror. */
export const WIKI_PERF = "$:/state/lares/perf";

const seconds = (ms: number): string => (ms / 1000).toFixed(2);
const table = (head: string, lines: readonly ShareLine[]): string =>
  [`|!seconds |!runs |!${head} |`, ...lines.map((l) => `|${seconds(l.ms)} |${l.runs} |\`\`${l.name.replace(/[|`]/g, " ")}\`\` |`)].join("\n");

/** A reading as the tiddler that carries it. */
function perfRecord(r: ThreadReading): Record<string, string> {
  return {
    title: WIKI_PERF,
    "worked-ms": r.workedMs.toFixed(0),
    "longest-ms": (r.longest?.ms ?? 0).toFixed(0),
    longest: r.longest?.name ?? "",
    text: `${table("each job, with all it called", r.jobs)}\n\n${table("each name's own time", r.parts)}`,
  };
}

export class Performance extends Stock {
  private readonly share: ThreadShare | undefined;
  constructor(enabled: boolean) {
    super(enabled);
    // The reading lands after the job that ended the stride has returned, so no filter meets a wiki that moves beneath it.
    if (enabled) this.share = $tw.larariumThread?.((r) => { void Promise.resolve().then(() => { if ($tw.perf.enabled) $tw.wiki.addTiddler(perfRecord(r)); }); });
  }
  /** Each filter the engine compiles passes here. */
  override measure(name: string, fn: Fn): Fn {
    const share = this.share;
    if (share === undefined) return super.measure(name, fn);
    const said = name.replace(/\s+/g, " ").slice(0, 160);
    return function (...args) { return share.hold(said, () => fn.apply(this, args)); };
  }
  /** Each draw and redraw of a page passes here. */
  override report(name: string, fn: Fn): Fn { return this.share === undefined ? super.report(name, fn) : this.measure(name, fn); }
  override log(): void { if (this.share === undefined) super.log(); else console.log($tw.wiki.getTiddlerText(WIKI_PERF, "no reading yet")); }
}
