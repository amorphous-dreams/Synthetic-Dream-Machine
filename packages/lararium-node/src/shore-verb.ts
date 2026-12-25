/**
 * shore-verb — a person's answers at the disk shore, carried to the projector that holds the mirror.
 *
 * The disk projector decides every file a hand moved by itself: it hands the file to the island's capture door, whose
 * words land in the records or stand as parallel drafts ("Draft of 'X' by disk at <hearth>"), and nothing waits for a hand.
 * One state alone holds for a person: a PENDING REMOVAL, where a file vanished from the path its base names, since a
 * vanished file never tombstones its records by itself. A person reads what pends (`list`) and answers by name. The verb
 * rides `wiki:place-verb` into the island that mounts the projector (`lares shore` sends it through `wiki-act`), and each
 * island answers for the mirrors it holds.
 *
 *   list           look at the disk, then name each pending removal, a page at a time (`after` names the page behind,
 *                  `next` answers its cursor); `uris` narrows the answer to named carriers
 *   sense          look at the disk for the named carriers (the watcher sends what vanished or returned)
 *   settle         answer once the projection that landed records cause has run (`lares ingest apply=true`
 *                  names each carrier it landed, the hash its records render and the causal heads it landed;
 *                  the word ends when the wiki holds them, or by name when the far side closes first)
 *   restore        write a vanished file back from the records and pin its base
 *   remove         take the vanished carrier out of its own bag's layer: a plain retract where no layer beneath
 *                  holds the title, a kāpae (asked under `kapae: true`) where one does
 *   census         name every carrier the projector has not settled: each its queue still owes (`pending`) and
 *                  each whose latest reconcile threw (`failed`), after a bounded wait for the queue to drain
 *                  (`lares vessel census`, read before a stop: a `pending` entry rests in the store and names a write
 *                  still owed, a `failed` entry names a file the failure left); its first page also names, by path, each
 *                  file a mirror's checkout never tracked (`untracked`, an owed commit) and each checkout git could not
 *                  read (`untrackedUnread`)
 *   flush          write what this island holds in memory to its mirrors now: retry each carrier whose reconcile threw,
 *                  wait (bounded) for the queue to drain, then answer what reached disk (`written`), what did not
 *                  (`unwritten`, each with its state and why) and how many files the flush wrote (`fileWrites`). The
 *                  reconcile gate holds no window, so a flush crests no new wave: it drains what the queue owes now.
 *                  The teardown's flush phase and a fallen engine's exit ask it of every island (`flushEveryShore`);
 *                  `lares shore flush` asks it by hand, through the vessel's own whole-island flush (the custody door's
 *                  `shore-flush` frame), so a hand's flush reaches every island the teardown reaches
 *   base           pin, in the Synced tree this island's projector owns, each agreement a wave names and THIS ISLAND READS
 *                  ITSELF (`pinAgreement`, `disk-projector.ts`). The wave names the bag (`bag`) and, for each carrier it
 *                  landed, the carrier and its file (`bases`: `{ uri, file, from? }`), and nothing else: no hash, no heads and
 *                  no document a caller sends ever lands. The island hashes the file, renders its own records, and pins only
 *                  where the two agree, under its own document and heads, waiting on its seal. ONE OWNER OF PENDING STATE:
 *                  an agreement a pin already names waits with that pin. An island whose projector holds no mirror of the
 *                  bag refuses `bag-unprojected`, and the door asks the island that projects it. Answers counts
 *                  (`recorded`, `kept`, `waiting`, `unread`, `differs`) and how many pins still wait. A SEAT SETTLES ITS
 *                  OWN BASES (operator ruling 2026-12-03, seats edit canon all the way): the act stands open to a seat, and the
 *                  island still hashes and pins every agreement itself, so no caller's word lands
 *
 * A LIT SIBLING'S SHORE ANSWERS BY ITS FACE. The daemon island mounts one projector for the worn face and one for each lit
 * sibling (`mountLitFaceProjection`), each over its own root. An act that names `face` (a handle index) answers at that
 * face's projector (`answerShoreSeats`): the worn face's own, or a lit sibling's, so a sibling's pending removals read and
 * answer without wearing it. A face that stands no projection here refuses `face-unprojected` by name. A flush that names no
 * face reaches the worn projector and every lit sibling's, each unwritten entry naming its face.
 *
 * A REMOVAL'S ANSWER STAYS A HAND ACT. The socket refuses `restore`, `remove` and `settle-removal` from a seat and from an unread peer
 * (`shoreHandCode`, read per op), each refusal naming the command the operator runs at their own terminal.
 *
 * Every answer names the state the person read: for more than one pending removal, the count that stood pending. An answer
 * that names a state which moved since takes nothing and says so: no answer ever lands on a state its giver never saw.
 */

import type { ShutdownEntry } from "./composition-shutdown.js";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import type { Hand } from "@lararium/mesh/session-contract";
import { handCodesOf } from "./hand-act-gate.js";
import type { LarDiskProjector } from "./disk-projector.js";
import type { SettledMark } from "./settled-mark.js";
import { basePathsNamed } from "./ingest-scan.js";
import { PENDING_UNREAD } from "./synced-tree.js";
import { isHouseCanonBag } from "@lararium/mesh/kahu-canon-reach";
import { UNREAD_LAYER } from "./shore-remove-door.js";
import { TOMBSTONE_NEEDS_HAND, deletedOnDevelop } from "./shore-tombstone.js";

/** The verb an island answers at its disk shore. */
export const SHORE_VERB = "shore";

/** The acts the verb carries. */
export const SHORE_OPS = ["list", "sense", "settle", "settle-removal", "restore", "remove", "tombstone", "census", "flush", "base", "heads"] as const;
export type ShoreOp = (typeof SHORE_OPS)[number];

/**
 * THE PAGE A LISTING ANSWERS. A verb's outcome carries at most 32 entries of any array and turns a longer one
 * into a count and a sample (`AUDIT_ARRAY_CAP`, `@lararium/tw5` `verb-vm.ts`). A list that named every entry in
 * one answer would lose its entries past that cap, so `list` answers a page at a time: at most this many pending
 * removals, and `next`, the cursor of the page behind it.
 */
export const SHORE_LIST_PAGE = 32;

const text = (v: unknown): string | null => (typeof v === "string" && v !== "" ? v : null);

type PendingEntry = ReturnType<LarDiskProjector["pendingRemovals"]>[number];

/**
 * The cursor of one listed entry: its bag and its carrier, spelled as one JSON array, so no two entries share a cursor
 * whatever their names hold. A (bag, carrier) stands in at most one pending removal, so the cursor names one entry, and
 * the listing orders entries by it, code unit by code unit, so a caller reads a cursor that moves forward page after page.
 */
