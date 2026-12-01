/**
 * `lares rite tend` — one host-side rite over the two tends that keep every harness seat aligned.
 *
 * It composes `lares home tend` (the operator's homes) and `lares repo tend` (the checkout's seat) through their one row
 * engine (`../reality-tunnel/engine.ts`, the items of `../commands/tunnel-door.ts`); it copies neither. DRY by default: every row
 * prints with its state (aligned, would write, refused), grouped by host (claude, codex, copilot, git, ...). `yes=true` writes
 * the rows that differ; a second `yes=true` run writes nothing and says so.
 *
 * Exit: 0 aligned (or nothing left to write), 3 when this run wrote, 1 when a dry read finds rows it would write, and a named
 * refusal otherwise (`rite-tend-refused` exit 1; `rite-tend-unreachable` exit 4; `usage` exit 2). Every refusal names its cure.
 *
 * Meme: lar:///ha.ka.ba/lares/afford/rite.tend.aligns
 */
import type { LaresMcpCommand } from "../mcp-resolve.js";
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { repoRoot } from "@lararium/mesh/node";
import { EXIT, Ledger, read, tend, type Item, type Row } from "../reality-tunnel/engine.js";
import { homeLedgerDir, repoLedgerDir } from "../reality-tunnel/places.js";
import { homeItems, repoItems } from "../reality-tunnel/catalog.js";
import { resolveHomes, type Homes } from "../reality-tunnel/homes.js";
import { hostLocker, radiusLock } from "../reality-tunnel/lock.js";
import { emit } from "../render.js";
import type { ParsedArgs } from "../parse-args.js";
import { libraryWorkspace, tendMirrors, type MirrorRow } from "./library-tend.js";

export type TendState = "aligned" | "would-write" | "wrote" | "refused" | "unreachable" | "absent";

export interface TendRow {
  readonly radius: "home" | "repo" | "library";
  readonly id: string;
  readonly host: string;
  readonly path: string;
  readonly state: TendState;
  readonly detail: string;
  /** The command that cures a refused or unreachable row. */
  readonly cure?: string;
}

/** What a run stands on: the checkout, the homes, and the ledgers (a suite names scratch ones). */
export interface TendPorts {
  readonly repo: string;
  readonly homes: Homes;
  readonly homeLedger: string;
  readonly repoLedger: string;
  /** False keeps Claude's seat to a read of its store (a suite never calls the claude CLI). */
  readonly claudeCli?: boolean;
  /** The familiar whose hooks the home tend seats; absent keeps the seated one. */
  readonly familiar?: string | null;
  /** The lares MCP spawn the seat rows carry; absent resolves it from the checkout (a suite names a fixed one). */
  readonly mcp?: LaresMcpCommand | null;
  readonly library?: (yes: boolean) => MirrorRow[];
}

/** What the line narrows or forces. */
export interface TendOpts { readonly yes: boolean; readonly force: boolean; readonly radius: "both" | "home" | "repo" }

export const livePorts = (repo: string): TendPorts =>
  ({ repo, homes: resolveHomes({ persist: true }), homeLedger: homeLedgerDir(), repoLedger: repoLedgerDir(repo), library: (yes) => tendMirrors(libraryWorkspace(), undefined, yes) });

const stateOf = (r: Row): TendState => r.state === "drift" ? "would-write" : r.state === "foreign" ? "refused" : r.state;

function cureOf(radius: "home" | "repo", r: Row, repo: string): string | undefined {
  const root = radius === "repo" ? ` root=${repo}` : "";
  if (r.state === "foreign") return `read the bytes at ${r.path}; to let the house take them, run: lares ${radius} tend force=true${root} yes=true`;
  if (r.state === "unreachable") return `${r.detail}; install or start that host, then run: lares rite tend yes=true`;
  return undefined;
}

