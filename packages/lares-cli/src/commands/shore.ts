/**
 * lares shore — a person's answers at the disk shore.
 *
 *   lares shore [list] [face=N]                         what pends for a hand (a lit sibling's shore by its face)
 *   lares shore restore (<uri>… | all=true count=<n>) [bag=<bagUri>] [yes=true]
 *   lares shore remove  (<uri>… | all=true count=<n>) [bag=<bagUri>] [yes=true]
 *   lares shore settle  bag=<bagUri|slug> pending=true
 *   lares shore lift-kahua count=<n>
 *   lares shore flush
 *   lares shore log [kind=<k>] [held=true] [boot=<id>]
 *
 * The disk projector decides every file a hand moved by itself: the island's capture door lands its words in the records,
 * or stands them as parallel drafts ("Draft of 'X' by disk") where the records moved too, and nothing waits for a
 * hand. A draft reads and settles as any parallel draft does, in the wiki. One state alone holds for a person:
 *
 *   · A PENDING REMOVAL: a file vanished from the path its base names. Nothing writes it back and nothing
 *     tombstones its records. `restore` writes the file back from the records; `remove` takes the carrier out
 *     of its own bag's layer and retracts it to absent. Only where a lower layer holds the title too does the
 *     removal raise a kāpae: the confirmation line names that layer, the person's y approves it (`kapae: true`),
 *     and `yes=true` alone leaves the island refusing `remove-raises-kapae` by name. Each answer rides a person's hand:
 *     the vessel's socket refuses a seat's `restore` or `remove` (`shoreHandCode`, `@lararium/node`).
 *
 * THE SHORE NAMES WHAT IT LETS GO. Where a commit took a pending removal's file from its checkout, `list`, the `remove`
 * answer and the lay's closing lines name that commit beside the row: short sha, subject, PR, and the ashes git keeps
 * (`<sha>^:<path>`); `remove` adds where the commit says the substance went. JSON carries it as `retiredBy`. A receipt,
 * never a gate: no checkout, no git, or a spent bound leaves every line as it stands (`shore-retirement.ts`).
 *
 * `list` looks at the disk first, so what it shows stands true to the bytes at that instant, and it reads
 * every page the island answers, so a list of any length names every row. An answer over more than one
 * pending removal names the count its giver read. Where that count moved, the island refuses by name and
 * nothing changes.
 *
 * The verb rides two lines over the daemon's sock: into the active wiki's island (`wiki-act`) and into the
 * daemon island (the `shore` verb itself), each answering for the mirrors it holds (`askShore`). The list
 * reads both as one shore and names each row's island; an answer goes to the island that holds its state.
 *
 * `settle pending=true` resumes a settle word that stalled: `lares ingest apply=true` leaves the carriers still
 * waiting as the bag's record under the house's run dir (`settlePendingPath`), and this act asks the word
 * again over them alone, then clears the record (settled whole) or rewrites it (still waiting).
 *
 * `lift-kahua count=<n>` lifts the kahua items a lay previewed and left pending (`seed-mirrors.ts`): it runs the lay's
 * mirror leg again, and lifts only where n equals the count the preview reads now; a wrong count refuses and lifts nothing.
 * `list` names each pending item (face, title, body digest) beside the shore's own rows.
 *
 * `flush` asks the vessel to flush EVERY island that mounts a disk shore (the daemon's with each lit sibling's projector, and
 * every resident wiki's: the same flush the teardown runs, through the custody door's `shore-flush` frame), and names what each
 * wrote, what it could not and why (`askShoreFlush`). It takes nothing and asks no confirmation. Exit: 0 every island wrote what
 * it owed · 4 a carrier stayed unwritten · 3 an island, or the vessel, could not answer.
 *
 * `face=N` names a LIT SIBLING's shore: every lit face projects under its own root through its own projector in the daemon
 * island, so `list`, `restore` and `remove` read and answer that face's pending removals without wearing it. A face that
 * stands no projection refuses `face-unprojected`. `settle`, `flush` and `lift-kahua` read no face, so each refuses `face=`
 * as usage.
 */

