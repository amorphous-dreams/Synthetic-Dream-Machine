/**
 * spectral-keel — the ONE spectral keel: build a self-adjoint boundary operator, freeze its matched
 * orthonormal eigenbasis, and read a signal's residual off the frozen anchor. Collapses the former
 * directed-boundary (operator construction + eigenbasis) and boundary-residual (projection + control-limit)
 * into one home — the capstone holds (boundary-generates-the-basis): orthogonality FALLS OUT of a self-adjoint
 * operator, a chosen eigenvalue-band freezes one idempotent Π₀=W*W*ᵀ, and every reading rides its Karoubi
 * split X ≅ im(Π₀) ⊕ ker(Π₀). The frozen anchor drives `project`; the online `track` verb (self-emergence
 * under drift) folds subspace-track.ts's tracker into this keel; `freeze` re-anchors, and the ocap facet tiers
 * (read ⊂ write ⊂ anchor) attenuate the handle in spectral-keel-cap.ts.
 *
 * THE DIRECTED CURE (Chung 2005): a directed walk runs NON-NORMAL — no shared orthonormal eigenbasis — so
 * recover the Perron stationary Φ (teleport-regularized), form L = I − ½(Π^½PΠ^-½ + Π^-½PᵀΠ^½), Π=diag(Φ);
 * L reads self-adjoint by build, so jacobiEigen yields a real orthonormal eigenbasis. departureFromNormality
 * names the alarm; the cure answers it. A symmetric coupling takes the normalized Laplacian directly; the
 * builder routes on SYMMETRY (not normality — a permutation cycle runs directed-yet-normal).
 *
 * THE INVOLUTION rides in the builder's ORIENTATION, never a verb flag: `select:"smooth"` keeps the
 * Laplacian BOTTOM-k (the boundary, current behavior); a future sharp/Fisher end bakes −L so its top-k lands
 * as bottom-k (λ↦−λ fixes the eigenvectors) — one selection under a sign flip, no keepTop branch downstream.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/sensorium-machina
 * Sketch: lar:///ha.ka.ba/lares/api/pono/sensorium-machina · awaits sensorium
 */

import { jacobiEigen } from "./ffz-project.js";
import { relativeFloor, softGate } from "./numerics.js";
import { makeTracker, type Reading } from "./subspace-track.js";
import type { MeshCoupling } from "./mesh-coupling.js";

type Mat = readonly (readonly number[])[];

const zeros = (n: number, m: number): number[][] => Array.from({ length: n }, () => new Array<number>(m).fill(0));

const vectorSums = (W: Mat): number[] => W.map((vector) => vector.reduce((s, v) => s + Math.max(0, v), 0));

/** Vector-stochastic walk P = D⁻¹W; a dangling vector (zero out-degree) spreads uniformly. */
function walk(W: Mat): number[][] {
  const n = W.length;
  const rs = vectorSums(W);
  const P = zeros(n, n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) P[i]![j]! = rs[i]! > 0 ? Math.max(0, W[i]![j]!) / rs[i]! : 1 / n;
  }
  return P;
}

/** Teleport-regularize a walk (PageRank move) so it stays ergodic → a unique Perron vector. */
function teleport(P: Mat, beta = 0.85): number[][] {
  const n = P.length;
  const out = zeros(n, n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) out[i]![j]! = beta * P[i]![j]! + (1 - beta) / n;
  return out;
}

/** The Perron stationary distribution Φ (πP = π) by power iteration — Φ_i > 0 under teleport. */
function stationary(P: Mat, iters = 400): number[] {
  const n = P.length;
  let pi = new Array<number>(n).fill(1 / n);
  for (let it = 0; it < iters; it++) {
    const next = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) next[j]! += pi[i]! * P[i]![j]!;
    const sum = next.reduce((s, v) => s + v, 0) || 1;
    let delta = 0;
    for (let j = 0; j < n; j++) {
      next[j]! /= sum;
      delta += Math.abs(next[j]! - pi[j]!);
    }
    pi = next;
    if (delta < 1e-14) break;
  }
  return pi;
}

