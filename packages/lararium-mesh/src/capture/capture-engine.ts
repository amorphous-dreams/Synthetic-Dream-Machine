/**
 * capture-engine — the ISOMORPHIC telemetry-VM worker: a self-regulating DUAL-FAMILY cell.
 * The pure capture core, composed from injected substrate shores; the SAME cell runs in every
 * vessel, only the shores differ by capability (role = capability ≠ platform).
 *
 * BOTH gate families ride this ONE substrate (the projection-nalu pattern integrity — the neuron
 * that is graded on its dendrites AND spiking on its axon):
 *   - IN = accumulate (the axon) — {@link AccumulateSeat}: every raw turn conserved, WAL-backed,
 *     drained to the SINK as it arrives (one host drain per arrival road; no tick, no clock).
 *   - OUT = coalesce (the dendrite) — a {@link CoalesceSeat} projecting live engine state: a
 *     burst of changes inside one host task collapses to ONE frame via the injected `post` shore
 *     (the twin of `flush`), newest wins, intermediates fade (a dropped intermediate is correct,
 *     not a loss).
 *   - THE GATE COUNTS — a wave takes at most the gate's depth; arrivals during a flight ride the
 *     next wave after it lands, so load batches itself and no clock tunes the threshold.
 *
 * Per-vessel shores:
 *   node daemon  : flush=spawn(mine --source ndjson) · reserve=fs-WAL  · post=parentPort
 *   browser spore: flush=idb/relay               · reserve=idb-WAL · post=main-thread
 *   cli          : flush=relay-to-daemon         · reserve=fs-WAL  · post=relay
 *
 * Add a vessel = implement the shores, never rewrite the cell. Pure: zero substrate imports (no
 * node:fs, no child_process), and it reads no clock.
 *
 * Meme: lar:///ha.ka.ba/lararium/api/capture-annotation-model#/isomorphic-telemetry-vm
 */

import { AccumulateSeat, PONO_FLUSH_GATE, type AccumulateStats, type FlushGate } from "../nalu/accumulate.js";
import type { BranchContext } from "./branch-frontier.js";
import { CoalesceSeat } from "../nalu/coalesce.js";
import { yieldToHost } from "../host-task.js";
import { defaultCryptoProvider, sha256Hex, utf8Bytes } from "../crypto.js";
import type { DigestProvider } from "../crypto.js";

/** One born-annotated record a producer enqueues (one NDJSON line at flush). */
export interface CaptureRecord {
  readonly content: string;
  readonly source_file: string;
  readonly metadata?: Record<string, string | number | boolean>;
  readonly chunk_index?: number;
}

/** Files a batch to its memory-home and answers the count filed; throws to refuse it. */
export type CaptureFlush = (batch: readonly CaptureRecord[]) => Promise<number>;

/** The forward annotate pass: a raw turn → its `lar_*` metadata. Each vessel injects its own.
 *  The optional `branch` carries the turn-DAG fork-frontier so a same-session fork derives a
 *  DISTINCT handle; absent (the common case) ⇒ the handle stays exactly `run`. */
export type CaptureAnnotate = (
  turnText: string,
  sourceFile: string,
  branch?: BranchContext,
) => Record<string, string | number | boolean>;

/** One coalesced OUT-projection frame: the live engine stats, the current gate, and
 *  a monotone revision so a SINK can drop a stale frame that overtakes a newer one. */
export interface CaptureFrame {
  readonly stats: AccumulateStats;
  readonly gate: FlushGate;
  readonly rev: number;
}

/** The OUT sink shore — the projection-nalu twin of `flush`. Deliver a coalesced stats frame to
 *  the vessel's surface (node: parentPort; browser: the main thread). role = capability ≠
 *  platform. Absent = no OUT projection (Null-Object). */
export type CapturePost = (frame: CaptureFrame) => void;

/** One LANDED turn — reported by {@link CaptureEngineShores.onLand} the instant a flush confirms it
 *  durable. `turnKey` = the producer's idempotency key (the CLI's `.capture-state.json` key); a turn
 *  captured without one lands with `turnKey` undefined. This is the land-owned watermark's raw event:
 *  the CLI (or any consumer) advances its per-key watermark on THIS, never on the accept/enqueue ack. */
export interface LandedTurn {
  readonly turnKey?: string;
  readonly sourceFile: string;
  readonly contentHash: string;
}