export function shoreCursorOf(entry: { readonly bagId: string; readonly uri: string }): string {
  return JSON.stringify([entry.bagId, entry.uri]);
}

const byCode = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * What pends for a hand at this island's shore, optionally within one bag and optionally for named carriers alone, one
 * page at a time. The count names every entry that pends, on every page, so a reader knows how many entries its pages owe it.
 * `mark` folds every entry's cursor, path and live agreement/observation, so evidence that moves between pages changes
 * the mark even where membership and paths hold. This mark witnesses a read, never locks a removal.
 */
export function shoreList(
  projector: LarDiskProjector, bag: string | null = null, uris: readonly string[] | null = null,
  page: { readonly after?: string | null; readonly limit?: number } = {},
): { pending: PendingEntry[]; pendingCount: number; mark: string; next: string | null } {
  const named = (uri: string): boolean => uris === null || uris.includes(uri);
  const pendingAll = projector.pendingRemovals().filter((p) => (bag === null || p.bagId === bag) && named(p.uri));
  return pagePending(pendingAll, page);
}

/** Page the complete read, including lower facts when supplied. The mark grants no execution authority. */
function pagePending<Entry extends PendingEntry & { readonly beneath?: readonly string[] }>(
  pendingAll: readonly Entry[], page: { readonly after?: string | null; readonly limit?: number },
): { pending: Entry[]; pendingCount: number; mark: string; next: string | null } {
  const entries = pendingAll.map((entry) => ({ cursor: shoreCursorOf(entry), pending: entry })).sort((a, b) => byCode(a.cursor, b.cursor));
  const mark = sha256HexBytesSync(new TextEncoder().encode(JSON.stringify(entries.map(({ cursor, pending }) => {
    const base = pending.base;
    return [cursor, pending.path, base === null || base === undefined ? null
      : [base.path, base.disk, base.records, base.observed ?? null, base.doc ?? null, [...(base.heads ?? [])].sort()],
      [...(pending.beneath ?? [])].sort(), (pending as Entry & { settlement?: unknown }).settlement ?? null];
  })))).slice(0, 24);
  const after = page.after ?? null;
  const limit = Math.max(1, Math.min(page.limit ?? SHORE_LIST_PAGE, SHORE_LIST_PAGE));
  const behind = after === null ? entries : entries.filter((r) => r.cursor > after);
  const taken = behind.slice(0, limit);
  const next = behind.length > taken.length ? taken[taken.length - 1]!.cursor : null;
  return { pending: taken.map((r) => r.pending), pendingCount: pendingAll.length, mark, next };
}

/**
 * NO BASE WAITS SILENT. What this island's Synced tree holds back from its directory, by count: each pin waiting on its seal
 * (`pendingPinCount`), how many of those wait on a rest that answered nothing readable (`pendingPinUnreadCount`), and how many
 * of the waves' bases met a waiting pin and wait with it (`waitingBaseCount`). Every flush and every `base` act answers them,
 * and a flush's line names them (`shoreFlushLines`).
 */
export interface PinsWaiting { readonly pendingPinCount: number; readonly pendingPinUnreadCount: number; readonly waitingBaseCount: number }

export function pinsWaiting(projector: LarDiskProjector): PinsWaiting {
  const pins = projector.pendingPins();
  return { pendingPinCount: pins.length, pendingPinUnreadCount: pins.filter((p) => p.why === PENDING_UNREAD).length, waitingBaseCount: projector.waitingBases() };
}

/** The count alone: what an act that names no entries answers, whatever the shore holds. */
function shoreCounts(projector: LarDiskProjector, bag: string | null): { pendingCount: number } {
  return { pendingCount: shoreList(projector, bag, null, { limit: 1 }).pendingCount };
}

const uriList = (v: unknown): string[] | null =>
  Array.isArray(v) && v.every((u) => typeof u === "string" && u !== "") ? (v as string[]) : null;

/** One carrier the projector has not settled, as the census names it: its state, its title and its bag. */
export interface CensusCarrier { readonly state: "pending" | "failed"; readonly uri: string; readonly bagId: string | null }

/** One file a mirror's checkout never tracked, as the census names it: its path and the mirror's bag. */
export interface CensusUntracked { readonly path: string; readonly bagId: string }

/**
 * THE CENSUS: what this island's projector has not settled, a page at a time. The first page (no `after`) waits up
 * for the queue to drain, or until the caller cancels; a page past it reads the state that stands.
 * `drained` says whether the wait saw the queue drain. Entries order by state, then title, code unit by code unit.
 */
export async function shoreCensus(
  projector: LarDiskProjector, after: string | null = null, signal?: AbortSignal,
): Promise<{
  carriers: CensusCarrier[]; carrierCount: number; drained: boolean; next: string | null;
  untracked?: readonly CensusUntracked[]; untrackedUnread?: ReadonlyArray<{ readonly root: string; readonly why: string }>;
}> {
  let drained = true;
  if (after === null) {
    if (signal?.aborted) drained = false;
    else if (!signal) await projector.idle();
    else {
      let cancel!: () => void;
      const aborted = new Promise<false>((resolve) => { cancel = () => resolve(false); signal.addEventListener("abort", cancel, { once: true }); });
      drained = await Promise.race([projector.idle().then(() => true as const), aborted]).finally(() => signal.removeEventListener("abort", cancel));
    }
  }
  const { pending, failed } = projector.unsettled();
  const failedUris = new Set(failed.map((f) => f.uri));
  const entries = [
    ...failed.map((f) => ({ state: "failed" as const, ...f })),
    // A carrier whose reconcile threw and waits again reads once, as failed.
    ...pending.filter((p) => !failedUris.has(p.uri)).map((p) => ({ state: "pending" as const, ...p })),
  ].map((entry) => ({ cursor: JSON.stringify([entry.state, entry.uri]), entry })).sort((a, b) => byCode(a.cursor, b.cursor));
  const behind = after === null ? entries : entries.filter((r) => r.cursor > after);
  const taken = behind.slice(0, SHORE_LIST_PAGE);
  const next = behind.length > taken.length ? taken[taken.length - 1]!.cursor : null;
  // THE OWED COMMITS ride the first page alone, whole: a file the checkout never tracked, by path.
  const owed = after === null ? projector.untrackedCarriers() : { files: [], unread: [] };
  return {
    carriers: taken.map((r) => r.entry), carrierCount: entries.length, drained, next,
    ...(owed.files.length > 0 ? { untracked: owed.files } : {}),
    ...(owed.unread.length > 0 ? { untrackedUnread: owed.unread } : {}),
  };
}

/** One carrier a flush could not write, with its state and why. */
export interface FlushUnwritten { readonly state: "pending" | "failed"; readonly uri: string; readonly bagId: string | null; readonly why: string }

