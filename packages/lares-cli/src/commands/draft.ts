/**
 * `lares lar:///carriage.draft.pulls uri=<uri> [to=<bag>] [yes=true]` (the host door the call answers `handler/host` for)
 *
 * Pull-into-a-layer ceremony — copies a tiddler currently resolving from a
 * lower bag into a writable layer (default: the working layer of the wiki its address
 * names; a blank address names the asking face's daemon wiki). The act itself finds the page in the
 * wiki's own engine, and refuses `not-found` where no layer there holds it. The source bag stays intact; the new copy
 * overlays via composite priority. Operator can then edit the draft and
 * land it into another bag through a residency ACTION verb (`lares lar:///carriage.record.adds …` and its siblings).
 *
 * Flags:
 *   to=<bag>       target layer (default: the active wiki's working layer)
 *   yes=true       skip confirmation
 */

import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { vesselDid } from "../env.js";
import { summaryOutput } from "../verb-result.js";
import { OUTCOME_URI_PREFIX } from "@lararium/mesh/verb-tiddler";
import { runVerb, verbFailure } from "../verb-call.js";
import { emit, wantsJson, exitFor, refusalCode } from "../render.js";
import type { ParsedArgs } from "../parse-args.js";


export async function cmdDraft(args: ParsedArgs): Promise<number> {
  const tiddler = args.positional[0];
  const toBag   = args.options["to"];

  if (!tiddler) {
    console.error("usage: lares lar:///carriage.draft.pulls uri=<uri> [to=<bag>] [yes=true]");
    return 2;
  }

  let did: string;
  try {
    did = await vesselDid();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    emit(args, { ok: false, error: msg, human: () => console.error(`lares lar:///carriage.draft.pulls: ${msg}`) });
    return 3;
  }

  // The confirmation prompt belongs to the HUMAN/TTY path only — an agent
  // (JSON / off-TTY) MUST carry intent explicitly via yes=true.
  if (!args.flags["yes"]) {
    if (wantsJson(args)) {
      emit(args, {
        ok: false, error: "confirmation required: name yes=true for a call off a terminal (an agent's call)",
        human: () => { /* unreachable on the JSON path */ },
      });
      return 1;
    }
    console.log("");
    console.log(`  tiddler:   ${tiddler}`);
    console.log(`  draft to:  ${toBag ?? "(the working layer of its wiki)"}`);
    console.log("");
    const rl = createInterface({ input: stdin, output: stdout });
    const answer = await rl.question("Proceed? [y/N] ");
    rl.close();
    if (answer.trim().toLowerCase() !== "y") {
      console.log("aborted.");
      return 0;
    }
  }

  const draftArgs: Record<string, string> = { tiddler };
  if (toBag) draftArgs["toBag"] = toBag;

  let result;
  try {
    result = await runVerb("draft", draftArgs, did);
  } catch (err) {
    const f = verbFailure(err);
    emit(args, {
      ok: false, ...(f.requestId !== undefined ? { requestId: f.requestId } : {}),
      error: { code: f.code, message: f.message, ...(f.hint !== undefined ? { hint: f.hint } : {}) },
      human: () => { console.error(`lares lar:///carriage.draft.pulls: ${f.message}`); if (f.hint !== undefined) console.error(`  ${f.hint}`); },
    });
    return exitFor(f.code);
  }
  if (result.status === "error") {
    const msg = result.errorMessage ?? "unknown";
    const code = refusalCode(result.refusal?.reason ?? "");
    emit(args, {
      ok: false, requestId: result.requestId, error: { code, message: msg }, data: { tiddler },
      human: () => console.error(`lares lar:///carriage.draft.pulls: ${msg}`),
    });
    return exitFor(code);
  }

  const r = summaryOutput(result) ?? {};
  const receiptUri = `${OUTCOME_URI_PREFIX}${result.requestId}`;
  emit(args, {
    ok: true,
    requestId: result.requestId,
    data: { tiddler, fromBag: r["fromBag"] ?? null, toBag: r["toBag"], status: r["status"], receipt: receiptUri },
    human: () => {
      console.log(`drafted: ${tiddler}`);
      console.log(`  ${r["fromBag"] ?? "(none)"} → ${r["toBag"]}`);
      console.log(`  status: ${r["status"]}`);
      console.log(`  receipt: ${receiptUri}`);
    },
  });
  return 0;
}
