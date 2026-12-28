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

import {
  cmdBagList, cmdBagShow, cmdBagDeclare, cmdBagHome, cmdBagRepo, bagLifecycle,
} from "./bag-declare-cmd.js";
import { cmdCas } from "./cas.js";
import { cmdShare } from "./share-cmd.js";
import { helpLines } from "../command-help.js";
import type { ParsedArgs } from "../parse-args.js";
import type { BAG_VERBS } from "../door-verbs.js";

type BagSubcommand = (args: ParsedArgs) => Promise<number>;

const SUBCOMMANDS: Readonly<Record<Exclude<(typeof BAG_VERBS)[number], "help">, { handler: BagSubcommand }>> = {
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
