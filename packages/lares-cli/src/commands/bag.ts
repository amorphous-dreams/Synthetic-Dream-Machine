/**
 * `lares bag <verb> [args...]` — operator surface for individual bag operations.
 *
 * Subcommand-style dispatcher. Operates on a single Automerge bag (one doc,
 * one sync surface). Wiki-level operations (whole-recipe pins, composition,
 * Epoch-on-the-stack) live under `lares wiki <verb>`; bag-level lives here.
 *
 * TWO HALVES, and they answer different questions. The RUNTIME half (pin · unpin · stats ·
 * epoch) answers //is this doc in RAM//. The LIFECYCLE half (list · show · declare · home · repo) answers
 * what a bag IS, who may read it, where it belongs, and how to move it — none of which a bag could answer
 * about itself until it carried a declaration of its own.
 *
 * Verbs:
 *   pin <url> [reason=<text>]   — never evict this bag from RAM
 *   unpin <url>                   — remove the cooling exemption (bag rejoins the LRU sweep)
 *   stats                         — pinned / wela / anu residency snapshot
 *   census <url> [top=<n>|all] [json=true]
 *                                 — which records hold the bag's history, ranked by the load bytes a boot pays for them
 *   cas [all=true] [fetch=<cid>] [pin=<cid>] [release=<cid>] [sweep=true [dry-run=true]]
 *                                 — the cid/ CAS tier: blobs · referenced · unreferenced · bytes; fetch · pin · release · sweep
 *   show                          — every bag: declared tier + home, and whether it sits where it belongs
 *   show <bag>                    — one bag's declaration, resolved on this vessel
 *   declare <bag> tier= home=   — write/amend the declaration (moves no bytes)
 *   home <bag> to=<home> approve=true  — MOVE the bytes and re-anchor the declaration together
 *   repo <list|add|drop>          — the repo registry; bags name IDs, never paths
 */

import { wikiTitle } from "@lararium/mesh/wiki-title";
import { vesselDid } from "../env.js";
import {
  cmdBagList, cmdBagShow, cmdBagDeclare, cmdBagHome, cmdBagRepo, bagLifecycle,
} from "./bag-declare-cmd.js";
import { cmdCas } from "./cas.js";
import { readVerbOutcome, summaryOutput } from "../verb-result.js";
import { runVerb, verbFailure } from "../verb-call.js";
import { exitFor, wantsJson } from "../render.js";
import { cmdShare } from "./share-cmd.js";
import { helpLines } from "../command-help.js";
import type { ParsedArgs } from "../parse-args.js";
import type { BAG_VERBS } from "../door-verbs.js";

/** One title's line in the census answer (the shape `bag-census` returns, `@lararium/tw5` `BagCensusAnswer`). */
export interface BagCensusLine {
  readonly title: string; readonly changes: number; readonly ops: number; readonly textVersions: number;
  readonly scalarChars: number; readonly textChars: number; readonly loadBytes: number; readonly bodyChars?: number;
  readonly lastActor: string; readonly lastTime: number; readonly lastWriter: Readonly<Record<string, string>>;
}

const mb = (bytes: number): string => `${(bytes / 1_048_576).toFixed(1)}MB`;

/** The most entries a list in a verb's answer carries whole (`AUDIT_ARRAY_CAP`, `@lararium/tw5` verb-vm); past it a count and a sample cross. */
const ANSWER_LIST_CAP = 32;

/** A list off an answer: whole, or the sample a longer one crosses as, with how many entries that sample leaves out. */
function listOf<T>(value: unknown): { readonly entries: readonly T[]; readonly left: number } {
  if (Array.isArray(value)) return { entries: value as T[], left: 0 };
  const bounded = value as { boundedArrayCount?: number; sample?: readonly T[] } | null | undefined;
  const entries = bounded?.sample ?? [];
  return { entries, left: (bounded?.boundedArrayCount ?? entries.length) - entries.length };
}

/**
 * THE CENSUS AS LINES, heaviest first: the totals, then one line per title (load, versions, history characters, changes, ops,
 * the body's present length, the last actor and writer), then the actors. Pure.
 */