const rowOf = (radius: "home" | "repo", r: Row, repo: string, state: TendState = stateOf(r)): TendRow => {
  const cure = cureOf(radius, r, repo);
  return { radius, id: r.id, host: r.host, path: r.path, state, detail: r.detail, ...(cure === undefined ? {} : { cure }) };
};

/** The two radii's items; the home's rows aim at the same checkout the repo's do. */
function itemsOf(ports: TendPorts): Array<{ radius: "home" | "repo"; items: Item[]; ledger: Ledger }> {
  return [
    { radius: "home", items: homeItems({ repo: ports.repo, homes: ports.homes, ...(ports.claudeCli === undefined ? {} : { claudeCli: ports.claudeCli }), familiar: ports.familiar ?? null, ...(ports.mcp === undefined ? {} : { mcp: ports.mcp }) }), ledger: new Ledger(ports.homeLedger) },
    { radius: "repo", items: repoItems(ports.repo), ledger: new Ledger(ports.repoLedger) },
  ];
}

export interface TendReport { readonly rows: TendRow[]; readonly wrote: number; readonly code: number; readonly refusal?: { code: string; message: string } }

/** Read every row (dry) or tend every row (`yes`), and judge the whole by the exit contract. */
export async function tendReport(ports: TendPorts, o: TendOpts): Promise<TendReport> {
  const rows: TendRow[] = [];
  let wrote = 0;
  const { yes } = o;
  for (const { radius, items, ledger } of itemsOf(ports)) {
    if (o.radius !== "both" && o.radius !== radius) continue;
    if (!yes) { for (const r of read(items, ledger)) rows.push(rowOf(radius, r, ports.repo)); continue; }
    const res = await tend(items, ledger, { force: o.force, lock: hostLocker, radiusLock });
    wrote += res.wrote.length;
    for (const r of res.rows) rows.push(rowOf(radius, r, ports.repo));
    // A row a host refused or failed to change reads off the tend's own lists, apart from the settled rows.
    for (const f of res.failed) {
      const at = rows.findIndex((x) => x.radius === radius && x.id === f.id);
      const failed: TendRow = { radius, id: f.id, host: at >= 0 ? rows[at]!.host : "?", path: at >= 0 ? rows[at]!.path : "", state: "unreachable", detail: f.detail, cure: `${f.detail}; fix that host, then run: lares rite tend yes=true` };
      if (at >= 0) rows[at] = failed; else rows.push(failed);
    }
    // Rows that drifted before and read aligned now are the ones this run wrote.
    const wroteIds = new Set(res.wrote.map((w) => /\(([^)]+)\)$/.exec(w)?.[1]).filter((x): x is string => x !== undefined));
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!;
      if (row.radius === radius && row.state === "aligned" && (wroteIds.has(row.id) || res.wrote.includes(row.path))) rows[i] = { ...row, state: "wrote" };
    }
  }
  if (o.radius === "both" && ports.library !== undefined) {
    try {
      for (const row of ports.library(yes)) {
        const cure = row.state === "unreachable" ? `resolve ${row.detail}, then run: lares library tend` : undefined;
        rows.push({ radius: "library", id: row.name, host: "library", path: row.path, state: row.state, detail: row.detail, ...(cure === undefined ? {} : { cure }) });
        if (row.state === "wrote") wrote++;
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      rows.push({ radius: "library", id: "library", host: "library", path: "", state: "unreachable", detail, cure: detail });
    }
  }
  const refused = rows.filter((r) => r.state === "refused"), unreachable = rows.filter((r) => r.state === "unreachable");
  if (unreachable.length > 0) return { rows, wrote, code: EXIT.unreachable, refusal: { code: "rite-tend-unreachable", message: `${unreachable.length} row(s) stand unreachable: ${unreachable.map((r) => r.id).join(", ")}; cure: ${unreachable[0]!.cure}` } };
  if (refused.length > 0) return { rows, wrote, code: EXIT.drift, refusal: { code: "rite-tend-refused", message: `${refused.length} row(s) hold bytes the house does not own: ${refused.map((r) => r.id).join(", ")}; cure: ${refused[0]!.cure}` } };
  if (wrote > 0) return { rows, wrote, code: EXIT.foreign };
  if (rows.some((r) => r.state === "would-write")) return { rows, wrote, code: EXIT.drift };
  return { rows, wrote, code: EXIT.aligned };
}

