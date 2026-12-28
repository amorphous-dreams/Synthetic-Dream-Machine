/** One invocation names the face whose intent plane the store holder reads or writes. */
import type { ParsedArgs } from "../parse-args.js";
import { helpLines } from "../command-help.js";
import { refuseUsage } from "../render.js";
import { storeVerb, StoreDoorRefusal } from "../store-door.js";
import { INTENT_VERBS } from "../door-verbs.js";

const acts: ReadonlySet<string> = new Set(INTENT_VERBS);
/** The refusals that say no page drew here, so the store door answers instead. */
const CARDLESS: ReadonlySet<string> = new Set(["place-faceless", "vessel-locked", "affordance-unhandled"]);
function faceOf(args: ParsedArgs): { face?: number } {
  const raw = args.options["face"];
  if (args.flags["face"] !== undefined) throw new Error("face-malformed: face= needs a whole persona index");
  if (raw === undefined) return {};
  if (!/^(?:0|[1-9][0-9]*)$/.test(raw) || !Number.isSafeInteger(Number(raw))) throw new Error("face-malformed: face= needs a whole persona index from 0");
  return { face: Number(raw) };
}

export async function cmdIntent(args: ParsedArgs): Promise<number> {
  const [act, target] = args.positional;
  if (!act || !acts.has(act)) return refuseUsage(args, "intent", helpLines("intent"), act ? `unknown sub-verb "${act}"` : "name a sub-verb");
  try {
    const face = faceOf(args);
    const root = act === "cancel" || act === "supersede" || act === "release-root" || act === "delegate" || act === "delegate-revoke";
    const steer = act === "claim" || act === "takeover" || act === "release";
    if (act === "keeper-cosign") {
      // `lares intent keeper-cosign <sha256:D′> prev=<chain head|none> nonce=<64 hex> [face=N]`: the keeper vest's co-sign over
      // one commit; prints the face's carried co-sign as JSON (the host shim gathers each lit face's into the successor).
      if (!target || args.options["prev"] === undefined || args.options["nonce"] === undefined) throw new Error("keeper-cosign: name the successor closure, prev=<chain head|none> and nonce=<64 hex>");
      const { output } = await storeVerb("intent-ask", { ...face, action: "keeper-cosign", next: target, prev: args.options["prev"], nonce: args.options["nonce"] });
      console.log(JSON.stringify(output["cosign"]));
      return 0;
    }
    const door = act === "issue" ? "intent-issue" : act === "show" || act === "delegations" ? "intent-show" : act === "ask" ? "intent-ask"
      : act === "answer" ? "intent-answer" : root ? "intent-root" : "intent-steer";
    let jsonArgs: unknown;
    if (args.options["args"] !== undefined) {
      try { jsonArgs = JSON.parse(args.options["args"]!); }
      catch { throw new Error("args-malformed: args= needs JSON"); }
    }
    if (!["show", "delegations", "delegate"].includes(act) && !target) throw new Error(`${act}: name ${act === "issue" ? "a verb" : "an id or CID"}`);
    const payload: Record<string, unknown> = { ...face,
      ...(act === "issue" ? { intentVerb: target } : target ? { target } : {}),
      ...(root || steer || act === "delegations" ? { action: act } : {}),
      ...(args.options["agent"] !== undefined ? { agent: args.options["agent"] } : {}),
      ...(args.options["prefix"] !== undefined ? { prefix: args.options["prefix"] } : {}),
      ...(args.options["policy"] !== undefined ? { policy: args.options["policy"] } : {}),
      ...(args.options["as-of"] !== undefined ? { asOf: args.options["as-of"] } : {}),
      ...(args.options["until"] !== undefined ? { until: args.options["until"] } : {}),
      ...(jsonArgs !== undefined ? { args: jsonArgs } : {}),
      ...(args.options["to"] !== undefined ? { to: args.options["to"] } : {}),
      ...(args.options["prefer"] !== undefined ? { prefer: args.options["prefer"] } : {}),
      ...(args.options["class"] !== undefined ? { class: args.options["class"] } : {}),
      ...(args.options["nonce"] !== undefined ? { nonce: args.options["nonce"] } : {}),
      ...(args.options["through"] !== undefined ? { through: args.options["through"] } : {}),
      ...(args.options["executor"] !== undefined ? { executor: args.options["executor"] } : {}),
      ...(args.options["detail"] !== undefined ? { detail: args.options["detail"] } : {}),
      ...(args.options["void-at"] !== undefined ? { voidAt: args.options["void-at"] } : {}),
      ...(args.flags["every"] === true ? { every: true } : {}),
      ...(args.flags["deny"] === true ? { deny: true } : {}),
    };
    // THE CARD DRAWS BOTH READS for the worn face. `face=` and `json=true` read the store door, and so does a house whose
    // page does not draw: a faceless or locked place, a house standing down, an intent door not yet attached.
    if ((act === "show" || act === "delegations") && args.options["face"] === undefined && args.flags["json"] !== true) {
      const { askCard, printAnswer } = await import("./call.js");
      const page = await askCard(args);
      if (page.ok) return printAnswer(args, page);
      if (page.dark !== true && !CARDLESS.has(page.named ?? "")) { console.error(`[lares intent] refused: ${page.message}`); return 1; }
    }
    const { output } = await storeVerb(door as Parameters<typeof storeVerb>[0], payload);
    if (act === "show" || act === "delegations") {
      if (args.flags["json"] === true) console.log(JSON.stringify(output));
      else {
        if (act === "delegations") { for (const grant of output["delegations"] as Array<Record<string, unknown>> ?? []) console.log(`${grant["cid"]} ${grant["status"]} agent=${grant["agent"]} prefix=${grant["prefix"]} revoked-by=${grant["revokedBy"] ?? "none"}`); return 0; }
        const entries = output["entries"] as Array<Record<string, unknown>>;
        for (const entry of entries ?? []) console.log(`${entry["id"]} ${entry["status"]} verb=${entry["verb"] ?? "none"} winner=${entry["winner"] ?? "none"} duplicates=${JSON.stringify(entry["duplicates"])} void-after-act=${JSON.stringify(entry["voidAfterAct"])} outcomes=${entry["outcomeCount"]}`);
        for (const entry of entries ?? []) if (entry["args"]) console.log(JSON.stringify(entry["args"], null, 2));
        console.log(`standing=${output["standing"]} stray-answers=${JSON.stringify(output["strayAnswers"])} refused=${JSON.stringify(output["refused"])}`);
        for (const grant of output["delegations"] as Array<Record<string, unknown>> ?? []) console.log(`delegation ${grant["cid"]} ${grant["status"]} agent=${grant["agent"]} prefix=${grant["prefix"]}`);
      }
    } else {
      // An answer shows the act it approves, from the fold's own bytes: the verb, who asked, and the digest the ask names.
      const shown = act === "answer" ? output["shown"] as Record<string, unknown> | undefined : undefined;
      if (shown) console.log(`act ${shown["verb"]} asked-by=${shown["askedBy"]} intent=${shown["intent"]} detail=${shown["detail"] ?? "none"}`);
      console.log(String(output["id"] ?? output["cid"]));
    }
    return 0;
  } catch (err) {
    if (err instanceof StoreDoorRefusal || err instanceof Error) { console.error(`[lares intent] refused: ${err.message}`); return 1; }
    throw err;
  }
}