/** What one island's flush answers: what reached disk, what did not and why, and how many files it wrote. */
export interface ShoreFlush {
  readonly written: ReadonlyArray<{ readonly uri: string; readonly bagId: string | null }>;
  readonly writtenCount: number;
  readonly unwritten: readonly FlushUnwritten[];
  readonly unwrittenCount: number;
  readonly fileWrites: number;
  readonly drained: boolean;
  /** Each Synced base pin still pending in memory after the flush, waiting on its seal, with why (`pending: rest unread`, ...).
   *  A pending pin costs nothing at a crash: the next boot reads disk == records and pins again. */
  readonly pendingPins?: ReadonlyArray<{ readonly uri: string; readonly bagId: string; readonly path: string; readonly why: string }>;
  /** A stop's flush alone: the bags whose files say their document now, for the closing commit to name (`settled-mark.ts`). */
  readonly settled?: readonly SettledMark[];
  readonly pendingPinCount?: number;
  /** How many of those pins wait on a rest that answered nothing readable, and how many of the waves' bases wait with a pin. */
  readonly pendingPinUnreadCount?: number;
  readonly waitingBaseCount?: number;
}

/**
 * THE FLUSH: write what this island's projector owes its mirrors, now. Each carrier whose reconcile threw marks again (one
 * retry); the wait rests on the drain's BREATH: each reconcile that ends wakes it (no timer). It ends when the queue
 * drains or when the caller's `signal` tells it to end; then the
 * answer reads the projector as it stands. A carrier owed before the flush that now neither waits nor fails reads `written`;
 * each still owed reads `unwritten`, with why. Entries ride at most a page each (the outcome's entry cap), and the counts name
 * every entry.
 */
export async function shoreFlush(projector: LarDiskProjector, opts: { readonly signal?: AbortSignal; readonly holds?: ShoreHolds; readonly leaving?: boolean } = {}): Promise<ShoreFlush> {
  const { signal } = opts;
  let told = signal?.aborted === true;
  let cancel: (() => void) | undefined;
  const aborted = new Promise<"told">((resolve) => {
    if (!signal) return;
    cancel = () => { told = true; resolve("told"); };
    signal.addEventListener("abort", cancel, { once: true });
  });
  // THE HEADS COME FIRST: what a writing island held when the flush began reaches this island by sync, so the drain waits
  // until the view landed it (`headsArrived`); a drain that ran at once read an empty queue while those records still
  // crossed. The caller's abort ends this wait too.
  if (opts.holds !== undefined && opts.holds.size > 0 && !told) await Promise.race([projector.headsArrived(opts.holds), aborted]);
  // A STOP DRAINS WHAT THIS LIFE CHANGED. Each start looks at every carrier beside its file, so the looks still waiting come again.
  const looksLeft = opts.leaving === true ? projector.shedLooks() : 0;
  if (looksLeft > 0) console.log(`[shore] flush: ${looksLeft} look(s) left for the next start`);
  const owedBefore = projector.unsettled();
  const writesBefore = projector.fileWrites();
  projector.retryFailed();
  let isIdle = false;
  const idle = projector.idle().then(() => { isIdle = true; return "idle" as const; });
  try {
    // The wait ends on the queue draining or the caller's abort; each reconcile that ends wakes the loop to look again.
    while (!isIdle && !told) {
      const ended = projector.nextReconcileEnded();
      await Promise.race([idle, aborted, ...(ended ? [ended.then(() => "breath" as const)] : [])]);
    }
  } finally {
    if (signal && cancel) signal.removeEventListener("abort", cancel);
  }
  const drained = isIdle;
  const { pending, failed } = projector.unsettled();
  const left = new Set([...pending, ...failed].map((r) => r.uri));
  const seen = new Set<string>();
  const written = [...owedBefore.failed, ...owedBefore.pending]
    .filter((r) => !left.has(r.uri) && !seen.has(r.uri) && seen.add(r.uri))
    .sort((a, b) => byCode(a.uri, b.uri));
  const failedUris = new Set(failed.map((f) => f.uri));
  const unwritten: FlushUnwritten[] = [
    ...failed.map((f) => ({ state: "failed" as const, ...f, why: "its reconcile threw again on the retry; the file stands as the failure left it" })),
    ...pending.filter((p) => !failedUris.has(p.uri)).map((p) => ({ state: "pending" as const, ...p, why: "the caller ended the wait before the queue drained; the file still stands owed" })),
  ].sort((a, b) => byCode(JSON.stringify([a.state, a.uri]), JSON.stringify([b.state, b.uri])));
  const pins = projector.pendingPins().sort((a, b) => byCode(JSON.stringify([a.bagId, a.uri, a.path]), JSON.stringify([b.bagId, b.uri, b.path])));
  return {
    written: written.slice(0, SHORE_LIST_PAGE), writtenCount: written.length,
    unwritten: unwritten.slice(0, SHORE_LIST_PAGE), unwrittenCount: unwritten.length,
    fileWrites: projector.fileWrites() - writesBefore, drained,
    pendingPins: pins.slice(0, SHORE_LIST_PAGE), ...pinsWaiting(projector),
    ...(opts.leaving === true && drained ? { settled: projector.settledMarks() } : {}),
  };
}

/** The heads a flush waits for, by document id: each head set some writing island's replica held when the flush began. */
export type ShoreHolds = ReadonlyMap<string, ReadonlyArray<readonly string[]>>;

/** Read a flush's `holds` (`{ <document id>: [[head, ...], ...] }`); null where it names another shape. */
export function shoreHoldsOf(raw: unknown): ShoreHolds | null {
  if (raw === undefined) return new Map();
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
  const holds = new Map<string, string[][]>();
  for (const [document, sets] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(sets) || !sets.every((h) => Array.isArray(h) && h.every((x) => typeof x === "string" && x !== ""))) return null;
    holds.set(document, sets as string[][]);
  }
  return holds;
}

/** Fold each island's `heads` answer (`{ documents: { <id>: [head, ...] } }`) into the holds a flush waits for. */
export function foldShoreHeads(answers: readonly unknown[]): Record<string, string[][]> {
  const holds: Record<string, string[][]> = {};
  for (const answer of answers) {
    const documents = (answer as { documents?: unknown } | null)?.documents;
    if (documents === null || typeof documents !== "object") continue;
    for (const [document, heads] of Object.entries(documents as Record<string, unknown>)) {
      if (!Array.isArray(heads) || heads.length === 0 || !heads.every((h) => typeof h === "string")) continue;
      (holds[document] ??= []).push(heads as string[]);
    }
  }
  return holds;
}

/**
 * One island a vessel asks to flush: its name, the ask that reaches its shore (carrying the heads every writing island held),
 * and, where the island writes, the ask that reads the heads its replica holds.
 */
export interface ShoreIslandAsk {
  readonly island: string;
  readonly ask: (holds: Readonly<Record<string, string[][]>>) => Promise<unknown>;
  readonly heads?: () => Promise<unknown>;
}

