/**
 * outbox — IRIS KEEPS AN OUTBOX (lar:///ha.ka.ba/shrine/sprite/iris#/outbox).
 *
 * THE PUKA IT CLOSES. A hand's `put`, `msg` or closing `spirit hum` rests on the body's own disk BEFORE it gets sent, one file
 * per write, its intent whole, so a call its caller ends while the house restarts leaves its word behind. A `delete` or `rename`
 * that finds no door rests the same way. A write that finds no door names itself QUEUED to the hand.
 *
 * TWO KINDS OF INTENT, ONE OUTBOX. A `call` entry holds the vessel verb and its args as the door would have sent them (a
 * record write, a msg: one call); a `line` entry holds a CLI line whole (a spirit `ah`/`hum`: several calls the CLI runs in
 * order) and the stdin it carried. The CLI hand writes and pours the directory.
 *
 * IDEMPOTENT BY INTENT. An entry's file names the digest of its intent (kind, verb or line, params, face, stdin), so the same
 * write queued twice rests as one entry. Each entry mints its request id once, at queue time, and every pour sends that id:
 * a pour whose answer went missing re-sends a retry of the same request, never a second write.
 *
 * ONE HAND PER WIKI: a pour holds that wiki's kernel flock, and lists what rests once it holds it. A call
 * still running its own entry marks it in flight (pid and start time), so no pour sends it under that hand's feet; a dead
 * hand's mark reads as none.
 *
 * AN ENTRY BURNS ONLY ON A LANDED WORD: the house says the write landed and its save sealed (or the act already stands). `owed`
 * (the write stands in memory and rests nowhere yet), `rested: false` and an answer naming no decision the pour knows all KEEP
 * the entry, and the next pour sends it again under the same request id.
 *
 * A NOT-YET IS NO FINAL NO. `wiki-unreached` answers a house still seating its wikis, `vessel-composing` a vessel between two
 * compositions, `vessel-stops` a vessel letting go of its store with the act unrun,
 * `request-abandoned` a request whose caller hung up before the vessel ran it: the entry waits, never held, under a fresh
 * request id (the vessel keeps the first id's refusal and would hand it back).
 *
 * OLD STATE NEVER LANDS OVER NEW FROM THE SAME OUTBOX. Where a whole-page put lands, an older whole-page put of that title still
 * resting is HELD for a hand, its words kept. A newer value another body wrote stays outside this outbox's sight.
 *
 * THE KAIROS, NEVER A CLOCK. Nothing here waits or polls. The outbox pours when a hand next reaches the door: the CLI's next
 * call, and so the forge's dial-count wait too: a wake that rides the door through a vessel's restart starts a body whose first
 * `lares spirit om` is that next call.
 * A poured entry burns, and so does one whose act already stands (VOID ON REPLAY: the house answers a no-op, keyed on the
 * content it holds, so a write that landed before its answer went missing pours as nothing). A door still silent stops its wiki's line. A write the house refuses (a base it moved
 * past, a conflict, any refusal by name) keeps its entry, marked HELD with the refusal, for a hand to read and burn or re-send.
 *
 * WHERE IT RESTS: `LARES_OUTBOX`, else the house root's run dir (`LAR_ROOT/run/outbox`,
 * `LARES_HOUSE/run/outbox`); the forge's `/lar/run/outbox` binds a tray of its own on the host's disk. No generic home fallback: a process naming none of them refuses
 * `outbox-unseated` by name rather than writing somewhere nobody pours.
 */
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { flockOn } from "./kernel-lock.js";
import { readQualifiedLar } from "@lararium/mesh/realm-prefix";

/** One write the house could not take, kept whole. */
export type OutboxIntent =
  /** `face`: the face the call named. `worn`: the face its writer wore, where the call named none (`wornFace`). */
  | { readonly kind: "call"; readonly verb: string; readonly args: Record<string, unknown>; readonly face?: number; readonly worn?: number; readonly delivery?: string; readonly notify?: string }
  /** `summoned`: the `LARES_SUMMONED` word the line ran under, so a replay by another body lands in the same stream. */
  | { readonly kind: "line"; readonly argv: readonly string[]; readonly stdin?: string; readonly summoned?: string };

