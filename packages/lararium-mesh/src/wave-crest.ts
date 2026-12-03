/**
 * wave-crest — the nalu's slice rule, lifted out of the landing queue so every wave that lands in a shared engine crests
 * the same way (lar:///ha.ka.ba/lares/api/pono/nalu#/the-wave-shape).
 *
 * THE GRAIN: a queue holds FAMILIES, and a crest takes whole families off its head, in order, while the next family still
 * fits every limit. The first family of a crest rides whatever it weighs, so a family heavier than the limits crests alone
 * and the queue moves on; no crest ever cuts inside one. The landing queue (`WaveLanding`, one axis: changes) and the
 * INGEST settle (three axes: carriers, encoded bytes, estimated objects) both take their slices here.
 *
 * THE SERVO: `adaptDepth` carries the accumulate family's shrink (`adaptGate`) on a bare number. A wave that ran slower than
 * its target shrinks the next depth; a fast one grows it back, each step bounded, the depth never below one. The caller
 * measures and decides when to step; this module reads no clock.
 *
 * THE OVERLAP: `overlapRounds` splits a backlog by the files each family touches, so disjoint families crest together.
 *
 * Pure and dependency-free, so a module that reaches mesh by subpath alone can import it.
 */

/** What one family weighs on each axis a wave bounds. An absent axis weighs nothing. */
export interface WaveWeight {
  readonly count: number;
  readonly bytes?: number;
  readonly ops?: number;
}

/** The most one wave carries on each axis. */
export interface WaveLimits {
  readonly count: number;
  readonly bytes: number;
  readonly ops: number;
}

/** True where `w` fits inside `limits` on every axis. */
export function fitsWave(w: WaveWeight, limits: WaveLimits): boolean {
  return w.count <= limits.count && (w.bytes ?? 0) <= limits.bytes && (w.ops ?? 0) <= limits.ops;
}

/** The sum of two weights, axis by axis. */
export function addWeight(a: WaveWeight, b: WaveWeight): Required<WaveWeight> {
  return { count: a.count + b.count, bytes: (a.bytes ?? 0) + (b.bytes ?? 0), ops: (a.ops ?? 0) + (b.ops ?? 0) };
}

/**
 * Take the next crest off the head of `queue` (mutating it): whole families, in order, while the running weight with the
 * next family still fits every limit. The first family always rides. An empty queue answers an empty crest.
 */
export function takeCrest<F>(queue: F[], weigh: (family: F) => WaveWeight, limits: WaveLimits): F[] {
  if (queue.length === 0) return [];
  const first = queue.shift()!;
  const crest: F[] = [first];
  let held: WaveWeight = weigh(first);
  while (queue.length > 0) {
    const next = addWeight(held, weigh(queue[0]!));
    if (!fitsWave(next, limits)) break;
    crest.push(queue.shift()!);
    held = next;
  }
  return crest;
}

/** Each limit scaled by `factor` (floored, never below one): the servo's depth applied to every axis together. */
export function scaleLimits(limits: WaveLimits, factor: number): WaveLimits {
  const f = Number.isFinite(factor) && factor > 0 ? Math.min(factor, 1) : 1;
  return {
    count: Math.max(1, Math.floor(limits.count * f)),
    bytes: Math.max(1, Math.floor(limits.bytes * f)),
    ops: Math.max(1, Math.floor(limits.ops * f)),
  };
}

/**
 * One homeostatic servo step on a depth (the accumulate family's negative feedback, `adaptGate`): a wave slower than its
 * target shrinks the next depth, a faster one grows it, each step clamped to `maxStep`; the depth never falls below one.
 */
export function adaptDepth(current: number, observedMs: number, targetMs: number, maxStep = 0.25, ceiling = Number.POSITIVE_INFINITY): number {
  if (targetMs <= 0) return current;
  const error = (observedMs - targetMs) / targetMs; // >0 = too slow
  const factor = 1 - Math.max(-maxStep, Math.min(maxStep, error));
  const next = Math.max(1, Math.round(current * factor));
  // A SMALL DEPTH STILL CLIMBS: where rounding would hold a growing depth in place (one stays one), it grows by one.
  // THE CEILING HOLDS: a depth grows back up to the caller's budget, never past it.
  return Math.min(Math.max(1, ceiling), factor > 1 && next <= current ? current + 1 : next);
}

/** The paths a `touches` field names: words split on blanks and commas, a leading `./` dropped, empty words gone. */
export function touchesOf(value: string | undefined | null): string[] {
  return String(value ?? "").split(/[\s,]+/).map((w) => w.replace(/^\.\//, "")).filter((w) => w !== "");
}

const WILD = /[*?]/;
/** A claim's pattern: a trailing slash names the whole directory beneath it. */
const claimOf = (path: string): string => (path.endsWith("/") ? `${path}**` : path);
const globOf = (pattern: string): RegExp =>
  new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*/g, "\u0000").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]").replace(/\u0000/g, ".*")}$`);

/**
 * THE SHARED PATH (ClaimsNameTheirFiles): two claims overlap where they name one path, one names a path the other's glob
 * covers, or two globs begin on one stem (the shorter stem a prefix of the longer reads as shared, since a glob pair has no
 * cheap exact answer and a false overlap only asks for `overlap=accept`).
 */
export function pathsOverlap(a: string, b: string): boolean {
  const x = claimOf(a);
  const y = claimOf(b);
  if (x === y) return true;
  const wx = WILD.test(x);
  const wy = WILD.test(y);
  if (!wx && !wy) return false;
  if (wx && !wy) return globOf(x).test(y);
  if (wy && !wx) return globOf(y).test(x);
  const sx = x.slice(0, x.search(WILD));
  const sy = y.slice(0, y.search(WILD));
  return sx.startsWith(sy) || sy.startsWith(sx);
}

/** The first pair of paths, one from each claim, that overlap; null where the two claims share nothing. */
export function sharedClaim(mine: readonly string[], theirs: readonly string[]): { mine: string; theirs: string } | null {
  for (const m of mine) for (const t of theirs) if (pathsOverlap(m, t)) return { mine: m, theirs: t };
  return null;
}

/**
 * THE OVERLAP RULE (BacklogCrest, ClaimsNameTheirFiles): split a backlog into rounds, each a crest that rides whole. A family
 * rides the round after the last round holding an earlier family it shares a file with, else the first; so every disjoint
 * family crests at once, and families sharing a file crest in sequence, in queue order, never together. `touches` answers the
 * files a family changes (or the globs its work record claims, where `shares` names how two paths overlap); an unknown answer (undefined) shares no file. An empty queue answers no round.
 */
export function overlapRounds<F>(families: readonly F[], touches: (family: F) => readonly string[] | undefined, shares: (a: string, b: string) => boolean = (a, b) => a === b): F[][] {
  const rounds: F[][] = [];
  // each placed claim: its path and the round its family rides
  const placed: Array<{ file: string; round: number }> = [];
  for (const family of families) {
    const files = touches(family) ?? [];
    let round = 0;
    for (const file of files) for (const prior of placed) if (shares(file, prior.file)) round = Math.max(round, prior.round + 1);
    (rounds[round] ??= []).push(family);
    for (const file of files) placed.push({ file, round });
  }
  return rounds;
}