/** The LAND-signal shore (ACCUMULATE, never coalesce — a land must NEVER drop): fires the batch's
 *  landed turns after a flush confirms them durable. The node vessel writes the capture-state
 *  watermark off this (drain owns the watermark); absent = no land reporting (Null-Object). */
export type OnLand = (landed: readonly LandedTurn[]) => void;

/** The durable reserve contract — the WAL twin per substrate (node fs · browser IndexedDB).
 *  The accumulate seat's overflow/refill/dead-letter ride it; the engine drives append + replay. */
export interface CaptureReserve {
  /** write-ahead: durably log a record BEFORE the hot pool (the producer's ack = durable) */
  append(record: CaptureRecord): Promise<void>;
  /** overflow sink — the record already rode `append`; this tracks the reserve tail */
  onOverflow(records: readonly CaptureRecord[]): void;
  /** refill — pull up to `room` records back into the hot pool */
  refill(room: number): readonly CaptureRecord[];
  /** dead-letter — quarantine a poison batch durably */
  onDeadLetter(records: readonly CaptureRecord[]): void;
  /** replay the WAL on boot → records to re-enqueue (idempotent re-file makes this safe) */
  replay(): Promise<readonly CaptureRecord[]>;
  /** truncate the WAL once everything's filed (call when fully drained + healthy) */
  compact(): Promise<void>;
}

/** The vessel-supplied shores that specialize the isomorphic cell. */
export interface CaptureEngineShores {
  readonly reserve: CaptureReserve;
  readonly flush: CaptureFlush;
  readonly annotate: CaptureAnnotate;
  readonly gate?: FlushGate;
  /** OUT family: deliver coalesced stats frames to the vessel surface (Null-Object when absent). */
  readonly post?: CapturePost;
  /** LAND signal (accumulate): fires each batch's landed turns after the flush confirms them durable,
   *  so a consumer advances its watermark on LAND, never on accept. Null-Object when absent. */
  readonly onLand?: OnLand;
  /** digest shore for the sink-side dedup + chunk identity (deterministic tests). Default: the
   *  platform Web Crypto provider — isomorphic, no substrate import. */
  readonly digest?: DigestProvider;
}

export interface CaptureEngine {
  /** Annotate a raw turn forward, durably write-ahead-log it, and enqueue it. `branch` (optional)
   *  threads the turn-DAG fork-frontier to the annotate pass (the same-session fork-cut). `turnKey`
   *  (optional) — the USER turn's uuid — rides onto the record's metadata as `lar_turn_key`, the
   *  PROVENANCE key the node-side AST split lifts into the .structurepalace (so a rewind can later
   *  set-aside that turn's tally); it is stripped from the content drawer (provenance, not content).
   *
   *  SINK-SIDE IDEMPOTENCE (the dedup-first keystone): the cell dedups in ITS OWN log — a
   *  resubmitted turn (same source + turnKey + content hash) acks idempotently and never
   *  double-lands the WAL or the hot pool. The dedup index seeds from the WAL replay (recover)
   *  and grows with each accepted append; enqueues serialize on an internal tail so two
   *  concurrent resubmits cannot race past the check.
   *
   *  `chunkIndex` (optional) — the producer's stable per-source ordinal (e.g. the exchange index
   *  within the transcript) — rides onto the record as the ndjson `chunk_index`, so the drawer id
   *  (`sha256(source_file)_chunk`) stays deterministic across flush batches AND converges with the
   *  daemon-down direct-mine fallback (which stamps the same ordinal). Absent, the cell derives a
   *  stable 48-bit ordinal from the turnKey (else the content hash) — deterministic, never the
   *  per-spool restart that collided same-session drawers across batches. */
  enqueue(turnText: string, sourceFile: string, branch?: BranchContext, turnKey?: string, chunkIndex?: number): Promise<void>;
  /** Resolve once no drain stands owed or runs (a barrier; held turns do not hold it). */
  drained(): Promise<void>;
  /** The person's retry: every held (refused) turn rejoins the drain. Answers how many. */
  retry(): number;
  /** Boot recovery — replay the WAL back into the hot pool. Returns the count recovered. */
  recover(): Promise<number>;
  /** Surfaced counters (depth · failures · spilled · dead-lettered). */
  stats(): AccumulateStats;
  /** The flush gate the cell drains by. */
  gate(): FlushGate;
  /** Truncate the WAL once the hot pool is fully drained and no turn rests held. */
  compactIfDrained(): Promise<void>;
  /** Admit no further wave and settle the OUT projection (teardown; the WAL carries what stays unfiled). */
  dispose(): void;
  /**
   * REWIND (kapae) one turn's structural-AST tally — the strand-B convergence leg. OPTIONAL: a
   * vessel that wires a content-addressed AST store (node: the .structurepalace) sets it; others leave it
   * absent (the browser/relay engine carries no local AST store). The node impl set-asides the
   * turn's recurrence tally AND down-weights its content drawers (the salience producer), all in
   * the worker that owns the warm holder. Best-effort — a holder fault is swallowed (re-derivable).
   */
  kapaeAst?(turnKey: string, ended?: string): Promise<void>;
}