export interface OutboxEntry {
  readonly id: string;
  /** The hand that queued it (`cli`). */
  readonly hand: string;
  /** The request id every pour sends (minted once, at queue time). */
  readonly requestId: string;
  /** THE SEAT'S COUNT: one past the highest count resting when it queued. The pour replays by it, never by digest or clock. */
  readonly count: number;
  /** The base the write lands over, where it named one (read off the params for the hand's eye). */
  readonly base?: string;
  /** Why it queued: the door's own refusal words. */
  readonly why: string;
  readonly intent: OutboxIntent;
  /** HELD: the house answered and refused; the pour keeps the entry for a hand and sends it no more. */
  readonly held?: string;
  /** IN FLIGHT: the live process sending it right now; no pour touches it while that process lives. */
  readonly flight?: { readonly pid: number; readonly start: string };
}

/** One pour's answer for one entry, as the sender reads it. */
export type PourAnswer =
  | { readonly state: "landed" }
  /** VOID ON REPLAY: the act already stands (the house answers a no-op), so the entry burns as landed, named apart. */
  | { readonly state: "void"; readonly message: string }
  | { readonly state: "silent"; readonly message: string }
  /** OWED or unknown: the house took it and cannot say it sealed, so the entry keeps and pours again. */
  | { readonly state: "owed"; readonly message: string }
  /** NOT YET: nothing landed and the house may take it later, so the entry waits under a fresh request id. */
  | { readonly state: "waiting"; readonly message: string }
  | { readonly state: "refused"; readonly message: string };

export interface PourReport {
  readonly landed: string[];
  /** The entries whose act already stood: each burned as a no-op, keyed on the house's own answer, never a clock. */
  readonly voided: string[];
  readonly held: { id: string; message: string }[];
  /** Sent, and kept: the house did not say it sealed. */
  readonly owed: { id: string; message: string }[];
  /** The door went silent mid-pour (or never answered): the entries left rest for the next kairos. */
  readonly silent: string | null;
  readonly resting: number;
}

/** The env a pour's child line carries: a line replayed from the outbox never pours the outbox itself. */
export const POURING_ENV = "LARES_OUTBOX_POURING";

export class OutboxUnseated extends Error {
  constructor() {
    super("outbox-unseated: the door answers nothing and this process names no outbox (LARES_OUTBOX, LAR_ROOT or LARES_HOUSE), so the write could not rest; nothing landed and nothing queued");
    this.name = "OutboxUnseated";
  }
}

/** The outbox's directory for this process, or null where it names no seat. */
export function outboxDir(env: NodeJS.ProcessEnv = process.env): string | null {
  const word = (name: string): string => (env[name] ?? "").trim();
  if (word("LARES_OUTBOX").startsWith("/")) return word("LARES_OUTBOX");
  for (const name of ["LAR_ROOT", "LARES_HOUSE"]) if (word(name).startsWith("/")) return join(word(name), "run", "outbox");
  return null;
}

/**
 * The face this house last wore (`config/last-worn-face`, which the host shim writes at each wear), readable while the house
 * sleeps; null where this process sees no such file. A forge body names none, and its writes pour as the worn face.
 */
export function wornFace(env: NodeJS.ProcessEnv = process.env): number | null {
  for (const name of ["LARES_HOUSE", "LAR_ROOT"]) {
    const root = (env[name] ?? "").trim();
    if (!root.startsWith("/")) continue;
    try { const word = readFileSync(join(root, "config", "last-worn-face"), "utf8").trim(); if (/^(0|[1-9]\d*)$/.test(word)) return Number(word); }
    catch { /* no face rests remembered there */ }
  }
  return null;
}

/** A WORD BELONGS TO THE HAT IT WAS WRITTEN UNDER: a call that names no face takes the one its writer wears. */
function underItsHat(intent: OutboxIntent): OutboxIntent {
  if (intent.kind !== "call" || intent.face !== undefined || intent.worn !== undefined) return intent;
  const worn = wornFace();
  return worn === null ? intent : { ...intent, worn };
}