/** One island's part of a vessel-wide flush: its own answer, or why it gave none. */
export type ShoreFlushIsland =
  | ({ readonly island: string; readonly answered: true } & ShoreFlush)
  | { readonly island: string; readonly answered: false; readonly why: string; readonly refusal?: string };

/** What a vessel-wide flush reads: each island that mounts a disk shore, and whether every carrier reached disk. */
export interface ShoreFlushReading {
  readonly islands: readonly ShoreFlushIsland[];
  /** True where every island answered and none left a carrier unwritten. */
  readonly whole: boolean;
}

/**
 * ASK EVERY ISLAND THAT MOUNTS A DISK SHORE TO FLUSH, each on its own road, side by side. An island that mounts no projection
 * (`no-disk-shore`) drops out of the reading; one that refuses, throws or answers a shape this reader cannot read reads
 * `answered: false`, by name, and never as written. NO CLOCK DECIDES ABSENCE: each island's part ends on its own answer or on
 * the refusal its ask road names (its exit, fault, teardown or a fallen engine); an island still working keeps the flush
 * waiting. Nothing here throws.
 */
export async function flushEveryShore(asks: readonly ShoreIslandAsk[], say: (line: string) => void = console.log): Promise<ShoreFlushReading> {
  // THE SPANS ONLY WITNESS: an ask waits in its island's own line, so a flush that writes nothing still costs two waits there.
  const began = performance.now();
  const since = (): string => `${Math.round(performance.now() - began)}ms`;
  // THE HEADS EVERY WRITING ISLAND HOLDS NOW, read before any island drains: a record one island's engine landed reaches the
  // island that projects it only by sync, so each flush waits until its view landed these. An island whose read refuses or
  // throws names no heads, and its own flush part names it.
  const heads = await Promise.all(asks.map(({ heads: read }) => (read ? read().catch(() => null) : Promise.resolve(null))));
  const holds = foldShoreHeads(heads);
  say(`[shore] flush: every island named its heads by ${since()}`);
  const one = async ({ island, ask }: ShoreIslandAsk): Promise<ShoreFlushIsland | null> => {
    try {
      const answer = await ask(holds);
      const o = (answer ?? {}) as Record<string, unknown>;
      if (o["ok"] === false) {
        if (o["refusal"] === "no-disk-shore") return null;
        return { island, answered: false, why: typeof o["why"] === "string" ? o["why"] : "refused, naming no reason", ...(typeof o["refusal"] === "string" ? { refusal: o["refusal"] } : {}) };
      }
      if (!Array.isArray(o["written"]) || !Array.isArray(o["unwritten"]) || typeof o["fileWrites"] !== "number") {
        return { island, answered: false, why: "the island answered no flush (a vessel older than this op)" };
      }
      say(`[shore] flush: ${island} answered by ${since()}, ${o["fileWrites"]} file(s) written`);
      return {
        island, answered: true,
        written: o["written"] as ShoreFlush["written"], writtenCount: Number(o["writtenCount"] ?? (o["written"] as unknown[]).length),
        unwritten: o["unwritten"] as ShoreFlush["unwritten"], unwrittenCount: Number(o["unwrittenCount"] ?? (o["unwritten"] as unknown[]).length),
        fileWrites: o["fileWrites"] as number, drained: o["drained"] === true,
        ...(Array.isArray(o["pendingPins"]) ? { pendingPins: o["pendingPins"] as NonNullable<ShoreFlush["pendingPins"]>, pendingPinCount: Number(o["pendingPinCount"] ?? (o["pendingPins"] as unknown[]).length) } : {}),
        ...(typeof o["pendingPinUnreadCount"] === "number" ? { pendingPinUnreadCount: o["pendingPinUnreadCount"] as number } : {}),
        ...(typeof o["waitingBaseCount"] === "number" ? { waitingBaseCount: o["waitingBaseCount"] as number } : {}),
        ...(Array.isArray(o["settled"]) ? { settled: o["settled"] as readonly SettledMark[] } : {}),
      };
    } catch (err) {
      const reason = (err as { reason?: unknown } | null)?.reason;
      return { island, answered: false, why: err instanceof Error ? err.message : String(err), ...(typeof reason === "string" ? { refusal: reason } : {}) };
    }
  };
  const islands = (await Promise.all(asks.map(one))).filter((i): i is ShoreFlushIsland => i !== null);
  return { islands, whole: islands.every((i) => i.answered && i.unwrittenCount === 0) };
}

/**
 * THE TEARDOWN'S SHORE FLUSH, as one entry of the composition's stand-down registry (`shutdownComposition`), in its `flush`
 * phase. Pushed after the Repo's own flush entries it runs ahead of them (the registry stands down in reverse), and always before
 * the `islands` phase stands any island down: so a graceful stop (SIGTERM, a lock, a wear's recompose) writes what every island
 * holds to its mirrors while the islands still stand. Each island that gave no answer, or left carriers unwritten, warns by name.
 *
 * THE STAND-DOWN SEALS BEFORE THE SHORE'S LAST PINS LAND (`seal`): a Synced base pins only heads that rest sealed, so the sealed
 * rest's stand-down runs first and the flush after it, and every pin an island still holds pending meets heads that rest. A
 * seal that faults warns by name and the flush still runs: its pins stay pending, and the next boot reads disk == records and
 * pins again.
 */
export function shoreFlushStandDown(flush: () => Promise<ShoreFlushReading>, opts: {
  readonly seal?: () => Promise<void>;
  readonly warn?: (line: string) => void;
  /** Hears the bags the flush settled, ahead of the commit seams that name them. */
  readonly settled?: (marks: readonly SettledMark[]) => void;
} = {}): ShutdownEntry {
  const warn = opts.warn ?? console.warn;
  return { what: "the shore's flush", phase: "flush", down: async () => {
    if (opts.seal) {
      try { await opts.seal(); } catch (err) { warn(`[lararium] teardown: the shore's flush: the sealed rest's stand-down faulted ahead of it: ${err instanceof Error ? err.message : String(err)}`); }
    }
    const reading = await flush();
    opts.settled?.(reading.islands.flatMap((part) => (part.answered ? part.settled ?? [] : [])));
    for (const part of reading.islands) {
      if (!part.answered) warn(`[lararium] teardown: the shore's flush: the ${part.island} island did not answer: ${part.why}`);
      else if (part.unwrittenCount > 0) warn(`[lararium] teardown: the shore's flush: the ${part.island} island left ${part.unwrittenCount} carrier(s) unwritten`);
    }
  } };
}

/**
 * The faces whose carriers a flush left unwritten, in order: an entry that names its face (a lit sibling's) reads that face, and
 * every other unwritten entry reads the worn face (`worn`, the daemon's own projector and each resident wiki ride it).
 */