import { createInterface } from "readline/promises";
import { stdin, stdout } from "process";
import type { ParsedArgs } from "../parse-args.js";
import { emit, exitFor, wantsJson } from "../render.js";
import { verbFailure } from "../verb-call.js";
import { helpLines } from "../command-help.js";
import { vesselDid } from "../env.js";
import { askShore, askSettle, askShoreFlush, readShoreList, readSettlePending, shoreFlushExit, type ShoreAnswer, type ShoreFlushReading } from "../shore-core.js";
import { cmdShoreLog } from "./shore-log.js";
import { cmdShoreSettlement } from "./shore-settlement.js";
import { readKahuaPending, LIVE_MIRROR_DOORS } from "../seed-mirrors.js";
import { runMirrors } from "../seed-mirror-leg.js";
import { otakiageLine, pendingReceipts, retirementLine, withRetiredBy, RETIREMENT_BOUND_MS, type Retirement } from "../shore-retirement.js";

/** The acts this door carries. */
export const SHORE_ACTS = ["list", "restore", "remove", "settle", "lift-kahua", "flush", "log"] as const;
export type ShoreAct = (typeof SHORE_ACTS)[number];
/** The acts a lit sibling's shore answers by its face (`face=N`); the rest read the worn face, or no face at all. */
const FACE_ACTS: ReadonlySet<ShoreAct> = new Set(["list", "restore", "remove"]);

/** A refusal ends with the door's lines, drawn from the carriers (`lares help shore` prints the same). */
function printUsage(): void {
  for (const line of helpLines("shore")) console.error(line);
}

/** The args one act sends, or the usage fault that stops it. */
export function shoreArgs(act: ShoreAct, args: ParsedArgs): { readonly args: Record<string, unknown> } | { readonly usage: string } {
  const bag = args.options["bag"];
  const faceText = args.options["face"];
  if (faceText !== undefined) {
    if (!/^(?:0|[1-9][0-9]*)$/.test(faceText)) return { usage: `face= names a handle index (a whole number from 0); "${faceText}" names none` };
    if (!FACE_ACTS.has(act) && !(act === "settle" && !args.flags["pending"])) return { usage: `${act} takes no face=: only ${[...FACE_ACTS].join(", ")} reach a lit sibling's shore` };
  }
  const withBag = { ...(bag ? { bag } : {}), ...(faceText !== undefined ? { face: Number(faceText) } : {}) };
  if (act === "list") return { args: { op: "list", ...withBag } };
  if (act === "flush") return { args: { op: "flush" } };
  if (act === "log") return { args: { op: "log" } };
  if (act === "lift-kahua") {
    const countText = args.options["count"];
    if (countText === undefined || !/^(?:0|[1-9][0-9]*)$/.test(countText)) return { usage: "lift-kahua names the count of pending kahua items `lares shore` lists: lares shore lift-kahua count=<n>" };
    return { args: { op: "lift-kahua", count: Number(countText) } };
  }
  if (act === "settle") {
    if (args.flags["pending"]) return bag ? { args: { op: "settle", bag, pending: true } } : { usage: "pending=true names bag=<bagUri|slug> to resume the stalled projection word" };
    if (args.options["settle"] !== undefined && args.options["settle"] !== "unobserved") return { usage: "settle= accepts unobserved, the keeper's testimony for unwatched deletions" };
    return { args: { op: "settle", ...withBag } };
  }
  const uris = args.positional.slice(1);
  const all = Boolean(args.flags["all"]);
  const countText = args.options["count"];
  const count = countText !== undefined ? Number(countText) : undefined;
  if (count !== undefined && (!Number.isInteger(count) || count < 0)) return { usage: `count= names a whole number of carriers; "${countText}" names none` };
  if (all && uris.length > 0) return { usage: `${act} names carriers or all=true, never both` };
  if (!all && uris.length === 0) return { usage: `${act} names a carrier, or all=true with count=: lares shore ${act} <uri>` };
  if ((all || uris.length > 1) && count === undefined) return { usage: `${act} over more than one carrier names the count that stands pending: count=<n> (read it from \`lares shore\`)` };
  return { args: { op: act, ...(all ? { all: true } : { uris }), ...(count !== undefined ? { count } : {}), ...withBag } };
}

/** One carrier a remove would raise a kāpae over: the layers beneath its bag that hold its title. */
export interface RemoveRaising { readonly uri: string; readonly beneath: readonly string[] }

/**
 * The carriers a remove would raise a kāpae over, read off the pending rows the island named (`beneath`): the
 * carriers the act names, or with `all` every row of the named bag. A row with nothing beneath retracts to absent.
 */