/** ‖A‖_F. */
function frob(A: Mat): number {
  let s = 0;
  for (const vector of A) for (const v of vector) s += v * v;
  return Math.sqrt(s);
}

/**
 * departureFromNormality — the ALARM. ‖TᵀT − TTᵀ‖_F / ‖T‖_F² for the walk T = D⁻¹W: ≈0 for a NORMAL
 * operator, large for a NON-NORMAL one. Non-normality — not directedness — names WHERE a coupling refuses
 * an orthonormal eigenbasis; a directed graph USUALLY runs non-normal, but a permutation cycle runs
 * directed-yet-normal (orthogonal). The metric gauges the obstruction the Chung cure clears.
 */
export function departureFromNormality(W: Mat): number {
  const T = walk(W);
  const n = T.length;
  const Tt = zeros(n, n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) Tt[j]![i]! = T[i]![j]!;
  const mul = (A: Mat, B: Mat): number[][] => {
    const out = zeros(n, n);
    for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) out[i]![j]! += A[i]![k]! * B[k]![j]!;
    return out;
  };
  const TtT = mul(Tt, T);
  const TTt = mul(T, Tt);
  const comm = zeros(n, n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) comm[i]![j]! = TtT[i]![j]! - TTt[i]![j]!;
  const denom = frob(T) ** 2;
  return denom > 0 ? frob(comm) / denom : 0;
}

/** The Chung symmetrized directed Laplacian L = I − ½(Π^½PΠ^-½ + Π^-½PᵀΠ^½) — self-adjoint by build. */
export function chungDirectedLaplacian(W: Mat): { L: number[][]; stationary: number[] } {
  const n = W.length;
  const P = teleport(walk(W));
  const phi = stationary(P);
  const s = phi.map((p) => Math.sqrt(Math.max(p, 1e-300)));
  // M = Π^½ P Π^-½ ; L = I − ½(M + Mᵀ).
  const L = zeros(n, n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const mij = (s[i]! * P[i]![j]!) / s[j]!;
      const mji = (s[j]! * P[j]![i]!) / s[i]!;
      L[i]![j]! = (i === j ? 1 : 0) - 0.5 * (mij + mji);
    }
  }
  return { L, stationary: phi };
}

/** Reads true when W runs symmetric (W ≈ Wᵀ) — the real precondition for the symmetric-Laplacian path. */
function isSymmetric(W: Mat, tol = 1e-9): boolean {
  const n = W.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (Math.abs(W[i]![j]! - (W[j]?.[i] ?? 0)) > tol) return false;
  return true;
}

/** The symmetric normalized Laplacian L = I − D^-½ W D^-½ (for an already-symmetric coupling). */
export function symmetricNormalizedLaplacian(W: Mat): number[][] {
  const n = W.length;
  const rs = vectorSums(W);
  const d = rs.map((r) => (r > 0 ? 1 / Math.sqrt(r) : 0));
  const L = zeros(n, n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) L[i]![j]! = (i === j ? 1 : 0) - d[i]! * Math.max(0, W[i]![j]!) * d[j]!;
  return L;
}

export interface BoundaryEigenbasis {
  /** The self-adjoint boundary operator L (Chung-cured when directed, normalized-Laplacian when symmetric). */
  readonly operator: number[][];
  /** The eigenbasis V — columns carry the orthonormal eigenvectors (the matched partition; V⁻¹ = Vᵀ). */
  readonly eigenbasis: number[][];
  /** The eigenvalues, ascending (the smoothest boundary modes lead). */
  readonly eigenvalues: number[];
  /** W* — n×k, the k SMOOTHEST non-trivial eigenvectors (small λ marks the boundary; a Laplacian keeps the
   *  BOTTOM, inverting a Fisher operator's top-k). A signal's residual off W* rides the rough complement. */
  readonly Wstar: number[][];
  /** The retained smooth-mode count after the cut. */
  readonly k: number;
  /** Indices of the deflated trivial (λ ≤ λTol) modes — the Perron/DC baseline, projected out before W*. */
  readonly trivialModes: number[];
  /** The trivial eigenvector COLUMNS (n×trivialModes.length) — pass straight to projectBoundary's `deflate`
   *  so a caller never hand-slices the DC baseline (or forgets it → a flooded residual). */
  readonly trivialColumns: number[][];
  /** The eigengap the adaptive cut landed on (telemetry; 0 on a fixed-k or degenerate cut). */
  readonly eigengap: number;
  /** relGap = eigengap / non-trivial span — how DECISIVE the cut read (a small relGap = a noise-floor pick). */
  readonly relGap: number;
  /** gapRatio = the chosen gap vs the runner-up (Infinity when only one candidate) — cut decisiveness. */
  readonly gapRatio: number;
  /** The non-normality of the RAW walk — the alarm the cure answered (≈0 already-normal, large directed). */
  readonly departure: number;
  /** True when the Chung cure ran (a directed coupling). */
  readonly reversibilized: boolean;
}

