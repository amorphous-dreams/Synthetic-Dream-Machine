/**
 * `lares bag <verb> [args...]` — operator surface for individual bag operations.
 *
 * Subcommand-style dispatcher. Operates on a single Automerge bag (one doc,
 * one sync surface). Wiki-level operations (whole-recipe pins, composition,
 * Epoch-on-the-stack) live under `lares wiki <verb>`; bag-level lives here.
 *
 * TWO HALVES, and they answer different questions. The RUNTIME half (pin · unpin · stats · register-cold ·
 * epoch) answers //is this doc in RAM//. The LIFECYCLE half (list · show · declare · home · repo) answers
 * what a bag IS, who may read it, where it belongs, and how to move it — none of which a bag could answer
 * about itself until it carried a declaration of its own.
 *
 * Verbs:
 *   pin <url> [reason=<text>]   — never evict this bag from RAM
 *   unpin <url>                   — remove the cooling exemption (bag rejoins the LRU sweep)
 *   stats                         — pinned / wela / anu residency snapshot
 *   register-cold <url>           — mark URL as known-but-not-loaded (the oracle entry alone)
 *   compact <url>                 — DXOS-style snapshot-restart; bounds history
 *   census <url> [top=<n>|all] [json=true]
 *                                 — which records hold the bag's history, ranked by the load bytes a boot pays for them
 *   load-measure <url> [roads=<a,b>|all|none] [bundle=<n>] [cap=<MiB>] [doc=<id>] [json=true]
 *                                 — what the bag's rested history raises a fresh engine by, road by road, beside the
 *                                   vessel engine's raise ledger since boot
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
  cmdRegisterCold,
} from "./residency.js";
import {
  cmdBagList, cmdBagShow, cmdBagDeclare, cmdBagHome, cmdBagRepo, bagLifecycle,
} from "./bag-declare-cmd.js";
import { cmdCas } from "./cas.js";
import { readVerbOutcome, summaryOutput } from "../verb-result.js";
import { compactProposalTitle } from "@lararium/tw5/compact-pass";
import { runVerb, verbFailure } from "../verb-call.js";
import { exitFor, wantsJson } from "../render.js";
import { cmdShare } from "./share-cmd.js";
import { helpLines } from "../command-help.js";
import type { ParsedArgs } from "../parse-args.js";
import type { BAG_VERBS } from "../door-verbs.js";

/** `lares bag compact <bag-url>` — DXOS-style snapshot-restart on one bag.
 *
 *  NAMED FOR WHAT IT DOES, and for whose word it borrows. The ceremony is DXOS's, and `epoch` in this
 *  house is RESERVED for the monotone fencing frontier a grant binds to. A compaction CUTS history and
 *  fences nobody, so it carries the qualifier and leaves the bare word to the fence
 *  (lar:///ha.ka.ba/lararium/mesh/epoch-binding-surfaces#/the-five). */
/**
 * THE HAND ANSWERS THE PROPOSAL IT GRANTED. Agathodaemon's compaction pass stands one proposal per bag over the line
 * (`lar:///ha.ka.ba/shrine/sprite/agathodaemon/compact/<bag key>`, the herm's), and the operator's `lares bag compact <bag>`
 * grants it. The cut that lands lays `answer: compacted <new doc>` on the standing proposal; a cut the vessel refused by name
 * lays `answer: refused <name>`. A bag no proposal stands for answers nothing there: the hand never founds a proposal.
 */
export interface CompactAnswerDoor {
  /** Does a proposal stand at `title`? */
  standing(title: string): Promise<boolean>;
  /** Lay `answer` on it, every other field as it stood. */
  lay(title: string, answer: string): Promise<void>;
}

/** The answer one compaction outcome lays: the cut's new document, or the refusal's own name. Pure. */
export function compactAnswerOf(outcome: { readonly newDocUrl: string } | { readonly error: string }): string {
  if ("newDocUrl" in outcome) return `compacted ${outcome.newDocUrl}`;
  const name = /^\s*([a-z][a-z0-9-]*):/.exec(outcome.error)?.[1];
  return `refused ${name ?? "compact-failed"}`;
}

