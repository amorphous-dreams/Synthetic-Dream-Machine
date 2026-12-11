/** The keeper's single cast: whole preview, one yes, durable approval, then guarded families. */
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { stageTitleOf } from "@lararium/mesh/stage-roots";
import { fieldsAndHashOf } from "@lararium/mesh/spirit-shrine";
import type { ParsedArgs } from "../parse-args.js";
import { vesselDid } from "../env.js";
import { emit, wantsJson } from "../render.js";
import { runVerb } from "../verb-call.js";
import { readVerbOutcome } from "../verb-result.js";
import { askIsland, askShore, readShoreList, type ShoreIsland } from "../shore-core.js";
import { approvable, confirmationWords, runSettlement, type SettlementJournal } from "../shore-saga.js";

export function settlementPreview(entries: readonly Record<string, unknown>[], unobserved: boolean): string[] {
  const counts = new Map<string, number>();
  const bags = new Map<string, number>();
  const named: string[] = [];
  for (const entry of entries) {
    const reason = String((entry["settlement"] as { reason?: string } | undefined)?.reason ?? "evidence-unread");
    const key = `${String(entry["island"])} · ${String(entry["bagId"])} · ${reason} · ${approvable(entry, unobserved) ? "remove" : "pending"}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
    const bag = String(entry["bagId"]);
    bags.set(bag, (bags.get(bag) ?? 0) + 1);
    named.push(`  ${String(entry["uri"])} · ${String(entry["path"])} · ${key}`);
  }
  return [...bags].map(([bag, count]) => `${bag} · ${count} pending`).concat(
    [...counts].map(([key, count]) => `${count} · ${key}`), named,
  );
}

export async function cmdShoreSettlement(args: ParsedArgs): Promise<number> {
  try {
    const did = await vesselDid();
    const scope = JSON.stringify([did, args.options["face"] ?? "worn", args.options["bag"] ?? "all"]);
    const h8 = sha256HexBytesSync(new TextEncoder().encode(scope)).slice(0, 8);
    const title = stageTitleOf(`state/shore-settlement/${h8}`);
    const call = async (name: string, a: Record<string, unknown>) => {
      const answer = readVerbOutcome(await runVerb(name, a, did));
      if (!answer.ok) throw new Error(answer.error ?? "the journal door refused");
      return answer.output;
    };
    const read = await call("tiddler-get", { recipe: "default", title });
    let { fields, hash } = fieldsAndHashOf(read);
    const state = fields["text"] ? JSON.parse(fields["text"]) as { scope: string; runs: SettlementJournal[] } : { scope, runs: [] };
    if (state.scope !== scope || !Array.isArray(state.runs)) throw new Error("settlement journal scope or shape moved; read the journal before retrying");
    const last = state.runs.at(-1);
    const prior = last?.entries.some(r => r.status !== "applied") ? last : null;
    const unobserved = prior ? prior.testimony === "unobserved" : args.options["settle"] === "unobserved";
    const selected = { op: "list", ...(args.options["bag"] ? { bag: args.options["bag"] } : {}), ...(args.options["face"] !== undefined ? { face: Number(args.options["face"]) } : {}) };
    const listed = await readShoreList(a => askShore(a, did), selected);
    if (!listed.ok) throw new Error(`${listed.refusal}: ${listed.why}`);
    const preview = settlementPreview(listed.pending, unobserved);
    const approved = prior ? prior.entries.filter(r => r.status !== "applied") : listed.pending.filter(r => approvable(r, unobserved));
    if (!wantsJson(args)) {
      for (const line of preview) console.log(line);
      console.log(`${approved.length} family removal(s) ${prior ? "resume from" : "can enter"} ${title}; ${listed.pending.length} entr(ies) stand pending now`);
      if (!unobserved) console.log("deletion-unobserved stays pending; name settle=unobserved beside yes to testify for that unwatched interval");
    }
    if (approved.length === 0) {
      emit(args, { ok: true, data: { op: "settle", band: "standing", preview, applied: 0, refused: 0, pending: listed.pending.length, journal: null }, human: () => console.log(`standing · ${listed.pending.length} pending; each deferred reason appears above`) });
      return 0;
    }
    let typed: string | undefined;
    if (!args.flags["yes"]) {
      if (wantsJson(args) || !stdin.isTTY) {
        emit(args, { ok: false, error: { code: "usage", message: "confirmation required: yes=true (and settle=unobserved for unobserved deletions)" }, data: { preview }, human: () => console.error("confirmation required: run at a terminal or pass yes=true") });
        return 2;
      }
      const rl = createInterface({ input: stdin, output: stdout });
      const answer = await rl.question(`Remove ${approved.length} family(s) by guarded plain retraction${unobserved ? "; record your unobserved-deletion testimony" : ""}? [y/N] `);
      rl.close();
      typed = answer;
      if (!/^y(es)?$/i.test(answer.trim())) return 1;
    }
    const journal = await runSettlement(listed.pending, prior, unobserved, {
      save: async current => {
        const runs = prior ? [...state.runs.slice(0, -1), current] : [...state.runs, current];
        const put = await call("tiddler-put", { recipe: "default", title, text: JSON.stringify({ scope, runs }), fields: { type: "application/json" }, ...(hash ? { base: hash } : { create: true }) });
        if (put["decision"] !== "put" && put["decision"] !== "noop") throw new Error(`settlement journal refused: ${String(put["decision"])}`);
        // Re-read and verify the exact words before opening another family door.
        const latest = fieldsAndHashOf(await call("tiddler-get", { recipe: "default", title }));
        if (latest.fields["text"] !== JSON.stringify({ scope, runs }) || !latest.hash) throw new Error("settlement journal did not read back the approved evidence");
        fields = latest.fields; hash = latest.hash;
      },
      reconcile: async entry => {
        const now = await readShoreList(a => askShore(a, did), selected);
        if (!now.ok) throw new Error(`settlement resume cannot read the shore: ${now.refusal}: ${now.why}`);
        return now.pending.some(p => p["bagId"] === entry["bagId"] && p["uri"] === entry["uri"]) ? "pending" : "removed";
      },
      apply: async entry => {
        if (entry["island"] !== "wiki" && entry["island"] !== "daemon") return { status: "refused", reason: "journal-island-unread" };
        const answer = await askIsland(entry["island"] as ShoreIsland, {
          op: "settle-removal", bag: entry["bagId"], entry, unobserved,
          ...(args.options["face"] !== undefined ? { face: Number(args.options["face"]) } : {}),
        }, did);
        return answer.ok ? { status: "applied" } : { status: "refused", reason: `${answer.refusal}: ${answer.why}` };
      },
    }, confirmationWords(args.options, args.flags["yes"] === true, typed));
    const applied = journal.entries.filter(r => r.status === "applied").length;
    const refused = journal.entries.filter(r => r.status === "refused");
    const after = await readShoreList(a => askShore(a, did), selected);
    if (!after.ok) throw new Error(`settlement journal saved; final shore unread: ${after.refusal}: ${after.why}`);
    emit(args, { ok: refused.length === 0, data: { op: "settle", journal: title, applied, refused, pending: after.pending.length, preview }, human: () => {
      console.log(`applied ${applied} · refused ${refused.length} · pending ${after.pending.length} · journal ${title}`);
      for (const entry of refused) console.log(`${String(entry["bagId"])} ${String(entry["uri"])}: ${entry.reason}`);
    } });
    return refused.length ? 4 : 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    emit(args, { ok: false, error: { code: "settlement-incomplete", message }, human: () => console.error(`lares shore settle: ${message}`) });
    return 4;
  }
}