/** Cut the smooth boundary subspace: drop trivial (λ≤λTol) modes, then keep the k smallest-λ non-trivial
 *  eigenvectors — k fixed if given, else the widest eigengap among the small non-trivial λ (Davis-Kahan
 *  certifies the cut's stability by the gap width), clamped to [kMin, kMax]. */
function cutSmoothK(
  eigenvalues: readonly number[],
  opts: { k?: number; kMin?: number; kMax?: number; lambdaTol?: number },
): { k: number; trivialModes: number[]; eigengap: number; relGap: number; gapRatio: number } {
  // Scale-relative triviality floor (max|λ|) — an absolute 1e-9 would leak a near-DC mode on a small-scale
  // spectrum (the fixed-k path then bleeds a smooth mode into the residual).
  const maxAbsLambda = eigenvalues.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const lambdaTol = relativeFloor(opts.lambdaTol ?? 1e-12, maxAbsLambda);
  const trivialModes: number[] = [];
  for (let i = 0; i < eigenvalues.length; i++) if (eigenvalues[i]! <= lambdaTol) trivialModes.push(i);
  const start = trivialModes.length;
  const nNon = Math.max(0, eigenvalues.length - start);
  const none = { trivialModes, eigengap: 0, relGap: 0, gapRatio: 0 };
  if (nNon === 0) return { k: 0, ...none };
  if (opts.k !== undefined) return { k: Math.max(1, Math.min(opts.k, nNon)), ...none };
  const kMin = Math.max(1, opts.kMin ?? 1);
  const kMax = Math.min(opts.kMax ?? nNon, nNon);
  let bestGap = -Infinity;
  let secondGap = -Infinity;
  let bestK = Math.min(kMin, kMax, nNon); // clamp holds even on a contradictory kMin>kMax
  for (let kk = kMin; kk <= kMax - 1; kk++) {
    const gap = eigenvalues[start + kk]! - eigenvalues[start + kk - 1]!;
    if (gap > bestGap) {
      secondGap = bestGap;
      bestGap = gap;
      bestK = kk;
    } else if (gap > secondGap) {
      secondGap = gap;
    }
  }
  const eigengap = bestGap > -Infinity ? bestGap : 0;
  // relGap = the cut's width as a fraction of the non-trivial span (decisiveness); gapRatio vs the runner-up.
  const span = eigenvalues[eigenvalues.length - 1]! - eigenvalues[start]! || 1;
  const relGap = eigengap / span;
  const gapRatio = secondGap > 0 ? bestGap / secondGap : bestGap > 0 ? Infinity : 0;
  return { k: bestK, trivialModes, eigengap, relGap, gapRatio };
}

export interface BoundaryOpts {
  readonly directed?: boolean;
  /** Fixed smooth-mode count (the band-count escape hatch); omit for the eigengap-adaptive cut. */
  readonly k?: number;
  readonly kMin?: number;
  readonly kMax?: number;
  /** Eigenvalues at/below this read as trivial (Perron/DC) and deflate before W*. Default 1e-9. */
  readonly lambdaTol?: number;
}