/** JSON with its object keys sorted, so one intent always digests to one id. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") {
    return `{${Object.keys(value as object).sort().filter((k) => (value as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canonical((value as Record<string, unknown>)[k])}`).join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}

/** The intent's digest: its entry's id and file name. */
export function intentId(intent: OutboxIntent): string {
  return createHash("sha256").update(canonical(intent)).digest("hex").slice(0, 24);
}

/** The base a call's params name (`base=`), for the hand's eye. */
function baseOf(intent: OutboxIntent): string | undefined {
  if (intent.kind !== "call") return undefined;
  const params = intent.args["params"] as Record<string, unknown> | undefined;
  const base = params?.["base"] ?? intent.args["base"];
  return typeof base === "string" && base !== "" ? base : undefined;
}

const fileOf = (dir: string, id: string): string => join(dir, `${id}.json`);

function writeEntry(dir: string, entry: OutboxEntry): void {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const tmp = join(dir, `.${entry.id}.${process.pid}.tmp`);
  writeFileSync(tmp, `${JSON.stringify(entry, null, 2)}\n`, { mode: 0o600 });
  renameSync(tmp, fileOf(dir, entry.id));
}

/**
 * QUEUE ONE WRITE: its intent rests whole on the body's disk. The same intent queued again keeps the first entry (its request id
 * stands) and answers `fresh: false`.
 */
export function enqueue(asked: OutboxIntent, opts: { readonly hand: string; readonly why: string; readonly dir?: string | null; readonly requestId?: string; readonly flight?: OutboxEntry["flight"] }): { entry: OutboxEntry; path: string; fresh: boolean } {
  const dir = opts.dir === undefined ? outboxDir() : opts.dir;
  if (dir === null) throw new OutboxUnseated();
  const intent = underItsHat(asked);
  const id = intentId(intent);
  const path = fileOf(dir, id);
  const standing = readEntry(dir, id);
  if (standing !== null) return { entry: standing, path, fresh: false };
  const base = baseOf(intent);
  const count = listOutbox(dir).reduce((n, e) => Math.max(n, e.count), 0) + 1;
  const entry: OutboxEntry = { id, hand: opts.hand, requestId: opts.requestId ?? freshRequestId(), count, ...(base !== undefined ? { base } : {}), why: opts.why, intent, ...(opts.flight ? { flight: opts.flight } : {}) };
  writeEntry(dir, entry);
  return { entry, path, fresh: true };
}

/** A process's start time off /proc, so a recycled pid never reads as the hand that marked an entry; "" where /proc answers none. */
function startOf(pid: number): string {
  try { const stat = readFileSync(`/proc/${pid}/stat`, "utf8"); return stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19] ?? ""; }
  catch { return ""; }
}

/** True where the hand that marked the entry in flight still lives. */
export function inFlight(entry: OutboxEntry): boolean {
  const flight = entry.flight;
  if (flight === undefined) return false;
  try { process.kill(flight.pid, 0); } catch (err) { if ((err as { code?: unknown }).code === "ESRCH") return false; }
  return startOf(flight.pid) === flight.start;
}

/** True where a pour sends this entry: not held, and no live hand is sending it. */
const pourable = (entry: OutboxEntry): boolean => entry.held === undefined && !inFlight(entry);

/** The why an entry reads while its own call still sends it. */
export const RESTING = "resting before it is sent";

/**
 * REST ONE WRITE BEFORE IT GETS SENT. By default its hand marks it in flight; a hand using the wiki lock leaves it pourable,
 * so a preceding lock holder can send it under the same request id. A HELD entry takes a fresh id on an explicit retry.
 */
export function rest(intent: OutboxIntent, opts: { readonly hand: string; readonly dir?: string | null; readonly flight?: boolean }): { entry: OutboxEntry; path: string; fresh: boolean } | null {
  const dir = opts.dir === undefined ? outboxDir() : opts.dir;
  if (dir === null) return null;
  const flight = opts.flight === false ? undefined : { pid: process.pid, start: startOf(process.pid) };
  const rested = enqueue(intent, { hand: opts.hand, why: RESTING, dir, ...(flight ? { flight } : {}) });
  // One atomic write over the held entry: the words never leave the disk between the two.
  const { held, flight: _flight, ...standingEntry } = rested.entry;
  const entry: OutboxEntry = { ...standingEntry, ...(held !== undefined ? { requestId: freshRequestId(), why: RESTING } : {}), ...(flight ? { flight } : {}) };
  writeEntry(dir, entry);
  return { entry, path: rested.path, fresh: rested.fresh || held !== undefined };
}