export function censusLines(answer: Record<string, unknown>): string[] {
  const { entries: ranked, left: unranked } = listOf<BagCensusLine>(answer["ranked"]);
  const { entries: actors, left: unnamed } = listOf<{ actor: string; changes: number; ops: number; loadBytes: number }>(answer["actors"]);
  const num = (k: string): number => (typeof answer[k] === "number" ? (answer[k] as number) : 0);
  const out = [
    `bag census: ${String(answer["bagUrl"] ?? "")}`,
    `  doc:      ${String(answer["docUrl"] ?? "")}`,
    `  totals:   ${num("titles")} titles · ${num("changes")} changes · ${num("ops")} ops · scalar ${num("scalarChars")} chars · text ${num("textChars")} chars · load ~${mb(num("loadBytes"))}`,
    `  rank  load      versions  history-chars  changes  ops  body  last-actor  last-writer  title`,
  ];
  ranked.forEach((r, i) => {
    const writer = Object.entries(r.lastWriter ?? {}).map(([k, v]) => `${k}=${v}`).join(",") || "-";
    const when = r.lastTime > 0 ? new Date(r.lastTime * 1000).toISOString().slice(0, 16) : "-";
    out.push(`  ${String(i + 1).padStart(4)}  ${mb(r.loadBytes).padStart(8)}  ${String(r.textVersions).padStart(8)}  ${String(r.scalarChars + r.textChars).padStart(13)}  ${String(r.changes).padStart(7)}  ${String(r.ops).padStart(3)}  ${String(r.bodyChars ?? "-").padStart(4)}  ${r.lastActor.slice(0, 8)}@${when}  ${writer}  ${r.title}`);
  });
  if (unranked > 0) out.push(`  … ${unranked} more title(s) stand unnamed: an answer carries at most ${ANSWER_LIST_CAP} whole; ask top=${ANSWER_LIST_CAP}`);
  if (actors.length > 0) {
    out.push(`  actors${unnamed > 0 ? ` (${actors.length} of ${actors.length + unnamed})` : ""}:`);
    for (const a of actors) out.push(`    ${a.actor.slice(0, 16)}  ${mb(a.loadBytes).padStart(8)}  ${a.changes} changes  ${a.ops} ops`);
  }
  return out;
}

/** `lares bag census <bag-url> [top=<n>|all] [json=true]` — read-only: which records hold the bag's history, by load. */
export async function cmdBagCensus(args: ParsedArgs, run: typeof runVerb = runVerb, did: () => Promise<string> = vesselDid): Promise<number> {
  const bagUrl = args.positional[0];
  if (!bagUrl) {
    console.error("usage: lares bag census <bag-url> [top=<n>|all] [json=true]");
    return 2;
  }
  const top = args.options["top"];
  let r;
  try {
    r = await run("bag-census", { bagUrl, ...(typeof top === "string" ? { top } : {}) }, await did());
  } catch (err) {
    const f = verbFailure(err);
    console.error(`lares bag: ${f.message}`);
    if (f.hint !== undefined) console.error(`  ${f.hint}`);
    return exitFor(f.code);
  }
  if (r.status === "error") {
    console.error(`bag census failed: ${r.errorMessage ?? "unknown"}`);
    return 4;
  }
  const result = summaryOutput(r) ?? {};
  if (wantsJson(args)) console.log(JSON.stringify(result, null, 2));
  else for (const line of censusLines(result)) console.log(line);
  return 0;
}

type BagSubcommand = (args: ParsedArgs) => Promise<number>;

const SUBCOMMANDS: Readonly<Record<Exclude<(typeof BAG_VERBS)[number], "help">, { handler: BagSubcommand }>> = {
  "census":        { handler: (a) => cmdBagCensus(a) },
  "cas":           { handler: async (a) => cmdCas(a) },
  // ── The LIFECYCLE half. Everything above answers a RUNTIME question (is this doc in RAM); these answer
  // what a bag IS, who may read it, where it belongs, and how to move it — the questions a bag could not
  // answer about itself at all until it carried a declaration.
  "show":          { handler: bagLifecycle(async (a) => a.positional[0] ? cmdBagShow(a) : cmdBagList(a)) },
  "declare":       { handler: bagLifecycle(cmdBagDeclare) },
  "home":          { handler: bagLifecycle(cmdBagHome) },
  "repo":          { handler: bagLifecycle(cmdBagRepo) },
  "share":         { handler: cmdShare("bag") },
};


/** The door's lines, drawn from the carriers `lares help bag` prints; `lares bag help` and a refusal print the same. */
function printBagHelp(out: (line: string) => void): void {
  for (const line of helpLines("bag")) out(line);
}

export async function cmdBag(args: ParsedArgs): Promise<number> {
  const verb = args.positional[0];
  if (!verb || verb === "help") {
    printBagHelp((line) => console.log(line));
    return verb ? 0 : 2;
  }
  const entry = (SUBCOMMANDS as Readonly<Record<string, { handler: BagSubcommand } | undefined>>)[verb];
  if (!entry) {
    console.error(`lares bag: unknown verb "${verb}"`);
    printBagHelp((line) => console.error(line));
    return 2;
  }
  // Shift positional so the inner handler sees args without the verb.
  const inner: ParsedArgs = {
    command:    "bag",
    positional: args.positional.slice(1),
    options:    args.options,
    flags:      args.flags,
  };
  return await entry.handler(inner);
}