export function removeRaisingOf(rows: ReadonlyArray<Record<string, unknown>>, shaped: Readonly<Record<string, unknown>>): RemoveRaising[] {
  const uris = Array.isArray(shaped["uris"]) ? (shaped["uris"] as string[]) : null;
  const bag = typeof shaped["bag"] === "string" ? shaped["bag"] : null;
  return rows
    .filter((row) => (uris === null ? shaped["all"] === true : uris.includes(String(row["uri"]))) && (bag === null || row["bagId"] === bag))
    .filter((row) => Array.isArray(row["beneath"]) && (row["beneath"] as unknown[]).length > 0)
    .map((row) => ({ uri: String(row["uri"]), beneath: (row["beneath"] as unknown[]).map(String) }));
}

/** What a person confirms before an act that writes; a remove names each kāpae a lower layer makes it raise. */
export function confirmLine(act: ShoreAct, shaped: Record<string, unknown>, raising: readonly RemoveRaising[] = []): string {
  const what = shaped["all"] === true ? `all ${String(shaped["count"])} pending carrier(s)` : (shaped["uris"] as string[]).join(", ");
  return act === "restore"
    ? `restore ${what}: each file returns from the records. Proceed? [y/N] `
    : raising.length === 0
      ? `remove ${what}: each carrier leaves its bag, and nothing stands in its place. Proceed? [y/N] `
      : `remove ${what}: each carrier leaves its bag; ${raising.map((r) => `a lower layer (${r.beneath.join(", ")}) holds ${r.uri}`).join("; ")}, so the removal raises a kāpae and it never returns. Proceed? [y/N] `;
}

/** The one bag the rows a remove names stand in, where the act names none and one bag alone holds them; else null. */
export function removeBagOf(rows: ReadonlyArray<Record<string, unknown>>, shaped: Readonly<Record<string, unknown>>): string | null {
  if (typeof shaped["bag"] === "string") return null;
  const uris = Array.isArray(shaped["uris"]) ? (shaped["uris"] as string[]) : null;
  const bags = new Set(rows.filter((row) => (uris === null ? shaped["all"] === true : uris.includes(String(row["uri"])))).map((row) => String(row["bagId"])));
  return bags.size === 1 ? [...bags][0]! : null;
}

/** The rows a remove's confirmation reads, inside the receipt's budget; an unread shore names no kāpae. */
async function readRemoveRaising(shaped: Readonly<Record<string, unknown>>): Promise<RemoveRaising[]> {
  try {
    const did = await vesselDid();
    const listed = await Promise.race([
      readShoreList((a) => askShore(a, did), typeof shaped["bag"] === "string" ? { bag: shaped["bag"] } : {}),
      new Promise<null>((resolve) => { const t = setTimeout(() => resolve(null), RETIREMENT_BOUND_MS); t.unref(); }),
    ]);
    return listed !== null && listed.ok ? removeRaisingOf(listed.pending, shaped) : [];
  } catch { return []; }
}