/** Lay the outcome on the bag's standing proposal; answers the line it printed, or null where no proposal stands. */
export async function layCompactAnswer(door: CompactAnswerDoor, bagUrl: string, outcome: Parameters<typeof compactAnswerOf>[0]): Promise<string | null> {
  const title = compactProposalTitle(bagUrl);
  if (!(await door.standing(title).catch(() => false))) return null;
  const answer = compactAnswerOf(outcome);
  try {
    await door.lay(title, answer);
    return `  answered: ${title} — ${answer}`;
  } catch (e) {
    return `  unanswered: ${title} — lay it by hand: lares put title=${wikiTitle("herm", title)} fields='${JSON.stringify({ answer })}' (${e instanceof Error ? e.message : String(e)})`;
  }
}

const LIVE_ANSWER_DOOR: CompactAnswerDoor = {
  standing: async (title) => readVerbOutcome(await runVerb("tiddler-get", { recipe: "herm", title }, await vesselDid())).ok,
  lay: async (title, answer) => {
    const out = readVerbOutcome(await runVerb("tiddler-put", { recipe: "herm", title, fields: { answer } }, await vesselDid()));
    if (!out.ok) throw new Error(out.error ?? "the door refused and named no reason");
  },
};

export async function cmdBagCompact(args: ParsedArgs, answers: CompactAnswerDoor = LIVE_ANSWER_DOOR): Promise<number> {
  const bagUrl = args.positional[0];
  if (!bagUrl) {
    console.error("usage: lares bag compact <bag-url>");
    return 2;
  }
  const did = await vesselDid();
  let r;
  try {
    // UDS fast path, WS fallback (the lares↔lararium binding).
    r = await runVerb("bag-compact", { bagUrl }, did);
  } catch (err) {
    // M3′: told apart by the error's own TYPE — a LOCAL WAIT ENDING (the write door `watch apply=true`
    // uses this verb through) is not an absent daemon.
    const f = verbFailure(err);
    console.error(`lares bag: ${f.message}`);
    if (f.hint !== undefined) console.error(`  ${f.hint}`);
    return exitFor(f.code);
  }
  if (r.status === "error") {
    console.error(`bag compact failed: ${r.errorMessage ?? "unknown"}`);
    const line = await layCompactAnswer(answers, bagUrl, { error: r.errorMessage ?? "" });
    if (line !== null) console.error(line);
    return 4;
  }
  const result = summaryOutput(r) ?? {};
  console.log("");
  console.log(`bag compact: ${result["bagUrl"]}`);
  console.log(`  old doc:  ${result["oldDocUrl"]}`);
  console.log(`  new doc:  ${result["newDocUrl"]}`);
  console.log(`  tiddlers: ${result["tiddlerCount"]}  tombstones: ${result["tombstoneCount"]}`);
  console.log(`  layer:    ${result["layerSwapped"] ? "swapped in composite" : "not mounted"}`);
  if (result["note"]) console.log(`  note:     ${result["note"]}`);
  if (typeof result["newDocUrl"] === "string") {
    const line = await layCompactAnswer(answers, bagUrl, { newDocUrl: result["newDocUrl"] });
    if (line !== null) console.log(line);
  }
  console.log("");
  return 0;
}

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

/** One road's reading in the `bag-load-measure` answer (`@lararium/node` `RoadReading`). */
interface RoadReading {
  readonly road: string; readonly ok: boolean; readonly raisedBytes?: number; readonly saveRaisedBytes?: number; readonly changesRaisedBytes?: number; readonly compressedBytes?: number;
  readonly ms?: number; readonly saveMs?: number; readonly maxRssBytes?: number; readonly calls?: number; readonly ops?: number; readonly changes?: number; readonly fell?: string;
}