const GLYPH: Record<TendState, string> = { aligned: "aligned", "would-write": "would write", wrote: "wrote", refused: "refused", unreachable: "unreachable", absent: "absent" };

/** The rows grouped by host, one line each. */
export function tendLines(rows: readonly TendRow[]): string[] {
  const hosts = [...new Set(rows.map((r) => r.host))].sort();
  const out: string[] = [];
  for (const h of hosts) {
    out.push(`${h}:`);
    for (const r of rows.filter((x) => x.host === h)) {
      out.push(`  ${GLYPH[r.state].padEnd(11)} ${r.id}${r.state === "aligned" || r.state === "absent" ? "" : ` · ${r.detail}`}`);
      if (r.cure !== undefined) out.push(`              cure: ${r.cure}`);
    }
  }
  return out;
}

/** `lares rite tend [yes=true] [force=true] [radius=repo|home] [familiar=<pet>] [json=true] [root=<checkout>]` */
export async function riteTend(args: ParsedArgs, portsOf: (repo: string) => TendPorts = livePorts): Promise<number> {
  const rootOpt = typeof args.options["root"] === "string" && args.options["root"].trim() !== "" ? resolve(args.options["root"].trim()) : null;
  if (rootOpt !== null && !(existsSync(rootOpt) && statSync(rootOpt).isDirectory())) {
    const message = `root=${rootOpt} names no directory; cure: lares rite tend root="$(git rev-parse --show-toplevel)"`;
    emit(args, { ok: false, error: { code: "usage", message }, human: () => console.error(`lares rite tend: ${message}`) });
    return EXIT.usage;
  }
  const yes = args.flags["yes"] === true;
  const radiusWord = typeof args.options["radius"] === "string" ? args.options["radius"].trim() : "both";
  if (radiusWord !== "both" && radiusWord !== "home" && radiusWord !== "repo") {
    const message = `radius=${radiusWord} names no radius; cure: lares rite tend radius=repo, radius=home, or leave radius off for both`;
    emit(args, { ok: false, error: { code: "usage", message }, human: () => console.error(`lares rite tend: ${message}`) });
    return EXIT.usage;
  }
  const familiar = typeof args.options["familiar"] === "string" && args.options["familiar"].trim() !== "" ? args.options["familiar"].trim() : null;
  const report = await tendReport({ ...portsOf(rootOpt ?? repoRoot), ...(familiar === null ? {} : { familiar }) }, { yes, force: args.flags["force"] === true, radius: radiusWord });
  const mode = yes ? "write" : "dry";
  emit(args, {
    ok: report.code === EXIT.aligned || report.code === EXIT.foreign,
    data: { rite: "tend", mode, wrote: report.wrote, rows: report.rows, exit: report.code },
    ...(report.refusal === undefined ? {} : { error: report.refusal }),
    human: () => {
      for (const l of tendLines(report.rows)) console.log(l);
      const would = report.rows.filter((r) => r.state === "would-write").length;
      if (report.wrote > 0) console.log(`rite tend: wrote ${report.wrote} target(s)`);
      else if (!yes && would > 0) console.log(`rite tend: dry; ${would} row(s) would write; run: lares rite tend yes=true`);
      else if (report.refusal === undefined) console.log("rite tend: every row holds; nothing written");
      if (report.refusal !== undefined) console.error(`lares rite tend: ${report.refusal.code}: ${report.refusal.message}`);
    },
  });
  return report.code;
}