export function shoreStuckFaces(reading: ShoreFlushReading, worn: number | null): number[] {
  const faces = new Set<number>();
  for (const part of reading.islands) {
    if (!part.answered) continue;
    for (const entry of part.unwritten) {
      const face = (entry as { face?: unknown }).face;
      if (typeof face === "number") faces.add(face);
      else if (worn !== null) faces.add(worn);
    }
    if (part.unwrittenCount > part.unwritten.length && worn !== null) faces.add(worn);
  }
  return [...faces].sort((a, b) => a - b);
}

/** One line per island, for a log: what each flush wrote and what it left. */
export function shoreFlushLines(reading: ShoreFlushReading): string[] {
  if (reading.islands.length === 0) return ["shore flush: no island mounts a disk shore"];
  return reading.islands.map((i) => i.answered
    ? `shore flush: the ${i.island} island wrote ${i.writtenCount} owed carrier(s) (${i.fileWrites} file write(s))`
      + (i.unwrittenCount > 0 ? `; ${i.unwrittenCount} unwritten: ${i.unwritten.map((u) => `${u.uri}${typeof (u as { face?: unknown }).face === "number" ? ` on h${(u as { face?: number }).face}` : ""} (${u.state}: ${u.why})`).join("; ")}` : "")
      + ((i.pendingPinCount ?? 0) > 0 ? `; ${i.pendingPinCount} base pin(s) wait on their seal${(i.pendingPinUnreadCount ?? 0) > 0 ? `, ${i.pendingPinUnreadCount} on a rest that answered nothing readable` : ""}${(i.waitingBaseCount ?? 0) > 0 ? `, and ${i.waitingBaseCount} wave base(s) wait with them` : ""}` : "")
    : `shore flush: the ${i.island} island did not answer: ${i.refusal !== undefined ? `${i.refusal}: ` : ""}${i.why}`);
}

/**
 * THE SHORE'S REMOVAL ANSWERS, A PERSON'S HAND ALONE: `restore` and `remove` (the one hand table's shore entries). The socket
 * refuses each from a seat (`shoreHandCode`, read per op), on a session and on a one-shot line alike, whether it rides the
 * `shore` verb itself or `wiki-act` into the active wiki. A seat lists, senses, reads the census and flushes.
 */
export const SHORE_HAND_OPS: ReadonlySet<string> = new Set([...handCodesOf("shore").keys()].map((act) => act.slice(act.indexOf(" ") + 1)));
/**
 * THE ACTS THE SOCKET ADMITS FROM A HAND ALONE: the removal answers (`restore`, `remove`, `settle-removal`). A seat's line and an
 * unread peer's refuse at the socket by the same code and sentence. `base` stands open: the island reads every agreement itself.
 */
export const SHORE_SOCKET_HAND_OPS: ReadonlySet<string> = new Set([...SHORE_HAND_OPS, "settle-removal"]);
/** The refusal a seat's hand act at the shore reads: the siblings' code, as every hand act answers an AI seat (the one hand table's shore entries). */
export const SHORE_HAND_CODE = handCodesOf("shore").get("shore restore")!;

/** The hand code a call's shore op reads, or null where the op stands open to a seat: per op, never per verb. */
export function shoreHandCode(verb: string, args: unknown): string | null {
  const a = (args ?? {}) as Record<string, unknown>;
  // THE GATE READS THE ROUTING FIELDS AS THE HANDLER DOES (`routing-arg`): a string, or a refusal. An inner verb, an op or an
  // inner argument object of any other shape refuses here, so no wrapping (`verb: ["shore"]`) routes past the gate.
  if (verb === "wiki-act" && ((a["verb"] !== undefined && typeof a["verb"] !== "string") || (a["args"] !== undefined && (typeof a["args"] !== "object" || a["args"] === null || Array.isArray(a["args"]))))) return "routing-arg-malformed";
  // CASE FOLDS, as the routed lookups read a verb (`routedReadOnlyBags`): `SHORE` or `Remove` reach the gate as `shore`/`remove`,
  // so a later case-folding lookup never reopens the gap. A wiki-act nested in a wiki-act refuses outright.
  const inner = verb === "wiki-act" && typeof a["verb"] === "string" ? a["verb"].toLowerCase() : null;
  if (inner === "wiki-act") return "routing-arg-malformed";
  const shore = verb.toLowerCase() === SHORE_VERB ? a : inner === SHORE_VERB ? (a["args"] ?? {}) as Record<string, unknown> : null;
  if (shore === null) return null;
  if (shore["op"] !== undefined && typeof shore["op"] !== "string") return "routing-arg-malformed";
  return typeof shore["op"] === "string" && SHORE_SOCKET_HAND_OPS.has(shore["op"].toLowerCase()) ? SHORE_HAND_CODE : null;
}

/**
 * AN INGEST NO PERSON ASKED RIDES UNATTENDED: a wave a seat or an unread peer sends (`INGEST`, or `wiki-act` carrying one) takes
 * `unattended: true` before it places, whatever it claims, so where a file holds no base over records that say something else
 * the gate answers `conflict` (`no-base`) and never adopts the file over them: only a person's own gesture (`lares ingest`, a
 * put, a save) names that adoption. Answers the args to place.
 */
export function stampUnattendedIngest(verb: string, args: unknown): unknown {
  const a = (args ?? {}) as Record<string, unknown>;
  if (verb === "INGEST") return { ...a, unattended: true };
  if (verb === "wiki-act" && a["verb"] === "INGEST" && typeof a["args"] === "object" && a["args"] !== null && !Array.isArray(a["args"])) {
    return { ...a, args: { ...(a["args"] as Record<string, unknown>), unattended: true } };
  }
  return args;
}

/** The projectors one daemon island holds: the worn face's own, and each lit sibling's by its handle index. */
export interface ShoreSeats {
  /** The worn face's projector, or null where the island mounts none. */
  readonly own: LarDiskProjector | null;
  /** The worn face's handle index, or null where the island names none. */
  readonly worn: number | null;
  /** A lit sibling's projector, or null where that face stands no projection here. */
  readonly lit: (face: number) => LarDiskProjector | null;
  /** The handle index of each lit sibling whose projector stands now. */
  readonly litFaces: () => readonly number[];
}

/**
 * THE DAEMON ISLAND'S SHORE, FACE BY FACE. An act naming `face` answers at that face's projector, the worn one's or a lit
 * sibling's, and its answer names the face; one naming no face answers at the worn projector, except a flush, which reaches
 * the worn projector and every lit sibling's alike and answers as one, each unwritten entry naming its face.
 */
