/**
 * outbox-pour — THE HALF THAT SENDS (lar:///ha.ka.ba/shrine/sprite/iris#/outbox): each wiki's resting line, poured under that wiki's
 * lock. The half that rests a word stands in `outbox.ts`, which loads with node alone.
 */
import { createHash } from "node:crypto";
import { join } from "node:path";
import { readQualifiedLar } from "@lararium/mesh/realm-prefix";
import { isMuFault, readMu } from "@lararium/tw5/dials";
import { flockOn } from "@lararium/node/kernel-lock";
import { burn, enqueue, freshRequestId, holdSuperseded, listOutbox, outboxDir, POURING_ENV, pourable, readEntry, writeEntry, type OutboxEntry, type OutboxIntent, type PourAnswer, type PourReport } from "./outbox.js";

/** The wiki an intent writes to, as its address names it: the word between the slashes, else the realm before them, else the
 *  older `recipe` param. A blank address and an act naming no page share the worn face's own line. */
export function wikiOf(intent: OutboxIntent): string {
  const said: Record<string, unknown> = intent.kind === "call" ? { ...intent.args, ...(intent.args["params"] as object | undefined) }
    : Object.fromEntries(intent.argv.filter((w) => /^(title|stream)=/.test(w)).map((w) => [w.slice(0, w.indexOf("=")), w.slice(w.indexOf("=") + 1)]));
  for (const word of [said["title"], said["stream"]]) {
    const read = typeof word === "string" ? readQualifiedLar(word) : null;
    if (read?.ok && (read.lar.slug ?? read.lar.owner) !== null) return (read.lar.slug ?? read.lar.owner)!;
  }
  return typeof said["recipe"] === "string" && said["recipe"].trim() !== "" ? said["recipe"].trim() : "default";
}

/** Whether a call lands nothing by its own carry: a preview (any `_`), or a msg's inbox (`mu=?0`). Such a call never rests, and one
 *  that rested before this law leaves at its turn: no answer to it ever says it landed, so it would ride every pour. */
export function landsNothing(verb: string, params: Readonly<Record<string, unknown>> | undefined): boolean {
  if (params?.["mu"] === undefined || params["mu"] === null) return false;
  const mu = readMu(params["mu"]);
  return !isMuFault(mu) && (mu.tools.includes("_") || ((verb === "msg" || verb === "lar:///engine.msg.lands") && mu.carry === "?0"));
}

/** The lock one wiki's line pours under. */
export const pourLock = (dir: string, wiki: string): string => join(dir, `.pour-${createHash("sha256").update(wiki).digest("hex").slice(0, 16)}.lock`);

/**
 * POUR THE OUTBOX through `send`, one line per wiki, the lines side by side and each in the seat's count: a landed entry burns;
 * an owed one keeps and pours again; a refusal holds its entry with the refusal's words; a silent door stops its own line, the
 * rest of that line left resting. Held entries and entries a live hand is sending are skipped. ONE HAND POURS A WIKI AT A TIME,
 * under that wiki's flock. A hand names its `wiki` and waits for that line alone; a standing pourer names none, takes every
 * line, and leaves one another hand pours. A process replaying a line from the outbox (`LARES_OUTBOX_POURING`) pours nothing.
 */
export async function pour(send: (entry: OutboxEntry) => Promise<PourAnswer>, opts: { readonly dir?: string | null; readonly env?: NodeJS.ProcessEnv; readonly wiki?: string } = {}): Promise<PourReport> {
  const dir = opts.dir === undefined ? outboxDir(opts.env) : opts.dir;
  const landed: string[] = [];
  const voided: string[] = [];
  const held: { id: string; message: string }[] = [];
  const owed: { id: string; message: string }[] = [];
  let silent: string | null = null;
  const report = (): PourReport => ({ landed, voided, held, owed, silent, resting: listOutbox(dir).length });
  if ((opts.env ?? process.env)[POURING_ENV] === "1" || dir === null) return report();
  const receipts: string[] = [];
  const line = async (wiki: string, only?: ReadonlySet<string>): Promise<void> => {
    // Where no `flock` answers (a host without it), the line runs unlocked: each entry's one request id still joins a second send.
    const release = await flockOn(pourLock(dir, wiki), opts.wiki !== undefined, "outbox-pour", true);
    if (release === null) return;
    try {
      for (const listed of listOutbox(dir)) {
        if (wikiOf(listed.intent) !== wiki || (only !== undefined && !only.has(listed.id))) continue;
        // Read again at its turn: its own caller may have settled or claimed it since the list.
        const entry = readEntry(dir, listed.id);
        if (entry === null || !pourable(entry)) continue;
        if (entry.intent.kind === "call" && landsNothing(String(entry.intent.args["verb"]), entry.intent.args["params"] as Record<string, unknown> | undefined)) { burn(entry.id, dir); voided.push(entry.id); continue; }
        let answer: PourAnswer;
        try { answer = await send(entry); }
        catch (err) { answer = { state: "silent", message: err instanceof Error ? err.message : String(err) }; }
        if (answer.state === "silent") { silent = answer.message; break; }
        // Queue the receipt before disposing of the write. A crash here replays the same request and creates the same receipt.
        if (entry.intent.kind === "call" && entry.intent.notify && (answer.state === "landed" || answer.state === "void" || answer.state === "refused")) {
          const outcome = answer.state === "landed" ? "landed" : `${answer.state}: ${answer.message}`;
          receipts.push(enqueue({ kind: "call", verb: "call", args: { verb: "lar:///engine.msg.lands", params: {
            // Each write holds its own receipt stream: concurrent outboxes cannot fork one shared msg log.
            stream: `outbox-${entry.id}`, from: "lar:///ha.ka.ba/shrine/sprite/iris/outbox", to: entry.intent.notify,
            note: `outbox ${entry.id}: ${outcome}`,
          }, surface: "mcp" } }, { hand: "outbox", why: "outcome-message", dir }).entry.id);
        }
        if (answer.state === "landed") { burn(entry.id, dir); holdSuperseded(entry, dir); landed.push(entry.id); continue; }
        if (answer.state === "void") { burn(entry.id, dir); voided.push(entry.id); continue; }
        // Withdrawn while it rode: nothing to write back.
        if (readEntry(dir, entry.id) === null) continue;
        if (answer.state === "owed" || answer.state === "waiting") {
          writeEntry(dir, { ...entry, why: answer.message, ...(answer.state === "waiting" || answer.ran === true ? { requestId: freshRequestId() } : {}) });
          owed.push({ id: entry.id, message: answer.message });
          continue;
        }
        writeEntry(dir, { ...entry, held: answer.message });
        held.push({ id: entry.id, message: answer.message });
      }
    } finally { await release(); }
  };
  const owing = listOutbox(dir).filter(pourable).map((entry) => wikiOf(entry.intent));
  await Promise.all([...new Set(owing)].filter((wiki) => opts.wiki === undefined || wiki === opts.wiki).map((wiki) => line(wiki)));
  // A receipt pours after the writes it tells of, on the worn face's own line, and stands in no line of its own making.
  if (receipts.length > 0 && silent === null) await line("default", new Set(receipts));
  return report();
}
