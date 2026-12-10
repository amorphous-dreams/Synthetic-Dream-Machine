/**
 * sink-flow — compose the CONNECTED half of the gate into one call: feed an event-log through the Sink,
 * tag its class, mint the purple ones. verdict → classifySink(rhythmByPlane, birth) → mintPurpleSink, the
 * crucible floor deriving standing-vs-waived from the feed's own atemporal truth. A cymatic (signal-
 * boundary) candidate DETECTS and mints nothing; a receiver-boundary (purple) one mints at the closure.
 *
 * The residual half — couplingBoundary → project → residual → birth — NOW rides `runBoundaryResidualFlow`
 * below: a directed coupling builds the smooth boundary W*, each frame's residual off it feeds the sink,
 * the ONE dial (ARL₀) calibrates Qα. Still deferred beneath it: the streaming/online pass (track/WRITE)
 * and the operator's rank-k cut.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/sensorium-machina
 * Sketch: lar:///ha.ka.ba/lares/api/pono/sensorium-machina · awaits sensorium
 */

import { makeSink, type SinkEvent, type SinkVerdict, type SinkOptions } from "./sink.js";
import { classifySink, type SinkClassVerdict } from "./sink-class.js";
import { mintPurpleSink, type MintedSink, type MintRegistry, type MintOptions } from "./purple-minter.js";
import {
  couplingBoundary,
  projectBoundary,
  residualComponentEvents,
  controlLimit,
  type BoundaryOpts,
  type BoundaryEigenbasis,
} from "./spectral-keel.js";
import { relativeFloor } from "./numerics.js";
import { type ArlDial, REFERENCE_ALPHA } from "./arl-dial.js";
import type { MeshCoupling } from "./mesh-coupling.js";

export interface SinkFlowResult {
  readonly verdict: SinkVerdict;
  readonly klass: SinkClassVerdict;
  /** The minted purple sink, or null when the candidate detects cymatic / stays sub-birth (no mint). */
  readonly minted: MintedSink | null;
}

/**
 * Run a fed event-log through birth → class → mint. Feed A (temporal) locks a clock and stands on rhythm;
 * feed B (atemporal, `opts.sink.atemporal`) waives standing so a corpus purple still binds. The mint reads
 * the feed's own truth — no caller need remember the waiver.
 */
export function runSinkClassMint(
  events: readonly SinkEvent[],
  registry: MintRegistry,
  mintId: () => string,
  opts: { sink?: SinkOptions; mint?: MintOptions; dial?: ArlDial } = {},
): SinkFlowResult {
  const sink = makeSink(opts.sink);
  for (const e of events) sink.ingest(e);
  const verdict = sink.verdict();
  const klass = classifySink(sink.rhythmByPlane(), verdict.birth);
  // The ONE dial reaches the non-boundary path too: its basinRadius governs the minter's dedup/grow query,
  // so a pre-formed-event caller reads the SAME dedup grain as the residual flow (no half-wired dial). The
  // α half does not apply here — this path ingests pre-calibrated events, running no Qα control limit.
  const mintOpts = opts.dial ? { ...opts.mint, basinRadius: opts.dial.basinRadius } : opts.mint;
  const minted = mintPurpleSink(verdict, klass, registry, mintId, mintOpts);
  return { verdict, klass, minted };
}

export interface BoundaryResidualOpts {
  readonly boundary?: Omit<BoundaryOpts, "directed">;
  /** The ONE operator dial (ARL₀ = "one false sink per N frames"). Its α feeds the null-calibration and
   *  its basinRadius feeds the mint — one scalar, every threshold reads it. Overrides `alpha` when present. */
  readonly dial?: ArlDial;
  /** The PER-NODE PER-FRAME false-surprise rate α (default 0.05) — used only when no `dial` rides. NOT the
   *  system false-BIRTH rate: the cross-plane AND refracts α to the conjunction ≈ α^k (at k=2, 0.05²≈0.0025
   *  → ARL₀≈400, on Shewhart's 3σ), the accretion barrier attenuates further — NO extra FDR correction. */
  readonly alpha?: number;
  readonly sink?: SinkOptions;
  readonly mint?: MintOptions;
}