/** Compose the self-regulating dual-family cell from a vessel's substrate shores. */
export function makeCaptureEngine(shores: CaptureEngineShores): CaptureEngine {
  const { reserve, annotate } = shores;
  const gate = shores.gate ?? PONO_FLUSH_GATE;
  let live = true;

  // SINK-SIDE DEDUP — the island's own log. Keyed `source \0 turnKey` (else `source \0 #hash`),
  // valued by the content hash: a resubmit with the SAME key+hash acks idempotently; the same
  // turnKey with NEW content (an exchange that grew its answer) re-lands and upserts (the
  // deterministic chunk id keeps it ONE drawer). Seeded from the WAL replay, grown per append.
  const digest = shores.digest ?? defaultCryptoProvider;
  const seen = new Map<string, string>();
  let enqueueTail: Promise<void> = Promise.resolve();

  // LAND signal: thread each record's landed-turn info (the CLI's idempotency key + content hash)
  // through the flush by OBJECT IDENTITY (a WeakMap — no wire-shape change, nothing leaks into the
  // mine's ndjson). On flush-success the engine fires onLand with the batch's turns, so a consumer
  // advances its watermark on LAND, never on the enqueue ack (accept≠land, made structural here).
  const landMeta = new WeakMap<CaptureRecord, LandedTurn>();
  const hashOf = (text: string): Promise<string> => sha256Hex(utf8Bytes(text), digest);
  // The dedup IDENTITY = (source, turnKey-or-content, chunk). The chunk term keeps same-session
  // FORK twins distinct (identical text, different frontier -> a different derived chunk) while a
  // true resubmit (same producer ordinal / same derivation) still collapses.
  const dedupKeyOf = (sourceFile: string, turnKey: string | undefined, contentHash: string, chunk: number | undefined): string =>
    `${sourceFile}\u0000${turnKey ?? "#" + contentHash}\u0000${chunk ?? ""}`;

  // IN family (accumulate). LAND fires only where the flush returned without throwing, so this
  // batch reads durable; a throw skips it entirely (the turn rests held, no land fires — accept≠land).
  const landingFlush: CaptureFlush = async (batch) => {
    const filed = await shores.flush(batch);
    if (shores.onLand) {
      const landed: LandedTurn[] = [];
      for (const rec of batch) {
        const m = landMeta.get(rec);
        if (m) landed.push(m);
      }
      if (landed.length) shores.onLand(landed);
    }
    markOut(); // a wave drained the pool — the source moved
    return filed;
  };

  const nalu = new AccumulateSeat<CaptureRecord>(
    {
      flush: landingFlush,
      // A mine run names no cause to wait on: a refused wave rests held until the person's retry (or the WAL replay at boot).
      yieldPort: yieldToHost,
      report: (error) => {
        markOut(); // a refusal moved failures/held — the source moved
        console.warn(`[capture-engine] flush refused — the turns rest held in the WAL: ${error instanceof Error ? error.message : String(error)}`);
      },
      onOverflow: (records) => reserve.onOverflow(records),
      refill: (room) => reserve.refill(room),
      onDeadLetter: (records) => reserve.onDeadLetter(records),
    },
    gate,
  );

  // OUT family (coalesce) — the projection-nalu twin: mark on every source-move, snapshot when the
  // host comes back, deliver via the injected `post`. Null-Object when no vessel surface listens.
  let rev = 0;
  const outSeat = shores.post
    ? new CoalesceSeat<"frame">({
        run: () => shores.post?.({ stats: nalu.stats(), gate, rev: ++rev }),
        yieldPort: yieldToHost,
        report: (error) => console.error("[capture-engine] frame post failed", error),
        start: "host-task",
      })
    : null;
  const markOut = (): void => {
    if (live) outSeat?.mark("frame");
  };

  return {
    enqueue(turnText, sourceFile, branch, turnKey, chunkIndex) {
      // Serialize on the tail: two near-simultaneous resubmits of one turn must not both pass the
      // dedup check mid-hash (the WAL append order stays deterministic as a side effect).
      const run = enqueueTail.then(async () => {
        const contentHash = await hashOf(turnText);
        // The CHUNK IDENTITY — the ndjson `chunk_index` half of the deterministic drawer id
        // (`sha256(source_file)_chunk`). Producer-sent ordinal when present (converges with the
        // direct-mine fallback's transcript ordinal); else a stable 48-bit derivation off the
        // turnKey (stable across content growth -> the drawer upserts in place) else the content
        // hash, salted by the fork-frontier so same-session fork twins stay distinct. NEVER the
        // adapter's per-spool restart (the cross-batch collision this cures).
        const forkTag = branch?.frontier == null ? "" : Array.isArray(branch.frontier) ? branch.frontier.join(",") : String(branch.frontier);
        const chunk = chunkIndex ??
          Number.parseInt((await hashOf(`${turnKey ?? contentHash}\u0000${forkTag}`)).slice(0, 12), 16);
        const key = dedupKeyOf(sourceFile, turnKey, contentHash, chunk);
        if (seen.get(key) === contentHash) return; // already in the island's log — idempotent ack
        const metadata = annotate(turnText, sourceFile, branch);
        // The turn's provenance key rides ALONGSIDE the annotate patch (not derived from text — it
        // is the producer's identity for this turn). The node AST split lifts it into the .structurepalace
        // and strips it from the drawer; absent ⇒ byte-identical to before.
        if (turnKey) metadata["lar_turn_key"] = turnKey;
        // The turn's POSITION in its stream rides too — the drawer learns WHERE in the
        // worldline it sits, never just which session holds it. Recall's self-discount
        // grades by this distance (a hit behind the caller's horizon reads genuinely
        // absent and keeps full weight). ONLY a producer-given index stamps: the hash
        // fallback above manufactures a pseudo-chunk for dedup, and a hash worn as an
        // ordinal would poison the distance axis — absence stays honestly porous.
        if (chunkIndex != null) metadata["lar_turn_ordinal"] = chunkIndex;
        const record: CaptureRecord = {
          content: turnText,
          source_file: sourceFile,
          metadata,
          chunk_index: chunk,
        };
        await reserve.append(record); // write-ahead: durable BEFORE the hot pool
        seen.set(key, contentHash); // the log accepted it — the dedup index grows with the log
        // record the land-info (NOT a land — the land fires only when the flush confirms it durable)
        landMeta.set(record, { sourceFile, contentHash, ...(turnKey ? { turnKey } : {}) });
        nalu.enqueue(record);
        markOut(); // hot-pool depth moved — coalesce a stats frame
      });
      enqueueTail = run.catch(() => { /* a failed append never wedges the tail */ });
      return run;
    },
    drained: () => nalu.drained(),
    retry: () => nalu.retry(),
    async recover() {
      // Replay the WAL AND seed the dedup index from it — the WAL is the island's own log, so a
      // resubmit after a restart still acks idempotently. A duplicate WAL line (a pre-dedup
      // append, or a crash between append and truncate) replays ONCE.
      const records = await reserve.replay();
      let recovered = 0;
      for (const r of records) {
        const turnKey = typeof r.metadata?.["lar_turn_key"] === "string" ? (r.metadata["lar_turn_key"] as string) : undefined;
        const contentHash = await hashOf(r.content);
        const key = dedupKeyOf(r.source_file, turnKey, contentHash, r.chunk_index);
        if (seen.get(key) === contentHash) continue;
        seen.set(key, contentHash);
        landMeta.set(r, { sourceFile: r.source_file, contentHash, ...(turnKey ? { turnKey } : {}) }); // re-lands on next flush → fires onLand
        nalu.enqueue(r);
        recovered++;
      }
      return recovered;
    },
    stats: () => nalu.stats(),
    gate: () => gate,
    async compactIfDrained() {
      const { depth, held } = nalu.stats();
      if (depth === 0 && held === 0) await reserve.compact();
    },
    dispose() {
      live = false;
      nalu.close();
      void outSeat?.settle();
    },
  };
}
