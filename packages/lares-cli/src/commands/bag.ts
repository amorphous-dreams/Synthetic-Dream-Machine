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
 *   compact <url>                 — DXOS-style snapshot-restart; bounds history
 *   census <url> [top=<n>] [json=true]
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
import { compactProposalTitle } from "@lararium/tw5/compact-pass";
import { runVerb, verbFailure } from "../verb-call.js";
import { exitFor } from "../render.js";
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

type BagSubcommand = (args: ParsedArgs) => Promise<number>;

const SUBCOMMANDS: Readonly<Record<Exclude<(typeof BAG_VERBS)[number], "help">, { handler: BagSubcommand }>> = {
  "compact":       { handler: (a) => cmdBagCompact(a) },
  "census":        { handler: async (a) => (await import("./call.js")).cmdCard({ ...a, positional: ["census", ...a.positional] }) },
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