/** The residual bridge's result — the sink verdict/class/mint PLUS the boundary + Qα that forks 2 & 3 read. */
export interface BoundaryResidualResult extends SinkFlowResult {
  readonly boundary: BoundaryEigenbasis;
  readonly qAlpha: readonly number[];
}

/**
 * The DIRECTED RESIDUAL BRIDGE (fork 1), wired end-to-end: a directed coupling → the smooth boundary
 * subspace W* → per-frame residual off it → per-node component events → birth/class/mint. The residual
 * (the rough surprise) drives the sink: cross-plane corroboration births, recurrence stands. `refFrames`
 * (a reference/normal window) calibrate the per-node control limit Qα; the node names ride the coupling's
 * own children.
 */
export function runBoundaryResidualFlow(
  coupling: MeshCoupling,
  frames: readonly (readonly number[])[],
  refFrames: readonly (readonly number[])[],
  registry: MintRegistry,
  mintId: () => string,
  opts: BoundaryResidualOpts = {},
): BoundaryResidualResult {
  // Fail loud: a control limit needs a reference (empty → qAlpha collapses → agreement 1 → silent over-birth).
  if (refFrames.length === 0) {
    throw new Error("runBoundaryResidualFlow: refFrames is empty — the Qα control limit needs a reference window (size N ≳ 1/alpha)");
  }
  const nNodes = coupling.te.length;
  for (const f of [...refFrames, ...frames]) {
    if (f.length !== nNodes) throw new Error(`runBoundaryResidualFlow: a frame of length ${f.length} ≠ ${nNodes} boundary nodes`);
  }
  const boundary = couplingBoundary(coupling, opts.boundary ?? {});
  const deflate = boundary.trivialColumns; // footgun-proof — the ready trivial columns, never hand-sliced
  const refResiduals = refFrames.map((f) => projectBoundary(f, boundary.Wstar, deflate).residualVec);
  // Signal-scale noise floor for Qα: a residual energy below (relTol·signalRMS)² reads machine noise, not
  // surprise — scale-relative so a small-scale feed does not mask real residuals nor a large one read inert.
  let sumSq = 0;
  let cnt = 0;
  for (const f of refFrames) for (const v of f) {
    sumSq += v * v;
    cnt += 1;
  }
  const signalScale = cnt > 0 ? Math.sqrt(sumSq / cnt) : 1;
  const noiseFloor = relativeFloor(1e-300, signalScale * signalScale, 1e-18);
  // The ONE dial: α feeds the null, basinRadius feeds the mint — one scalar, every threshold reads it.
  // OPEN RULING (α vs α_node): controlLimit reads the PER-FRAME α (dial.alpha), so the
  // cross-plane AND refracts the BIRTH-level rate to ≈ α^k — CONSERVATIVE against the dial's stated meaning
  // ("one false SINK per N frames"). The dial exposes the birth-matched α_node = ARL₀^(−1/k) as the alternative, but
  // wiring it would set the per-node gate by FIAT on an UNMEASURED assumption (independent planes). The
  // planes correlate + the accretion barrier attenuates, so the TRUE birth rate sits between α^k and α — only
  // the deferred shuffle-null can measure which field lands ARL₀. Until then: α (conservative), witnessed at
  // the node level (arl-dial.test T3). Do NOT swap to α_node before the shuffle-null witnesses the birth rate.
  const alpha = opts.dial?.alpha ?? opts.alpha ?? REFERENCE_ALPHA;
  const qAlpha = controlLimit(refResiduals, alpha, noiseFloor);
  const sink = makeSink(opts.sink);
  for (const f of frames) {
    const proj = projectBoundary(f, boundary.Wstar, deflate);
    for (const e of residualComponentEvents(proj, coupling.children, qAlpha)) sink.ingest(e);
  }
  const verdict = sink.verdict();
  const klass = classifySink(sink.rhythmByPlane(), verdict.birth);
  const mintOpts = opts.dial ? { ...opts.mint, basinRadius: opts.dial.basinRadius } : opts.mint;
  const minted = mintPurpleSink(verdict, klass, registry, mintId, mintOpts);
  return { verdict, klass, minted, boundary, qAlpha };
}