export async function cmdShore(args: ParsedArgs): Promise<number> {
  const act = (args.positional[0] ?? "list") as ShoreAct;
  if (!(SHORE_ACTS as readonly string[]).includes(act)) { console.error(`lares shore: unknown act "${act}"`); printUsage(); return 2; }
  const shaped = shoreArgs(act, args);
  if ("usage" in shaped) {
    emit(args, { ok: false, error: { code: "usage", message: shaped.usage }, human: () => { console.error(`lares shore: ${shaped.usage}`); printUsage(); } });
    return exitFor("usage");
  }

  // LOG reads the vessel's log records (`shore-log`); it writes nothing and asks no hand.
  if (act === "log") return cmdShoreLog(args);

  // LIFT-KAHUA: the count IS the confirmation, so it asks nothing more; the mirror leg refuses a count that moved.
  if (act === "lift-kahua") {
    return runMirrors({ apply: true, liftKahua: String(shaped.args["count"]), json: wantsJson(args) }, LIVE_MIRROR_DOORS);
  }

  // An act that writes asks first (a person at a TTY), or carries `yes=true`.
  if (act !== "list" && act !== "settle" && act !== "flush" && !args.flags["yes"]) {
    if (wantsJson(args)) {
      emit(args, { ok: false, error: { code: "usage", message: "confirmation required", hint: "pass yes=true for non-interactive (agent) invocation" }, human: () => { /* unreachable */ } });
      return exitFor("usage");
    }
    // A REMOVE READS ITS ROWS FIRST, so the line names each kāpae a lower layer makes it raise; the person's y approves
    // it (`kapae: true`). An unread shore names none, and the island then refuses any kāpae by name.
    const raising = act === "remove" ? await readRemoveRaising(shaped.args) : [];
    const rl = createInterface({ input: stdin, output: stdout });
    const answer = await rl.question(confirmLine(act, shaped.args, raising));
    rl.close();
    if (!/^y(es)?$/i.test(answer.trim())) { console.log("aborted"); return 1; }
    if (raising.length > 0) (shaped.args as Record<string, unknown>)["kapae"] = true;
  }

  // SETTLE --PENDING resumes the word a stalled settle left as the bag's record, over those carriers alone.
  if (act === "settle") return args.flags["pending"] ? resumeSettle(args, String(shaped.args["bag"])) : cmdShoreSettlement(args);

  // FLUSH asks the vessel's whole-island flush through the custody door, and reads each island's answer (`askShoreFlush`).
  if (act === "flush") {
    let reading: ShoreFlushReading;
    try { reading = await askShoreFlush(); } catch (err) {
      const f = verbFailure(err);
      emit(args, { ok: false, error: { code: f.code, message: f.message }, human: () => console.error(`lares shore flush: ${f.message}`) });
      return exitFor(f.code);
    }
    const code = shoreFlushExit(reading);
    emit(args, {
      ok: code === 0, data: { op: "flush", ...reading },
      human: () => {
        if (reading.islands.length === 0) console.log("no island mounts a disk shore: nothing to flush");
        for (const part of reading.islands) {
          if (!part.answered) { console.log(`${part.island}: did not answer: ${part.refusal}: ${part.why}`); continue; }
          console.log(`${part.island}: wrote ${part.writtenCount} owed carrier(s) (${part.fileWrites} file write(s)); ${part.unwrittenCount} unwritten`);
          for (const u of part.unwritten) console.log(`  ${String(u["state"])} ${String(u["uri"])}${typeof u["face"] === "number" ? ` (h${u["face"]})` : ""}: ${String(u["why"])}`);
          // NO BASE WAITS SILENT: each Synced base pin still waiting on its seal, by count and by name.
          if ((part.pendingPinCount ?? 0) > 0) {
            console.log(`  ${part.pendingPinCount} base pin(s) wait on their seal${(part.pendingPinUnreadCount ?? 0) > 0 ? ` (${part.pendingPinUnreadCount} on a rest that answered nothing readable)` : ""}${(part.waitingBaseCount ?? 0) > 0 ? `; ${part.waitingBaseCount} wave base(s) wait with them` : ""}: each lands once its document's saves rest, and a crash costs none (the next boot pins again)`);
            for (const pin of part.pendingPins ?? []) console.log(`    ${String(pin["uri"])}${typeof pin["face"] === "number" ? ` (h${pin["face"]})` : ""}: ${String(pin["why"])}`);
          }
        }
      },
    });
    return code;
  }

  let did: string;
  try { did = await vesselDid(); } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    emit(args, { ok: false, error: { code: "not-found", message: msg }, human: () => console.error(`lares shore: ${msg}`) });
    return exitFor("not-found");
  }

  // LIST reads every page the island answers (`readShoreList`), so a mass vanish of any size lists whole.
  if (act === "list") {
    let listed: Awaited<ReturnType<typeof readShoreList>>;
    try {
      listed = await readShoreList((a) => askShore(a, did), shaped.args);
    } catch (err) {
      const f = verbFailure(err);
      emit(args, {
        ok: false, ...(f.requestId !== undefined ? { requestId: f.requestId } : {}),
        error: { code: f.code, message: f.message, ...(f.hint !== undefined ? { hint: f.hint } : {}) },
        human: () => { console.error(`lares shore: ${f.message}`); if (f.hint !== undefined) console.error(`  ${f.hint}`); },
      });
      return exitFor(f.code);
    }
    if (!listed.ok) {
      const refused = listed;
      emit(args, {
        ok: false, ...(refused.requestId !== undefined ? { requestId: refused.requestId } : {}),
        error: { code: refused.refusal ?? "verb-error", message: refused.why ?? "the island refused" },
        human: () => console.error(`lares shore list: ${refused.refusal}: ${refused.why}`),
      });
      return exitFor("verb-error");
    }
    const { pending } = listed;
    // THE RECEIPT: each pending removal whose file a commit took from the checkout names that commit (`shore-retirement.ts`).
    const receipts = pendingReceipts(pending);
    const kahua = readKahuaPending();
    emit(args, {
      ok: true, ...(listed.requestId !== undefined ? { requestId: listed.requestId } : {}),
      data: { op: "list", pending: withRetiredBy(pending, receipts), pendingCount: pending.length, kahuaPending: kahua, kahuaPendingCount: kahua.length },
      human: () => {
        if (kahua.length > 0) {
          console.log(`${kahua.length} kahua item(s) wait for a hand: a lay previewed them and nothing lifted on yes=true alone`);
          for (const k of kahua) console.log(`  h${k.handleIndex}${k.petname ? ` ("${k.petname}")` : ""}  ${k.title}  sha256:${k.digest.slice(0, 16)}  ${k.state === "differs" ? "differs from the standing head" : "new"}`);
          // A lift rides its own face's wear: the count names what the daemon MOUNT's items come to, face by face.
          for (const handleIndex of [...new Set(kahua.map((k) => k.handleIndex))].sort((a, b) => a - b)) {
            const n = kahua.filter((k) => k.handleIndex === handleIndex).length;
            console.log(`  lift h${handleIndex}'s under its own grant, wearing it (\`lares vault unlock face=${handleIndex}\`): \`lares shore lift-kahua count=${n}\``);
          }
        }
        if (pending.length === 0) { if (kahua.length === 0) console.log("the disk shore holds nothing for a hand"); return; }
        for (const line of shorePendingLines(pending, receipts)) console.log(line);
      },
    });
    return 0;
  }

  // A REMOVE names what it lets go: the pending rows read first (a read alone; an unread shore names no receipt), and
  // each carrier the answer reached carries its retiring commit and where its substance went. The read and the receipt
  // spend one budget (RETIREMENT_BOUND_MS), so the receipt adds at most that much before the answer is asked.
  let named: ReadonlyArray<Record<string, unknown>> = [];
  let receipts: ReadonlyMap<string, Retirement> = new Map();
  if (act === "remove") {
    const deadline = performance.now() + RETIREMENT_BOUND_MS;
    try {
      const listed = await Promise.race([
        readShoreList((a) => askShore(a, did), typeof shaped.args["bag"] === "string" ? { bag: shaped.args["bag"] } : {}),
        new Promise<null>((resolve) => { const t = setTimeout(() => resolve(null), RETIREMENT_BOUND_MS); t.unref(); }),
      ]);
      if (listed !== null && listed.ok) { named = listed.pending; receipts = pendingReceipts(named, { deadline }); }
    } catch { /* the receipt stays unread; the answer stands */ }
    // THE REMOVE NAMES ITS BAG where the rows it read name one, so the routed gate reads that bag's cap and, for house
    // canon, the Kahu hand: the record leaves that bag's own layer.
    const bagOf = removeBagOf(named, shaped.args);
    if (bagOf !== null) (shaped.args as Record<string, unknown>)["bag"] = bagOf;
  }

  let answer: ShoreAnswer;
  try {
    answer = await askShore(shaped.args, did);
  } catch (err) {
    const f = verbFailure(err);
    emit(args, {
      ok: false, ...(f.requestId !== undefined ? { requestId: f.requestId } : {}),
      error: { code: f.code, message: f.message, ...(f.hint !== undefined ? { hint: f.hint } : {}) },
      human: () => { console.error(`lares shore: ${f.message}`); if (f.hint !== undefined) console.error(`  ${f.hint}`); },
    });
    return exitFor(f.code);
  }

  if (!answer.ok) {
    emit(args, {
      ok: false, ...(answer.requestId !== undefined ? { requestId: answer.requestId } : {}),
      error: { code: answer.refusal ?? "verb-error", message: answer.why ?? "the island refused" },
      data: answer.output,
      human: () => console.error(`lares shore ${act}: ${answer.refusal}: ${answer.why}`),
    });
    return exitFor("verb-error");
  }

  const answeredBag = typeof answer.output["bag"] === "string" ? answer.output["bag"] : undefined;
  const retiredBy = retiredByCarrier(answeredRows(answer.output).done, answeredBag, named, receipts);
  emit(args, {
    ok: true, ...(answer.requestId !== undefined ? { requestId: answer.requestId } : {}),
    data: Object.keys(retiredBy).length > 0 ? { ...answer.output, retiredBy } : answer.output,
    human: () => {
      const reached = answeredRows(answer.output);
      console.log(`${act === "restore" ? "restored" : "removed"} ${reached.doneCount} carrier(s) (${String(answer.output["bag"])})`);
      for (const line of removeReceiptLines(reached.done, answeredBag, named, receipts)) console.log(line);
      if (reached.done.length < reached.doneCount) console.log(`  (the answer named ${reached.done.length} of them)`);
      for (const uri of reached.left) console.error(`  ⚠ still pending: ${uri}`);
      const raised = Array.isArray(answer.output["raised"]) ? (answer.output["raised"] as Array<{ uri: string; beneath: string[] }>) : [];
      for (const r of raised) console.log(`  kāpae raised over ${r.uri}: a lower layer (${r.beneath.join(", ")}) holds it, and it stays set aside`);
      // A removal that unshadowed a lower copy: this bag let it go, and the meme still stands from that bag.
      const standing = Array.isArray(answer.output["unshadowed"]) ? (answer.output["unshadowed"] as Array<{ uri: string; bag: string }>) : [];
      for (const u of standing) console.error(`  ⚠ still stands from ${u.bag}: ${u.uri}`);
      const standingCount = typeof answer.output["unshadowedCount"] === "number" ? (answer.output["unshadowedCount"] as number) : standing.length;
      if (standing.length < standingCount) console.error(`  ⚠ ${standingCount} carrier(s) still stand from a lower bag in all: \`lares shore\` names each`);
      if (reached.left.length < reached.leftCount) console.error(`  ⚠ ${reached.leftCount} carrier(s) still pending in all: \`lares shore\` names each`);
    },
  });
  // An answer that left a carrier pending did not take everything it named.
  return answeredRows(answer.output).leftCount > 0 ? exitFor("verb-error") : 0;
}