/**
 * THE LOAD MEASURE AS LINES: per document, the rest's shape (keys, framed chunks by kind), then one line per road (the engine's
 * raise, time, calls, the child's peak resident size); then the vessel engine's raise ledger since boot: raise by act, the
 * raise between acts, and the meter's own lines beside the acts that preceded each. Pure.
 */
export function loadMeasureLines(answer: Record<string, unknown>): string[] {
  const out = [`bag load-measure: ${String(answer["bagUrl"] ?? "-")}`];
  const docs = (answer["docs"] as Array<Record<string, unknown>> | undefined) ?? [];
  for (const d of docs) {
    out.push(`  doc ${String(d["documentId"] ?? "")}${d["loadedHere"] ? " (loaded in this vessel)" : ""}`);
    if (typeof d["unread"] === "string") { out.push(`    unread: ${d["unread"]}`); continue; }
    const sh = (d["shape"] ?? {}) as Record<string, unknown>;
    const chunks = (sh["chunks"] ?? {}) as Record<string, number>;
    const cb = (sh["chunkBytes"] ?? {}) as Record<string, number>;
    out.push(`    rest:   ${mb(Number(d["bytes"] ?? 0))} · ${sh["snapshots"]} snapshot key(s) ${mb(Number(sh["snapshotBytes"] ?? 0))} · ${sh["incrementals"]} incremental key(s) ${mb(Number(sh["incrementalBytes"] ?? 0))}`);
    out.push(`    chunks: document ${chunks["document"] ?? 0} (${mb(cb["document"] ?? 0)}) · change ${chunks["change"] ?? 0} (${mb(cb["change"] ?? 0)}) · compressed-change ${chunks["compressed-change"] ?? 0} (${mb(cb["compressed-change"] ?? 0)})${(chunks["unknown"] ?? 0) > 0 ? ` · unframed ${chunks["unknown"]}` : ""} · largest ${mb(Number(sh["largestChunkBytes"] ?? 0))}`);
    if (typeof d["capMb"] === "number") out.push(`    cap:    ${d["capMb"]} MiB per child (a road that falls under it wanted more)`);
    out.push(`    road         raise       time      calls  peak-rss   ops / changes`);
    for (const r of (d["roads"] as RoadReading[] | undefined) ?? []) {
      if (!r.ok) { out.push(`    ${r.road.padEnd(10)}  fell: ${r.fell ?? "?"}`); continue; }
      const extra = r.road === "fold" ? `  · save +${mb(r.saveRaisedBytes ?? 0)} in ${r.saveMs ?? 0}ms → ${mb(r.compressedBytes ?? 0)} compressed`
        : r.changesRaisedBytes !== undefined ? `  · every change read +${mb(r.changesRaisedBytes)}` : "";
      out.push(`    ${r.road.padEnd(10)} ${mb(r.raisedBytes ?? 0).padStart(9)} ${`${((r.ms ?? 0) / 1000).toFixed(1)}s`.padStart(8)} ${String(r.calls ?? 0).padStart(9)} ${mb(r.maxRssBytes ?? 0).padStart(9)}   ${r.ops ?? 0} / ${r.changes ?? 0}${extra}`);
    }
    if (d["sameHeads"] === false) out.push(`    ⚠ the roads reached different heads`);
  }
  const l = answer["ledger"] as Record<string, unknown> | null | undefined;
  if (!l) { out.push(`  ledger: none seated in this vessel`); return out; }
  out.push(`  ledger (this vessel's engine, since ${String(l["seatedAt"] ?? "?")}): seated at ${l["seatedBytes"] === null ? "unread" : mb(Number(l["seatedBytes"]))}, now ${l["nowBytes"] === null ? "unread" : mb(Number(l["nowBytes"]))}`);
  for (const [act, t] of Object.entries((l["byAct"] ?? {}) as Record<string, { acts: number; raisedBytes: number; maxRaisedBytes: number }>)) {
    out.push(`    ${act.padEnd(12)} ${String(t.acts).padStart(6)} act(s)  raised ${mb(t.raisedBytes).padStart(9)}  largest ${mb(t.maxRaisedBytes)}`);
  }
  out.push(`    ${"between".padEnd(12)} ${"".padStart(6)}         raised ${mb(Number(l["gapBytes"] ?? 0)).padStart(9)}  (no seam names it: sync, renders, unwrapped engine work)`);
  for (const st of (l["steps"] as Array<Record<string, unknown>> | undefined) ?? []) {
    out.push(`    step @${(Number(st["at"] ?? 0) / 1000).toFixed(1)}s ${String(st["call"])} +${mb(Number(st["raisedBytes"] ?? 0))} -> ${mb(Number(st["engineBytes"] ?? 0))}  ${((st["stack"] as string[] | undefined) ?? []).slice(0, 3).join(" < ")}`);
  }
  const entries = (l["entries"] as Array<Record<string, unknown>> | undefined) ?? [];
  for (const m of (l["meter"] as Array<Record<string, unknown>> | undefined) ?? []) {
    const before = entries.filter((e) => Number(e["seq"]) < Number(m["seq"]));
    const last = [...before].reverse().find((e) => e["act"] === "load" && e["documentId"] === m["documentId"]);
    out.push(`    meter ${String(m["documentId"]).slice(0, 12)}… billed +${mb(Number(m["meterRaisedBytes"] ?? 0))} (engine ${mb(Number(m["engineBytes"] ?? 0))}); its own load raised ${last ? `+${mb(Number(last["raisedBytes"] ?? 0))} in ${last["ms"]}ms, ${Number(last["overlapped"] ?? 0)} act(s) overlapping` : "unmarked"}`);
  }
  return out;
}