const freshRequestId = (): string => `outbox-${randomUUID()}`;

/** The refusals that read "not yet": the house seats its wikis or its composition still, a pour borrows the mount, this vessel lets go of the store before the act ran,
 *  the caller hung up before it ran, or its face was closing. */
export const notYet = (message: string): boolean => /(^|\W)(wiki-unreached|vessel-composing|mount-pours|vessel-stops|request-abandoned|face-closing):/.test(message);

/** The page a whole-page put replaces, under its writer's face, or null where the intent is no such write (an append, a create, another verb, a line). */
function wholePutTitle(intent: OutboxIntent): string | null {
  if (intent.kind !== "call") return null;
  if (intent.args["verb"] !== "put" && intent.args["verb"] !== "lar:///engine.record.puts") return null;
  const params = (intent.args["params"] ?? {}) as Record<string, unknown>;
  if (typeof params["title"] !== "string" || typeof params["text"] !== "string" || params["append"] !== undefined || params["create"] !== undefined) return null;
  return JSON.stringify([params["title"], params["recipe"] ?? null, params["bag"] ?? null, params["target"] ?? null, intent.face ?? intent.worn ?? null]);
}

/** A newer whole-page put landed: HOLD each older one of the same page still resting, so no pour writes old words over it. */
function holdSuperseded(landed: OutboxEntry, dir: string): void {
  const title = wholePutTitle(landed.intent);
  if (title === null) return;
  for (const older of listOutbox(dir)) {
    if (older.count >= landed.count || older.held !== undefined || inFlight(older) || wholePutTitle(older.intent) !== title) continue;
    writeEntry(dir, { ...older, held: "superseded: a newer write of this page landed, so pouring this one would write old words over it" });
  }
}

/** END A HAND'S FLIGHT: the house said it landed (`landed`), the caller heard a refusal (`burn`), or the entry keeps with its
 *  why, under a fresh request id where the house answered not-yet. */
export function settle(id: string, outcome: "landed" | "burn" | { readonly keep: string }, dir: string | null = outboxDir(), requestId?: string): void {
  if (dir === null) return;
  const entry = readEntry(dir, id);
  if (entry === null || (requestId !== undefined && entry.requestId !== requestId)) return;
  if (typeof outcome === "string") {
    burn(id, dir);
    if (outcome === "landed") holdSuperseded(entry, dir);
    return;
  }
  const { flight: _flight, ...left } = entry;
  writeEntry(dir, { ...left, why: outcome.keep, ...(notYet(outcome.keep) ? { requestId: freshRequestId() } : {}) });
}

function readEntry(dir: string, id: string): OutboxEntry | null {
  try { return JSON.parse(readFileSync(fileOf(dir, id), "utf8")) as OutboxEntry; } catch { return null; }
}

/** Every entry resting, in the order the seat counted them; a file that reads as no entry is skipped (a hand reads it by path). */
export function listOutbox(dir: string | null = outboxDir()): OutboxEntry[] {
  if (dir === null) return [];
  let names: string[];
  try { names = readdirSync(dir); } catch { return []; }
  return names.filter((n) => n.endsWith(".json") && !n.startsWith(".")).sort()
    .map((n) => readEntry(dir, n.slice(0, -".json".length))).filter((e): e is OutboxEntry => e !== null)
    .sort((a, b) => a.count - b.count || a.id.localeCompare(b.id));
}

/** Burn one entry by id (a hand's act, or a pour's landing). True where it stood. */
export function burn(id: string, dir: string | null = outboxDir()): boolean {
  if (dir === null) return false;
  const path = fileOf(dir, id);
  try { readFileSync(path); } catch { return false; }
  rmSync(path, { force: true });
  return true;
}

/** A hand withdrew this request at the vessel: its resting letter burns, so no pour sends it under another id. True where one stood. */
export function burnRequest(requestId: string, dir: string | null = outboxDir()): boolean {
  const entry = listOutbox(dir).find((e) => e.requestId === requestId);
  return entry !== undefined && burn(entry.id, dir);
}