/**
 * Build the boundary eigenbasis from a coupling graph. A directed (asymmetric) coupling routes through the
 * Chung cure (reversibilize → self-adjoint L → orthonormal eigenbasis); a symmetric one takes the
 * normalized Laplacian directly. Either way orthogonality FALLS OUT — jacobiEigen on a self-adjoint L.
 * Auto-routing gates on W's SYMMETRY (not its normality): a directed-yet-normal graph still needs the
 * Chung path, since symmetricNormalizedLaplacian on an asymmetric W would hand jacobiEigen a non-symmetric
 * operator. `departure` rides on as a diagnostic. Suits coupling/sensorium-scale graphs — jacobiEigen
 * holds its accuracy at small n (a plane-count of ~3-8), not a large Ki link-graph.
 */
export function boundaryEigenbasis(W: Mat, opts: BoundaryOpts = {}): BoundaryEigenbasis {
  const departure = departureFromNormality(W);
  const directed = opts.directed ?? !isSymmetric(W);
  const operator = directed ? chungDirectedLaplacian(W).L : symmetricNormalizedLaplacian(W);
  const { values, vecs } = jacobiEigen(operator);
  // sort eigenpairs ascending (smoothest boundary modes first)
  const order = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const eigenvalues = order.map((o) => o.v);
  const n = operator.length;
  const eigenbasis = zeros(n, n);
  order.forEach((o, c) => {
    for (let r = 0; r < n; r++) eigenbasis[r]![c]! = vecs[r]?.[o.i] ?? 0;
  });
  // Cut the smooth boundary subspace W* = the k smallest-λ NON-trivial columns; hold the trivial columns
  // ready for deflation (the column layout runs [trivial | Wstar | rough] = [0,start)|[start,start+k)|[start+k,n)).
  const { k, trivialModes, eigengap, relGap, gapRatio } = cutSmoothK(eigenvalues, opts);
  const start = trivialModes.length;
  const Wstar = zeros(n, k);
  for (let c = 0; c < k; c++) for (let r = 0; r < n; r++) Wstar[r]![c]! = eigenbasis[r]![start + c]!;
  const trivialColumns = zeros(n, start);
  for (let c = 0; c < start; c++) for (let r = 0; r < n; r++) trivialColumns[r]![c]! = eigenbasis[r]![c]!;
  return { operator, eigenbasis, eigenvalues, Wstar, k, trivialModes, trivialColumns, eigengap, relGap, gapRatio, departure, reversibilized: directed };
}

/** The Ki→eigensolver pipe: a mesh coupling's directed `te[][]` → the boundary eigenbasis (Chung-cured). */
export function couplingBoundary(coupling: MeshCoupling, opts: Omit<BoundaryOpts, "directed"> = {}): BoundaryEigenbasis {
  return boundaryEigenbasis(coupling.te, { ...opts, directed: true });
}

// ── the projection face (former boundary-residual) — a pure matvec off the frozen anchor, no eigensolver ──

export function columnsOf(matrix: Mat, indices: readonly number[]): number[][] {
  const n = matrix.length;
  return Array.from({ length: n }, (_, r) => indices.map((c) => matrix[r]?.[c] ?? 0));
}

export interface Projection {
  /** W*ᵀx⊥ — the smooth-subspace coordinates (length k). */
  readonly coords: number[];
  /** r = x⊥ − W* coords — the rough complement, per node (length n). */
  readonly residualVec: number[];
  /** ‖r‖² — the scalar SPE / Q-statistic. */
  readonly spe: number;
}

/** Project a signal onto the smooth boundary subspace; the residual rides the rough complement. `deflate`
 *  = the trivial columns removed first (x⊥ = x − Σ(vᵢᵀx)vᵢ). O(n·k). The graph-Fourier surprise (Shuman
 *  2013) / the SPE Q-statistic (Jackson-Mudholkar 1979) — the substrate a new sink nucleates from. */