/** Resume a stalled settle word from the bag's record: counts out, the record cleared or rewritten. */
async function resumeSettle(args: ParsedArgs, bagNamed: string): Promise<number> {
  const record = readSettlePending(bagNamed);
  if (record === null) {
    emit(args, { ok: true, data: { op: "settle", bag: bagNamed, record: null }, human: () => console.log(`no settle record stands for ${bagNamed}: nothing waits to resume`) });
    return 0;
  }
  let did: string;
  try { did = await vesselDid(); } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    emit(args, { ok: false, error: { code: "not-found", message: msg }, human: () => console.error(`lares shore: ${msg}`) });
    return exitFor("not-found");
  }
  let read;
  try {
    read = await askSettle((a) => askShore(a, did), record.bag, record.carriers, { record: true });
  } catch (err) {
    const f = verbFailure(err);
    emit(args, {
      ok: false, ...(f.requestId !== undefined ? { requestId: f.requestId } : {}),
      error: { code: f.code, message: f.message, ...(f.hint !== undefined ? { hint: f.hint } : {}) },
      human: () => { console.error(`lares shore settle: ${f.message}`); if (f.hint !== undefined) console.error(`  ${f.hint}`); },
    });
    return exitFor(f.code);
  }
  const counts = { op: "settle", bag: record.bag, asked: record.carriers.length, ...read };
  if (!read.settled && !read.stalled) {
    emit(args, { ok: false, data: counts, error: { code: read.refusal ?? "verb-error", message: read.why ?? "the island refused" }, human: () => console.error(`lares shore settle: ${read.refusal}: ${read.why}; the record still stands`) });
    return exitFor("verb-error");
  }
  emit(args, {
    ok: read.settled, data: counts,
    ...(read.stalled ? { error: { code: "outcome-unknown", message: read.why ?? "the settle stalled" } } : {}),
    human: () => {
      console.log(`settled ${read.settledCount} · ${read.pendingCount} pending · ${read.stalledCount} stalled (${record.bag}, ${record.carriers.length} asked)${read.elsewhereCount > 0 ? `; ${read.elsewhereCount} project from a higher bag` : ""}`);
      if (read.stalled) {
        for (const uri of read.pendingUris) console.error(`  pending: ${uri}`);
        console.error(`  ⚠ ${read.pendingCount} carrier(s) still wait; the record stands at ${read.recordPath ?? "(unwritten)"}: \`lares shore settle bag=${record.bag} pending=true\` asks again`);
      } else console.log("  the record clears: every carrier it named settled");
    },
  });
  return read.stalled ? exitFor("outcome-unknown") : 0;
}