/** Lift a held entry back into the pour (a hand re-sends it after trueing what it refused on). */
export function unhold(id: string, dir: string | null = outboxDir()): boolean {
  if (dir === null) return false;
  const entry = readEntry(dir, id);
  if (entry === null) return false;
  const { held: _held, ...rest } = entry;
  writeEntry(dir, rest);
  return true;
}

/** True where entries rest waiting to pour (held ones never pour by themselves). */
export function owesPour(dir: string | null = outboxDir()): boolean {
  return listOutbox(dir).some(pourable);
}

/** A call's title or a line's title= names its wiki; an older recipe names it when the title does not. Unreadable acts take the daemon line. */
function wikiOf(entry: Pick<OutboxEntry, "intent">): string {
  const intent = entry.intent;
  const args = intent.kind === "call" ? intent.args : Object.fromEntries(intent.argv.filter((word) => /^(title|recipe)=/.test(word)).map((word) => {
    const at = word.indexOf("=");
    return [word.slice(0, at), word.slice(at + 1)];
  }));
  const params = (args["params"] ?? args) as Record<string, unknown>;
  const title = typeof params["title"] === "string" ? params["title"] : "";
  const read = readQualifiedLar(title);
  if (read.ok && read.lar.slug !== null) return read.lar.slug === "default" ? "default" : read.lar.slug;
  if (read.ok && read.lar.owner !== null) return read.lar.owner;
  const recipe = params["recipe"];
  return typeof recipe === "string" && recipe.trim() ? recipe.trim() : "default";
}