export function projectBoundary(signal: readonly number[], Wstar: Mat, deflate: Mat = []): Projection {
  const n = signal.length;
  // Fail loud on a dimension mismatch — a short/long frame would read Wstar[r] undefined → NaN/corruption.
  if (Wstar.length !== n) throw new Error(`projectBoundary: signal length ${n} ≠ W* vectors ${Wstar.length}`);
  if (deflate.length > 0 && deflate.length !== n) {
    throw new Error(`projectBoundary: deflate vectors ${deflate.length} ≠ signal length ${n}`);
  }
  // Deflate the trivial modes: x⊥ = x − Σ (dᵀx) d.
  const xperp = signal.slice();
  const dCols = deflate.length > 0 ? deflate[0]!.length : 0;
  for (let c = 0; c < dCols; c++) {
    let dot = 0;
    for (let r = 0; r < n; r++) dot += deflate[r]![c]! * signal[r]!;
    for (let r = 0; r < n; r++) xperp[r]! -= dot * deflate[r]![c]!;
  }
  const k = n > 0 && Wstar.length > 0 ? Wstar[0]!.length : 0;
  const coords = new Array<number>(k).fill(0);
  for (let c = 0; c < k; c++) {
    let s = 0;
    for (let r = 0; r < n; r++) s += Wstar[r]![c]! * xperp[r]!;
    coords[c] = s;
  }
  const residualVec = new Array<number>(n).fill(0);
  let spe = 0;
  for (let r = 0; r < n; r++) {
    let recon = 0;
    for (let c = 0; c < k; c++) recon += Wstar[r]![c]! * coords[c]!;
    const res = xperp[r]! - recon;
    residualVec[r] = res;
    spe += res * res;
  }
  return { coords, residualVec, spe };
}

/**
 * Per-node control limit Qα_p — the (1−α) EMPIRICAL quantile of the reference per-node residual-energy
 * r_p² (no distributional assumption; robust). A residual at Qα reads agreement 0.5, above → 1. Per-node
 * (not whole-SPE) so a contribution names WHICH node carries the anomaly — feeding the cross-plane
 * nucleation directly. The empirical quantile needs N ≳ 1/α reference frames to seat (α=0.05 → ≥20, ~100
 * for a stable read); below that, a GPD peaks-over-threshold tail-fit extrapolates Qα rather than reading
 * the sample max (the parametric refinement rides the deferred γ / rigidity-threshold null-calibration sprint,
 * where α turns self-emergent from a target ARL₀).
 */
export function controlLimit(refResiduals: Mat, alpha = 0.05, floor = 1e-12): number[] {
  const frames = refResiduals.length;
  const n = frames > 0 ? refResiduals[0]!.length : 0;
  const q = new Array<number>(n).fill(floor);
  for (let p = 0; p < n; p++) {
    const energies = refResiduals.map((vector) => (vector[p] ?? 0) ** 2).sort((a, b) => a - b);
    if (energies.length === 0) continue;
    const idx = Math.min(energies.length - 1, Math.max(0, Math.ceil((1 - alpha) * energies.length) - 1));
    // Floor at a numerical-noise limit: a residual below `floor` energy reads machine noise, NOT surprise
    // (else a near-zero in-subspace residual saturates agreement to 0.5 on rounding error and false-births).
    q[p] = Math.max(energies[idx]!, floor);
  }
  return q;
}

export interface ComponentEvent {
  readonly plane: string;
  readonly agreement: number;
  readonly value: number;
}

/**
 * Emit one event PER boundary node from a projection: agreement = SPE_p/(SPE_p+Qα_p) (the soft gate — 0.5
 * at the control limit, →1 above, →0 below; bounded [0,1)), value = signed r_p (the rhythm override). The
 * caller ingests these into a Sink: nucleate births on cross-plane corroboration (a lone-node residual =
 * one plane = zero drive = the pareidolia/purple guard), temporalRigidity stands on residual recurrence.
 */
export function residualComponentEvents(
  proj: Projection,
  nodeNames: readonly string[],
  qAlpha: readonly number[],
): ComponentEvent[] {
  return proj.residualVec.map((r, p) => {
    const spe = r * r;
    const qa = qAlpha[p] ?? 0;
    // A non-finite spe (an extreme ±1e200-class residual overflowing) reads MAXIMAL surprise — never NaN.
    const agreement = Number.isFinite(spe) ? softGate(spe, qa) : 1;
    return { plane: nodeNames[p] ?? `node-${p}`, agreement, value: r };
  });
}