export async function answerShoreSeats(seats: ShoreSeats, args: Readonly<Record<string, unknown>>, asker?: Hand): Promise<Record<string, unknown>> {
  const op = text(args["op"]) ?? "list";
  const noShore = { ok: false, refusal: "no-disk-shore", why: "the daemon island mounts no disk projection" };
  if (args["face"] !== undefined) {
    const face = args["face"];
    if (typeof face !== "number" || !Number.isSafeInteger(face) || face < 0) return { ok: false, op, refusal: "face-malformed", why: "`face` names a handle index (a whole number from 0): `lares shore list target=2`" };
    const { face: _face, ...rest } = args;
    const projector = face === seats.worn ? seats.own : seats.lit(face);
    if (projector === null) {
      return { ok: false, op, face, refusal: "face-unprojected", why: `face h${face} stands no projection on this vessel: it stands shut or unlit, or carries no folder (a lit face projects under its own root once it lights with one). \`lares vessel census\` names the faces lit and shut; \`lares pulama light ${face}\` lights a shut one` };
    }
    return { ...(await answerShore(projector, rest, asker)), face };
  }
  if (op === "base") {
    // A BASE REACHES THE PROJECTOR THAT PROJECTS ITS BAG: the worn face's own, else the lit sibling's whose mirrors hold it.
    const named = text(args["bag"]);
    const holds = (p: LarDiskProjector | null): p is LarDiskProjector => p !== null && named !== null && p.projects(named);
    const projector = holds(seats.own) ? seats.own : seats.litFaces().map((face) => (face === seats.worn ? null : seats.lit(face))).find(holds) ?? seats.own;
    return projector === null ? noShore : answerShore(projector, args, asker);
  }
  if (op !== "flush") return seats.own === null ? noShore : answerShore(seats.own, args, asker);
  // Each projector drains side by side, so the island's answer waits one bounded drain, never one per face.
  const asked: Array<{ readonly face: number | null; readonly projector: LarDiskProjector }> = [];
  if (seats.own !== null) asked.push({ face: seats.worn, projector: seats.own });
  for (const face of seats.litFaces()) {
    const projector = face === seats.worn ? null : seats.lit(face);
    if (projector !== null) asked.push({ face, projector });
  }
  const holds = shoreHoldsOf(args["holds"]);
  if (holds === null) return { ok: false, op, refusal: "shore-answer-incomplete", why: "flush names the heads it waits for by document (`holds`: `{ <document id>: [[head, ...], ...] }`), or none" };
  const parts = await Promise.all(asked.map(async ({ face, projector }) => ({ face, flushed: await shoreFlush(projector, { holds, leaving: args["leaving"] === true }) })));
  if (parts.length === 0) return noShore;
  const tagged = <T extends object>(face: number | null, entries: readonly T[]): T[] => face === null || face === seats.worn ? [...entries] : entries.map((r) => ({ ...r, face }));
  const written = parts.flatMap((p) => tagged(p.face, p.flushed.written));
  const unwritten = parts.flatMap((p) => tagged(p.face, p.flushed.unwritten));
  return {
    ok: true, op,
    written: written.slice(0, SHORE_LIST_PAGE), writtenCount: parts.reduce((n, p) => n + p.flushed.writtenCount, 0),
    unwritten: unwritten.slice(0, SHORE_LIST_PAGE), unwrittenCount: parts.reduce((n, p) => n + p.flushed.unwrittenCount, 0),
    fileWrites: parts.reduce((n, p) => n + p.flushed.fileWrites, 0), drained: parts.every((p) => p.flushed.drained),
    // NO BASE WAITS SILENT: each face's pins that still wait ride the one answer, each sibling's entry naming its face.
    pendingPins: parts.flatMap((p) => tagged(p.face, p.flushed.pendingPins ?? [])).slice(0, SHORE_LIST_PAGE),
    pendingPinCount: parts.reduce((n, p) => n + (p.flushed.pendingPinCount ?? 0), 0),
    pendingPinUnreadCount: parts.reduce((n, p) => n + (p.flushed.pendingPinUnreadCount ?? 0), 0),
    waitingBaseCount: parts.reduce((n, p) => n + (p.flushed.waitingBaseCount ?? 0), 0),
    ...(args["leaving"] === true ? { settled: parts.flatMap((p) => p.flushed.settled ?? []) } : {}),
    ...(parts.some((p) => p.face !== seats.worn) ? { faces: parts.map((p) => p.face).filter((f): f is number => f !== null) } : {}),
  };
}

/**
 * Answer one shore act against one projector. A refusal comes back as `{ ok: false, refusal, why }` under
 * a stable name; an act that ran comes back `{ ok: true, ... }`.
 */