/** Each wiki pours in count order under its own kernel lock. A hand waits only for its own wiki and ends the other sends. */
export async function pour(send: (entry: OutboxEntry, signal?: AbortSignal) => Promise<PourAnswer>, opts: { readonly dir?: string | null; readonly env?: NodeJS.ProcessEnv; readonly onAnswer?: (entry: OutboxEntry, answer: PourAnswer) => void; readonly hand?: { readonly entry: Pick<OutboxEntry, "intent"> & Partial<Pick<OutboxEntry, "count">>; readonly run: () => Promise<void> } } = {}): Promise<PourReport> {
  const dir = opts.dir === undefined ? outboxDir(opts.env) : opts.dir;
  const landed: string[] = [];
  const voided: string[] = [];
  const held: { id: string; message: string }[] = [];
  const owed: { id: string; message: string }[] = [];
  let silent: string | null = null;
  const report = (): PourReport => ({ landed, voided, held, owed, silent, resting: listOutbox(dir).length });
  if ((opts.env ?? process.env)[POURING_ENV] === "1" || dir === null) { await opts.hand?.run(); return report(); }
  if (opts.hand !== undefined) mkdirSync(dir, { recursive: true });
  const pending = listOutbox(dir);
  const scheduled = new Set(pending.map((entry) => entry.id));
  const lines = new Map<string, OutboxEntry[]>();
  for (const entry of pending) {
    const wiki = wikiOf(entry);
    const line = lines.get(wiki) ?? [];
    line.push(entry);
    lines.set(wiki, line);
  }
  const ownWiki = opts.hand === undefined ? null : wikiOf(opts.hand.entry);
  if (ownWiki !== null && !lines.has(ownWiki)) lines.set(ownWiki, []);
  const stopping = new AbortController();
  const workers: Promise<void>[] = [];
  const run = async (wiki: string, line: OutboxEntry[]): Promise<void> => {
    const lock = createHash("sha256").update(wiki).digest("hex");
    const own = wiki === ownWiki;
    let release = await flockOn(join(dir, `.pour-${lock}.lock`), own, "outbox-pour", own ? undefined : stopping.signal, true);
    if (release === null) return;
    try {
    // Another hand may have completed work before this lock opened.
    line.splice(0, line.length, ...listOutbox(dir).filter((entry) => wikiOf(entry) === wiki));
    for (const listed of line) {
      if (!own && opts.hand !== undefined && stopping.signal.aborted) break;
      if (own && opts.hand?.entry.count !== undefined && listed.count >= opts.hand.entry.count) break;
      // Read again at its turn: its own caller may have settled or claimed it since the list.
      const entry = readEntry(dir, listed.id);
      if (entry === null || entry.held !== undefined) continue;
      let entryClaim: (() => Promise<void>) | null = null;
      if (entry.intent.kind === "line") {
        const claimFile = join(dir, `.claim-${entry.id}.lock`);
        entryClaim = await flockOn(claimFile, false, "outbox-line", own || opts.hand === undefined ? undefined : stopping.signal, true);
        if (entryClaim === null) {
          // The older hand holds its claim: leave the wiki free for it, then re-read after the claim opens.
          await release(); release = null;
          const claim = await flockOn(claimFile, true, "outbox-wait", own || opts.hand === undefined ? undefined : stopping.signal, true);
          if (claim === null) return;
          await claim();
          if (!own && opts.hand !== undefined && stopping.signal.aborted) return;
          return await run(wiki, line);
        }
      }
      try {
      if (!pourable(entry)) continue;
      let answer: PourAnswer;
      try {
        if (own || opts.hand === undefined) answer = await send(entry);
        else {
          let stop!: () => void;
          const stopped = new Promise<PourAnswer>((resolve) => { stop = () => resolve({ state: "silent", message: "hand ended" }); });
          stopping.signal.addEventListener("abort", stop, { once: true });
          if (stopping.signal.aborted) stop();
          try { answer = await Promise.race([send(entry, stopping.signal), stopped]); }
          finally { stopping.signal.removeEventListener("abort", stop); }
          if (stopping.signal.aborted) break;
        }
      }
      catch (err) { answer = { state: "silent", message: err instanceof Error ? err.message : String(err) }; }
      if (answer.state === "silent") { silent = answer.message; opts.onAnswer?.(entry, answer); break; }
      // A withdrawal and a fresh identical request may reuse the path while this answer travels.
      if (readEntry(dir, entry.id)?.requestId !== entry.requestId) continue;
      // Queue the receipt before disposing of the write. A crash here replays the same request and creates the same receipt.
      if (entry.intent.kind === "call" && entry.intent.notify && (answer.state === "landed" || answer.state === "void" || answer.state === "refused")) {
        const outcome = answer.state === "landed" ? "landed" : `${answer.state}: ${answer.message}`;
        const receipt = enqueue({ kind: "call", verb: "call", args: { verb: "lar:///engine.msg.lands", params: {
          // Each write holds its own receipt stream: concurrent outboxes cannot fork one shared msg log.
          stream: `outbox-${entry.id}`, from: "lar:///ha.ka.ba/shrine/sprite/iris/outbox", to: entry.intent.notify,
          note: `outbox ${entry.id}: ${outcome}`,
        }, surface: "mcp" } }, { hand: "outbox", why: "outcome-message", dir }).entry;
        if (!scheduled.has(receipt.id)) {
          scheduled.add(receipt.id);
          const receiptWiki = wikiOf(receipt);
          const target = lines.get(receiptWiki);
          if (target !== undefined) target.push(receipt);
          else {
            const next = [receipt]; lines.set(receiptWiki, next);
            const worker = run(receiptWiki, next);
            workers.push(opts.hand === undefined ? worker : worker.catch((error: unknown) => { console.error(`outbox: ${receiptWiki}: ${error instanceof Error ? error.message : String(error)}`); }));
          }
        }
      }
      if (answer.state === "landed") { burn(entry.id, dir); holdSuperseded(entry, dir); landed.push(entry.id); opts.onAnswer?.(entry, answer); continue; }
      if (answer.state === "void") { burn(entry.id, dir); voided.push(entry.id); opts.onAnswer?.(entry, answer); continue; }
      if (answer.state === "owed" || answer.state === "waiting") {
        writeEntry(dir, { ...entry, why: answer.message, ...(answer.state === "waiting" ? { requestId: freshRequestId() } : {}) });
        owed.push({ id: entry.id, message: answer.message });
        opts.onAnswer?.(entry, answer);
        continue;
      }
      writeEntry(dir, { ...entry, held: answer.message });
      held.push({ id: entry.id, message: answer.message });
      opts.onAnswer?.(entry, answer);
      } finally { if (entryClaim !== null) await entryClaim(); }
    }
    if (own) await opts.hand!.run();
    } finally {
      if (lines.get(wiki) === line) lines.delete(wiki);
      if (release !== null) await release();
    }
  };
  let ownWorker: Promise<void> | undefined;
  for (const [wiki, line] of lines) {
    const worker = wiki === ownWiki || opts.hand === undefined ? run(wiki, line) : run(wiki, line).catch((error: unknown) => { console.error(`outbox: ${wiki}: ${error instanceof Error ? error.message : String(error)}`); });
    workers.push(worker);
    if (wiki === ownWiki) ownWorker = worker;
  }
  if (ownWorker !== undefined) {
    try { await ownWorker; } finally { stopping.abort(); }
  } else for (let i = 0; i < workers.length; i++) await workers[i];
  return report();
}