// ── the keel handle: the frozen anchor + its verbs (project, track, freeze; the ocap facets in spectral-keel-cap) ──

export interface KeelOpts extends Omit<BoundaryOpts, "directed"> {
  /** The involution shore (orientation, never a verb flag): "smooth" keeps the Laplacian bottom-k boundary
   *  (default, current behavior). A future sharp/Fisher end bakes −L so its top-k lands as bottom-k — one
   *  selection under a sign flip, resolved at build, invisible to project/track. */
  readonly select?: "smooth";
  /** Force the directed (Chung) path; default routes on symmetry. */
  readonly directed?: boolean;
  /** The online GROUSE ascent step the `track` verb folds at (fixed = tracking). Default 0.5. */
  readonly step?: number;
}

export interface SpectralKeel {
  /** The frozen boundary eigenbasis — the anchor Π₀=W*W*ᵀ subspace `project` reads against (immutable). */
  readonly boundary: BoundaryEigenbasis;
  /** project(frame) → the residual off the FROZEN anchor (pure matvec, no mutation). The READ face. */
  project(frame: readonly number[]): Projection;
  /** track(frame) → the innovation off the LIVE tracked subspace U_t, THEN folds the frame in (advance-
   *  after-read; self-emergence under drift). Mutates ONLY U_t — the frozen anchor stays put. The WRITE
   *  face; the ocap writeFacet gates it (spectral-keel-cap). */
  track(frame: readonly number[]): Reading;
  /** freeze() → re-mint a SUCCESSOR keel whose frozen anchor = the CURRENT tracked subspace U_t (the new
   *  "normal"), warm-starting the successor's tracker U₀←U_t. This keel's own Π₀ stays byte-immutable — a
   *  caller comparing regimes across a re-anchor holds both handles distinct. The MOST-privileged verb (it
   *  redefines the Claim-B baseline); the ocap anchorFacet gates it. */
  freeze(): SpectralKeel;
}

/** Bind a keel's verbs over a frozen boundary — the shared core of buildSpectralKeel and freeze's re-mint.
 *  The tracker seeds U₀ from the frozen anchor W* and drifts its OWN copy — disjoint from Π₀, so track never
 *  perturbs project's frozen read (the two-subspace contrast the Claim-B witness rests on). */
function keelFromBoundary(boundary: BoundaryEigenbasis, opts: KeelOpts): SpectralKeel {
  const tracker = makeTracker(boundary.Wstar, boundary.trivialColumns, opts.step !== undefined ? { step: opts.step } : {});
  return {
    boundary,
    project: (frame) => projectBoundary(frame, boundary.Wstar, boundary.trivialColumns),
    track: (frame) => tracker.track(frame),
    freeze: () => {
      // Re-anchor at the current tracked subspace — the successor's project reads against the entrained U_t.
      const anchored = tracker.basis(); // nested-array n×k, the new "normal"
      const k = anchored[0]?.length ?? boundary.k;
      return keelFromBoundary({ ...boundary, Wstar: anchored, k }, opts);
    },
  };
}

/**
 * Build a spectral keel from a coupling: diagonalize the self-adjoint boundary operator ONCE (the powerbox),
 * freeze the anchor subspace W* (Π₀ read via project's matvec), and bind the three verbs — the frozen
 * `project` (READ), the live `track` (WRITE, an internal GROUSE tracker seeded U₀=W*), and `freeze`
 * (re-anchor, re-mints a successor from the tracked U_t). The full handle carries all three; the ocap facets
 * attenuate (readFacet{project} ⊂ writeFacet{+track} ⊂ anchorFacet{+freeze}), so a capless island holds a
 * reference with no `.track`/`.freeze`. The involution orientation rides `select` (default smooth = the
 * Laplacian bottom-k boundary).
 */
export function buildSpectralKeel(coupling: MeshCoupling, opts: KeelOpts = {}): SpectralKeel {
  return keelFromBoundary(boundaryEigenbasis(coupling.te, { ...opts, directed: opts.directed ?? true }), opts);
}