/**
 * The carriers an answer over pending removals reached and left. Past the outcome's row cap the rows stay
 * behind, so the counts the island answered decide; a count that stays absent reads as the rows it holds.
 */
export function answeredRows(output: Readonly<Record<string, unknown>>): { done: string[]; doneCount: number; left: string[]; leftCount: number } {
  const rows = (name: string): string[] => (Array.isArray(output[name]) ? (output[name] as string[]) : []);
  const counted = (name: string, held: number): number => (typeof output[name] === "number" ? (output[name] as number) : held);
  const done = rows("done");
  const left = rows("left");
  return { done, doneCount: counted("doneCount", done.length), left, leftCount: counted("leftCount", left.length) };
}

/** The pending removals as `lares shore list` names them: the count, each row, and the answer. */
export function shorePendingLines(pending: ReadonlyArray<Record<string, unknown>>, receipts: ReadonlyMap<string, Retirement>): string[] {
  const bags = new Map<string, number>();
  for (const p of pending) {
    const bag = String(p["bagId"]);
    bags.set(bag, (bags.get(bag) ?? 0) + 1);
  }
  return [
    "  settle: `lares shore settle` previews every row, then asks one yes; `settle=unobserved` beside yes records your testimony for unwatched deletions",
    `${pending.length} pending removal(s): the file vanished where a base stands; nothing writes back and nothing tombstones`,
    ...[...bags].map(([bag, count]) => `  ${bag} · ${count} pending`),
    ...pending.flatMap((p) => {
      const reason = String((p["settlement"] as { reason?: string } | undefined)?.reason ?? "evidence-unread");
      const row = `  ${String(p["uri"])}  bag ${String(p["bagId"])}${p["island"] === "daemon" ? " (daemon island)" : ""}  ${String(p["path"])} · ${reason}`;
      const r = receiptOf(p, receipts);
      return r === undefined ? [row] : [row, `      ${retirementLine(r)}`];
    }),
    "  steps: `lares shore restore <uri>` · `lares shore remove <uri>`",
    ...[...bags].map(([bag, count]) => `  bag steps: \`lares shore restore all=true count=${count} bag=${bag}\` · \`lares shore remove all=true count=${count} bag=${bag}\``),
  ];
}