/** The decisions a write answers where nothing landed (the seat's `unlanded_refusal` reads the same three): the pour holds such an entry. */
const UNLANDED = new Set(["conflict", "exists", "refused"]);
/** The decisions that say a write landed: a put, a delete, a rename, and a msg's own acts. */
const LANDED = new Set(["put", "removed", "renamed", "retracted", "mended"]);
/** The decisions that say the act already stands, or lands nothing by design. */
const STANDS = new Set(["noop", "whole", "mend-dry"]);

/**
 * Read a call's answer for the pour and for the live hand. Unlanded holds, as a refusal does; a no-op reads void (the act
 * stands). `rested: false`, a decision that waits (`owed`, `asks`) and an answer naming no decision this reading knows are
 * OWED: nothing burns on an answer that does not say it landed.
 */
export function callPourAnswer(outcome: { ok: boolean; output?: unknown; error?: string }, verb?: string): PourAnswer {
  if (!outcome.ok) {
    const message = outcome.error ?? "the verb refused";
    return { state: notYet(message) ? "waiting" : "refused", message };
  }
  const o = (outcome.output !== null && typeof outcome.output === "object" ? outcome.output : {}) as Record<string, unknown>;
  const decision = typeof o["decision"] === "string" ? o["decision"] : null;
  if (o["dry"] !== undefined && o["dry"] !== false) return { state: "void", message: "dry: the call lands nothing by design" };
  if (o["rested"] === false) return { state: "owed", message: `not rested: ${typeof o["restWhy"] === "string" ? o["restWhy"] : "the vessel named no reason"}` };
  if (decision === "noop" || (decision !== null && STANDS.has(decision))) return { state: "void", message: `${decision}: the act already stands${typeof o["reason"] === "string" ? ` · reason ${o["reason"]}` : ""}` };
  // A msg's title keys its sender, causes, target and whole words; `exists` says this very message already stands.
  if (decision === "exists" && (verb === "msg" || verb === "lar:///engine.msg.lands")) return { state: "void", message: "exists: the message already stands" };
  // A delete that finds nothing stands done; a rename that finds no source holds for a hand.
  const removes = verb === "delete" || verb === "lar:///engine.record.removes";
  if (decision === "absent" && removes) return { state: "void", message: "absent: nothing stands to delete" };
  if (decision !== null && (UNLANDED.has(decision) || decision === "absent")) {
    const said = [`${decision}: nothing landed`];
    for (const key of ["refusal", "consequence", "hash", "observed"]) if (o[key] !== undefined && o[key] !== null) said.push(`${key} ${typeof o[key] === "string" ? o[key] : JSON.stringify(o[key])}`);
    return { state: "refused", message: said.join(" · ") };
  }
  if (decision !== null && LANDED.has(decision)) return { state: "landed" };
  // A face door's votum answer names no decision and says `landed: true` itself.
  if (decision === null && o["landed"] === true) return { state: "landed" };
  return { state: "owed", message: `the answer names ${decision === null ? "no decision" : `the decision ${decision}`}, so nothing says it landed` };
}

/** THE OWED BAND a queued write answers on (iris#/outbox): the held call's id as its act, and the base it names. */
export function owedBand(entry: OutboxEntry): { band: "owed"; act: string; base?: string } {
  return { band: "owed", act: entry.id, ...(entry.base !== undefined ? { base: entry.base } : {}) };
}