/** `lares bag load-measure <bag-url> [roads=…] [bundle=<n>] [doc=<id>] [json=true]` — read-only: what the rest costs, by road. */
export async function cmdBagLoadMeasure(args: ParsedArgs, run: typeof runVerb = runVerb, did: () => Promise<string> = vesselDid): Promise<number> {
  const bagUrl = args.positional[0];
  const doc = args.options["doc"];
  if (!bagUrl && typeof doc !== "string") {
    console.error("usage: lares bag load-measure <bag-url> [roads=chunkwise,bundles,compressed,one-call,fold|all|none] [bundle=<n>] [cap=<MiB>] [doc=<id>] [json=true]");
    return 2;
  }
  const pick: Record<string, unknown> = { ...(bagUrl ? { bagUrl } : {}) };
  for (const k of ["roads", "bundle", "cap", "doc"]) if (typeof args.options[k] === "string") pick[k] = args.options[k];
  let r;
  try {
    r = await run("bag-load-measure", pick, await did());
  } catch (err) {
    const f = verbFailure(err);
    console.error(`lares bag: ${f.message}`);
    if (f.hint !== undefined) console.error(`  ${f.hint}`);
    return exitFor(f.code);
  }
  if (r.status === "error") {
    console.error(`bag load-measure failed: ${r.errorMessage ?? "unknown"}`);
    return 4;
  }
  const result = summaryOutput(r) ?? {};
  if (wantsJson(args)) console.log(JSON.stringify(result, null, 2));
  else for (const line of loadMeasureLines(result)) console.log(line);
  return 0;
}

type BagSubcommand = (args: ParsedArgs) => Promise<number>;

const SUBCOMMANDS: Readonly<Record<Exclude<(typeof BAG_VERBS)[number], "help">, { handler: BagSubcommand }>> = {
  "register-cold": { handler: cmdRegisterCold },
  "compact":       { handler: (a) => cmdBagCompact(a) },
  "census":        { handler: (a) => cmdBagCensus(a) },
  "load-measure":  { handler: (a) => cmdBagLoadMeasure(a) },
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