/** The carriers a remove answer reached, each named, with the receipt of the bag the answer reached. */
export function removeReceiptLines(done: readonly string[], bag: string | undefined, pending: ReadonlyArray<Record<string, unknown>>, receipts: ReadonlyMap<string, Retirement>): string[] {
  const byBag = retiredByCarrier(done, bag, pending, receipts);
  return done.flatMap((uri) => {
    // Where the answer names no bag, a carrier reads its receipt only when one bag alone names it.
    const held = Object.values(byBag).map((rows) => rows[uri]).filter((r): r is Retirement => r !== undefined);
    const r = held.length === 1 ? held[0] : undefined;
    return r === undefined ? [`  ${uri}`] : [`  ${uri}`, `      ${retirementLine(r)}`, `      ${otakiageLine(r)}`];
  });
}

/** One pending row's receipt, by the path the island named. */
function receiptOf(row: Readonly<Record<string, unknown>>, receipts: ReadonlyMap<string, Retirement>): Retirement | undefined {
  return typeof row["path"] === "string" ? receipts.get(row["path"]) : undefined;
}

/**
 * The receipts of the carriers an answer reached, keyed by bag, then carrier: a carrier two bags name keeps each bag's
 * own receipt. Where the answer names its bag, only that bag's rows read.
 */
export function retiredByCarrier(done: readonly string[], bag: string | undefined, pending: ReadonlyArray<Record<string, unknown>>, receipts: ReadonlyMap<string, Retirement>): Record<string, Record<string, Retirement>> {
  const reached = new Set(done);
  const out: Record<string, Record<string, Retirement>> = {};
  for (const row of pending) {
    const uri = String(row["uri"]);
    const rowBag = String(row["bagId"]);
    const r = receiptOf(row, receipts);
    if (!reached.has(uri) || r === undefined || (bag !== undefined && rowBag !== bag)) continue;
    const inBag = (out[rowBag] ??= {});
    inBag[uri] ??= r;
  }
  return out;
}