/** The owed band as has-line params: `band/owed act/<id>`, then `base/<base>` where the call named one. */
export function owedParams(entry: OutboxEntry): string {
  return `band/owed act/${entry.id}${entry.base !== undefined ? ` base/${entry.base}` : ""}`;
}

/** The words a queued write hands back: where it rests and when it pours. */
export function queuedWords(path: string, fresh: boolean): string {
  return `${fresh ? "queued" : "already queued"} in the outbox at ${path}; it pours when a hand next reaches the door (the next lares call)`;
}

/** The pour's report in one line, or null where nothing moved. */
export function pourLine(report: PourReport): string | null {
  if (report.landed.length === 0 && report.voided.length === 0 && report.held.length === 0 && report.owed.length === 0) return null;
  const parts = [`outbox: poured ${report.landed.length}`];
  if (report.voided.length > 0) parts.push(`voided ${report.voided.length} (each already stood)`);
  if (report.held.length > 0) parts.push(`held ${report.held.length} (${report.held.map((h) => `${h.id}: ${h.message}`).join("; ")}); read them in the outbox dir`);
  if (report.owed.length > 0) parts.push(`kept ${report.owed.length} waiting (${report.owed.map((o) => `${o.id}: ${o.message}`).join("; ")}); each pours again`);
  if (report.silent !== null) parts.push(`the door went silent with ${report.resting} resting`);
  return parts.join(" · ");
}

/** The head an entry's intent names: the verb word a call carried (`put`, `msg`), or a line's first two words (`spirit hum`). */
export function entryHead(entry: OutboxEntry): string {
  const intent = entry.intent;
  if (intent.kind === "line") return intent.argv.slice(0, 2).join(" ");
  const verb = intent.args["verb"];
  return typeof verb === "string" ? verb : intent.verb;
}

/**
 * THE CALLER WITHDRAWS ITS OWN HELD CALL (iris#/outbox, `mu=arcana`: the seed's `00`, unasking the question): the entry burns
 * where its head matches the head the withdrawing call carries (`put` withdraws a put, `spirit` a spirit line), never another's.
 */
export function withdraw(id: string, head: string, dir: string | null = outboxDir()): { state: "withdrawn"; head: string } | { state: "another"; head: string } | { state: "absent" } {
  if (dir === null) return { state: "absent" };
  const entry = readEntry(dir, id);
  if (entry === null) return { state: "absent" };
  const own = entryHead(entry);
  if (own !== head && own.split(" ")[0] !== head) return { state: "another", head: own };
  burn(id, dir);
  return { state: "withdrawn", head: own };
}

/** One entry as the floor names it. */
export interface OwedLine { readonly id: string; readonly count: number; readonly head: string; readonly why: string; readonly base?: string; readonly held?: string }

/**
 * THE FLOOR READS THE OUTBOX: what rests owed (waiting to pour) and held (refused at replay, waiting on a hand), each by id, head
 * and why, in the seat's count. A raise that dies leaves its fullness visible here, standing house or dark.
 */
export function outboxOwed(dir: string | null = outboxDir()): { dir: string | null; owed: number; held: number; entries: OwedLine[] } {
  const entries = listOutbox(dir).map((e): OwedLine => ({ id: e.id, count: e.count, head: entryHead(e), why: e.why, ...(e.base !== undefined ? { base: e.base } : {}), ...(e.held !== undefined ? { held: e.held } : {}) }));
  return { dir, owed: entries.filter((e) => e.held === undefined).length, held: entries.filter((e) => e.held !== undefined).length, entries };
}

/** The floor's lines for the outbox, or none where nothing rests. */
export function owedLines(owed: ReturnType<typeof outboxOwed>): string[] {
  if (owed.entries.length === 0) return [];
  return [
    `outbox: ${owed.owed} owed, ${owed.held} held at ${owed.dir ?? "(unseated)"}`,
    ...owed.entries.map((e) => `  ${e.count}. ${e.head} act/${e.id}${e.base !== undefined ? ` base/${e.base}` : ""} · ${e.held !== undefined ? `held: ${e.held}` : `owed: ${e.why}`}`),
    "  each owed entry pours at the next lares call; withdraw one with `lares <head> act=<id> mu=arcana`",
  ];
}