export async function answerShore(projector: LarDiskProjector, args: Readonly<Record<string, unknown>>, asker?: Hand, signal?: AbortSignal, ports: {
  readonly deleted?: (entries: ReadonlyArray<{ readonly uri: string; readonly path: string }>) => ReadonlyMap<string, string>;
} = {}): Promise<Record<string, unknown>> {
  const op = text(args["op"]) ?? "list";
  const bag = text(args["bag"]);
  if (op === "list") {
    // WHAT A PERSON READS STANDS TRUE TO THE DISK: the first page looks first, at every carrier that stands
    // in a pending removal, so a file a hand put back since reads as it stands, and at every carrier whose
    // file left where its base stands, so a file a hand removed with no watcher running pends by the time
    // the list answers. A later page (`after`, the cursor the page before named)
    // reads the shore that look left; its counts let a reader see a shore that moved between two pages.
    // `uris` narrows the answer to the carriers a door names; the look at the disk stays whole.
    const only = args["uris"] === undefined ? null : uriList(args["uris"]);
    if (args["uris"] !== undefined && only === null) return { ok: false, op, refusal: "shore-answer-incomplete", why: "list names carriers as a list of addresses (`uris`), or none for every carrier" };
    const after = args["after"] === undefined ? null : text(args["after"]);
    if (args["after"] !== undefined && after === null) return { ok: false, op, refusal: "shore-answer-incomplete", why: "list names the page behind by the cursor the page before answered (`after`), or none for the first page" };
    if (after === null) {
      await projector.sense([...new Set([...projector.pendingRemovals().map((p) => p.uri), ...projector.vanished(), ...(only ?? [])])]);
    }
    // Read lower facts for the entire selection on every page: a changed first-page entry must move the last
    // page's mark too. Unknown lower reads remain named. Evidence moving during these awaits refuses the read.
    const selected = () => projector.pendingRemovals().filter((entry) => (bag === null || entry.bagId === bag) && (only === null || only.includes(entry.uri)));
    const before = selected();
    const mark = pagePending(before, {}).mark;
    const pending = await Promise.all(before.map(async (entry) => {
      let beneath: readonly string[];
      try { beneath = await projector.beneathOf(entry.bagId, entry.uri); }
      catch { beneath = [UNREAD_LAYER]; }
      return { ...entry, ...(beneath.length > 0 ? { beneath } : {}), settlement: { action: "pending", reason: await projector.settlementReason(entry, beneath) } };
    }));
    if (pagePending(selected(), {}).mark !== mark) return { ok: false, op, refusal: "shore-list-moved", why: "pending membership or evidence moved while reading lower layers; read the shore again" };
    return { ok: true, op, ...pagePending(pending, { after }) };
  }
  if (op === "settle-removal") {
    if (asker === "seat") return { ok: false, op, refusal: "hand-act-only", why: "settlement waits on the keeper's own hand" };
    const entry = args["entry"] as PendingEntry | undefined;
    if (!bag || !entry || entry.bagId !== bag || typeof entry.uri !== "string" || typeof entry.path !== "string" || !entry.base) {
      return { ok: false, op, refusal: "shore-answer-incomplete", why: "settlement names its bag and the whole approved entry" };
    }
    return { op, bag, ...(await projector.settleRemoval(entry, args["unobserved"] === true)) };
  }
  if (op === "sense") {
    // No carrier named = every carrier this island mirrors. The answer counts what stands; the entries ride
    // `list`, a page at a time.
    const uris = args["uris"] === undefined ? undefined : uriList(args["uris"]);
    if (uris === null) return { ok: false, op, refusal: "shore-answer-incomplete", why: "sense names carriers as a list of addresses (`uris`), or none for every mirrored carrier" };
    await projector.sense(uris);
    return { ok: true, op, ...shoreCounts(projector, bag) };
  }
  if (op === "settle") {
    // THE SETTLE WORD: answer once the projection the named records cause has run (`settled`). A bag that no
    // mirror of this island holds answers at once (`mirrored: false`): this island projects nothing of it.
    // A carrier may name the causal heads its gesture landed (`heads`: a list of head hashes). The word follows
    // them through the view, and it ends by name when the far side closes before they arrive.
    const headsOf = (c: Record<string, unknown>): readonly string[] | null | undefined =>
      c["heads"] === undefined ? undefined : Array.isArray(c["heads"]) && (c["heads"] as unknown[]).every((h) => typeof h === "string" && h !== "") ? (c["heads"] as string[]) : null;
    const carriers = Array.isArray(args["carriers"])
      && (args["carriers"] as unknown[]).every((c) => c !== null && typeof c === "object" && text((c as Record<string, unknown>)["uri"]) !== null && text((c as Record<string, unknown>)["records"]) !== null && headsOf(c as Record<string, unknown>) !== null)
      ? (args["carriers"] as Array<Record<string, unknown>>).map((c) => { const heads = headsOf(c); return { uri: c["uri"] as string, records: c["records"] as string, ...(heads ? { heads } : {}) }; })
      : null;
    if (bag === null || carriers === null) return { ok: false, op, refusal: "shore-answer-incomplete", why: "settle names the bag the records landed in (`bag`) and each carrier with the hash its records render (`carriers`: `{ uri, records, heads? }`, `heads` a list of head hashes)" };
    const answer = await projector.settled(bag, carriers);
    if (!answer.mirrored) return { ok: true, op, bag, mirrored: false, settledCount: 0, elsewhereCount: 0, supersededCount: 0 };
    // Counts ride every answer; the entries of what never settled ride too (the outcome caps them past 32). A
    // carrier a later word took answers too: this word ends, naming it, and claims no projection for it.
    // The entries ride every answer too: the CLI asks in pages under the outcome's entry cap and reads each carrier
    // once across islands (`askShore`, lares-cli shore-core.ts).
    const counts = { settledCount: answer.settled.length, elsewhereCount: answer.elsewhere.length, supersededCount: answer.superseded.length, settled: answer.settled, elsewhere: answer.elsewhere, superseded: answer.superseded };
    if (answer.failed.length > 0) {
      return { ok: false, op, bag, refusal: "projection-failed", why: `the reconcile threw for ${answer.failed.length} carrier(s); their files stand as the failure left them`, failed: answer.failed, failedCount: answer.failed.length, ...(answer.stopped.length > 0 ? { stopped: answer.stopped, stoppedCount: answer.stopped.length } : {}), ...counts };
    }
    // A BAG THIS ISLAND'S COMPOSITION MOUNTS NO LAYER FOR: the records landed in its document and no look of this view can read
    // them, so the word ends naming each carrier (house canon read through the floor until its live document mounts).
    if (answer.unmounted.length > 0) {
      return { ok: false, op, bag, refusal: "bag-unmounted", why: `this island's composition mounts no layer for ${bag} (house canon reads through the floor until its live document mounts), so the records ${answer.unmounted.length} carrier(s) landed can never reach its view`, unmounted: answer.unmounted, unmountedCount: answer.unmounted.length, ...counts };
    }
    if (answer.closed.length > 0) {
      return { ok: false, op, bag, refusal: "far-side-closed", why: `the far side closed before the heads of ${answer.closed.length} carrier(s) arrived; their records can no longer come through that link`, closed: answer.closed, closedCount: answer.closed.length, ...(answer.stopped.length > 0 ? { stopped: answer.stopped, stoppedCount: answer.stopped.length } : {}), ...counts };
    }
    return answer.stopped.length > 0
      ? { ok: false, op, bag, refusal: "projector-stopped", why: `the projection stopped before ${answer.stopped.length} carrier(s) settled`, stopped: answer.stopped, stoppedCount: answer.stopped.length, ...counts }
      : { ok: true, op, bag, mirrored: true, ...counts };
  }
  if (op === "restore" || op === "remove") {
    const uris = args["uris"] === undefined ? [] : uriList(args["uris"]);
    const all = args["all"] === true;
    if (uris === null || (all && uris.length > 0)) return { ok: false, op, refusal: "shore-answer-incomplete", why: `${op} names carriers (\`uris\`) or \`all\`, never both` };
    const count = typeof args["count"] === "number" && Number.isInteger(args["count"]) ? args["count"] : undefined;
    // The bag a person named, else the one bag that holds what they named; two bags never fold into one answer.
    const pending = projector.pendingRemovals();
    const bags = [...new Set((all ? pending : pending.filter((p) => uris.includes(p.uri))).map((p) => p.bagId))];
    const target = bag ?? (bags.length === 1 ? bags[0]! : null);
    if (target === null) {
      return bags.length === 0
        ? { ok: false, op, refusal: "not-pending", why: all ? "no carrier stands pending at this island's shore" : `${uris.join(", ")} stand(s) in no pending removal at this island's shore`, count: 0 }
        : { ok: false, op, refusal: "shore-answer-incomplete", why: `pending removals stand in ${bags.length} bags (${bags.join(", ")}); name one with \`bag\`` };
    }
    // A REMOVE INTO HOUSE CANON NAMES ITS BAG: the record leaves that bag's own layer, and the routed gate reads the Kahu
    // hand only for a bag the envelope names (`gateRoutedVerb`). The CLI names it from the entries it read.
    if (op === "remove" && bag === null && isHouseCanonBag(target)) {
      return { ok: false, op, refusal: "remove-names-its-bag", why: `${target} holds house canon, and a removal from it names that bag so the Kahu gate reads it: \`lares shore remove ${all ? "all=true count=<n>" : uris.join(" ")} bag=${target}\`` };
    }
    const answer = await projector.answerRemovals(op, target, { ...(all ? { all: true } : { uris }), ...(count !== undefined ? { count } : {}), ...(args["kapae"] === true ? { kapae: true } : {}) });
    // The counts ride beside the entries: past the outcome's entry cap the entries stay behind, and the counts still
    // say how many carriers the answer reached and how many it left pending.
    // A carrier another bag answers now left this bag's pending set, and the meme still stands: it rides apart.
    return answer.ok
      ? { ok: true, op, bag: target, done: answer.done, doneCount: answer.done.length, left: answer.left, leftCount: answer.left.length, ...(answer.unshadowed.length > 0 ? { unshadowed: answer.unshadowed, unshadowedCount: answer.unshadowed.length } : {}), ...(answer.raised.length > 0 ? { raised: answer.raised, raisedCount: answer.raised.length } : {}) }
      : { ok: false, op, bag: target, refusal: answer.refusal, why: answer.why, ...(answer.count !== undefined ? { count: answer.count } : {}), ...(answer.raising !== undefined ? { raising: answer.raising } : {}) };
  }
  if (op === "tombstone") {
    // A SEAT'S TOMBSTONE FOLLOWS CANON'S OWN HISTORY: each named entry whose source file develop deleted leaves its bag through the
    // remove door; any other entry stays pending and names the hand's line. The caller names the lei that licensed the act (`lei`).
    const lei = text(args["lei"]);
    if (bag === null || lei === null) return { ok: false, op, refusal: "shore-answer-incomplete", why: "tombstone names its bag (`bag`) and the branch whose standing kukulu lei licenses it (`lei`)" };
    const uris = args["uris"] === undefined ? [] : uriList(args["uris"]);
    const all = args["all"] === true;
    if (uris === null || (all && uris.length > 0) || (!all && uris.length === 0)) return { ok: false, op, refusal: "shore-answer-incomplete", why: "tombstone names carriers (`uris`) or `all`, never both and never neither" };
    const entries = projector.pendingRemovals().filter((p) => p.bagId === bag && (all || uris.includes(p.uri)));
    if (entries.length === 0) return { ok: false, op, refusal: "not-pending", why: "no named carrier stands pending in this bag at this island's shore", count: 0 };
    const count = typeof args["count"] === "number" && Number.isInteger(args["count"]) ? args["count"] : undefined;
    if (all && count !== undefined && count !== entries.length) return { ok: false, op, refusal: "count-mismatch", why: `${entries.length} stand pending in ${bag}, and the act named ${count}; read \`lares shore\` again`, count: entries.length };
    const deleted = (ports.deleted ?? deletedOnDevelop)(entries.map((r) => ({ uri: r.uri, path: r.path })));
    const licensed = entries.filter((r) => deleted.has(r.path)).map((r) => r.uri);
    const needHand = entries.filter((r) => !deleted.has(r.path)).map((r) => r.uri);
    const line = `lares shore remove ${needHand.join(" ")} bag=${bag}`;
    if (licensed.length === 0) return { ok: false, op, bag, refusal: TOMBSTONE_NEEDS_HAND, why: `no commit on develop deleted the file of ${needHand.join(", ")}; a hand runs \`${line}\``, needHand, needHandCount: needHand.length };
    // The remove door's count reads the bag's whole pending set, so the answer names the count it stands at now.
    const removed = await answerShore(projector, { op: "remove", bag, uris: licensed, count: projector.pendingRemovals().filter((p) => p.bagId === bag).length }, undefined, signal);
    if (removed["ok"] !== true || needHand.length === 0) return { ...removed, op, tombstone: { lei, licensed, deletedBy: licensed.map((u) => deleted.get(entries.find((r) => r.uri === u)!.path)) } };
    return { ...removed, ok: false, op, refusal: TOMBSTONE_NEEDS_HAND, why: `${needHand.length} carrier(s) stay pending, since no commit on develop deleted their files; a hand runs \`${line}\``, needHand, needHandCount: needHand.length };
  }
  if (op === "census") {
    const after = args["after"] === undefined ? null : text(args["after"]);
    if (args["after"] !== undefined && after === null) return { ok: false, op, refusal: "shore-answer-incomplete", why: "census names the page behind by the cursor the page before answered (`after`), or none for the first page" };
    return { ok: true, op, ...(await shoreCensus(projector, after, signal)) };
  }
  if (op === "flush") {
    const holds = shoreHoldsOf(args["holds"]);
    if (holds === null) return { ok: false, op, refusal: "shore-answer-incomplete", why: "flush names the heads it waits for by document (`holds`: `{ <document id>: [[head, ...], ...] }`), or none" };
    return { ok: true, op, ...(await shoreFlush(projector, { ...(signal ? { signal } : {}), holds, leaving: args["leaving"] === true })) };
  }
  if (op === "heads") {
    // THE HEADS THIS ISLAND'S REPLICA HOLDS, by document: a vessel's flush reads them from each island before any drains.
    return { ok: true, op, documents: Object.fromEntries(projector.documentHeads()) };
  }
  if (op === "base") {
    // THE ISLAND PINS ONLY WHAT IT READS ITSELF (`pinAgreement`): the wave names carriers and files, and every hash, the
    // document and the heads come from this projector. The rest gets asked once before the answer leaves, so a pin whose
    // heads already rest stands in the directory by the time the wave reads it.
    const paths = basePathsNamed(args["bases"]);
    if (bag === null || paths === null) return { ok: false, op, refusal: "shore-answer-incomplete", why: "base names the bag the wave landed in (`bag`) and each carrier with its file (`bases`: `{ uri, file, from? }`)" };
    if (!projector.projects(bag)) return { ok: false, op, bag, refusal: "bag-unprojected", why: `this island's projector holds no mirror of ${bag}: the island that projects it pins its bases` };
    const tally = { recorded: 0, kept: 0, waiting: 0, unread: 0, differs: 0, outsideMirror: 0 };
    for (const path of paths) {
      const read = await projector.pinAgreement(bag, path.uri, path.file, path.from);
      if (read === "outside-mirror") tally.outsideMirror += 1;
      else if (read !== "unprojected") tally[read] += 1;
    }
    await projector.settlePins();
    return { ok: true, op, bag, ...tally, ...pinsWaiting(projector) };
  }
  return { ok: false, op, refusal: "shore-op-unknown", why: `the shore verb carries ${SHORE_OPS.join(", ")}; it names no "${op}"` };
}
