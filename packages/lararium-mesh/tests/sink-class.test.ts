/**
 * sink-class — witness the two sink-classes (Sprint 0 of the boundary-generates-the-basis enactment): the
 * leave-one-plane ablation tags a plane that stands rigid ALONE as cymatic (signal-boundary), a cross-plane-only
 * birth as purple (receiver-boundary). The end-to-end eigenbasis witness left with aperture-selector (collapse K2).
 */
import { describe, expect, test } from "vitest";

import { classifySink } from "../src/sink-class.js";
import { makeSink } from "../src/sink.js";
import type { NucleationVerdict } from "../src/nucleation-gate.js";

// A deterministic pseudo-noise (no Math.random — tests stay deterministic across runs).
const noise = (seed: number): number => {
  const x = Math.sin(seed * 12.9898 + 4.1414) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};

// A birth verdict stub (the gate's cross-plane birth outcome the classifier reads).
const birthVerdict = (born: boolean, invalid = false): NucleationVerdict => ({
  born,
  criticalRadius: born ? 2 : Infinity,
  barrier: 1,
  drive: born ? 1 : 0,
  effectivePlanes: 2,
  condensation: born ? 0.5 : 0,
  invalid,
});

const periodicRhythm = (n: number, p: number): number[] =>
  Array.from({ length: n }, (_, i) => (i === 0 ? 0 : Math.sin((2 * Math.PI * i) / p) - Math.sin((2 * Math.PI * (i - 1)) / p)));

const flat = (n: number): number[] => Array.from({ length: n }, () => 0);

describe("classifySink — the two-sink-class tag", () => {
  test("a plane that STANDS rigid ALONE tags SIGNAL-BOUNDARY (cymatic)", () => {
    const perPlane = new Map<string, readonly number[]>([
      ["content", periodicRhythm(160, 8)], // solo rhythm re-locks → cymatic support
      ["structure", flat(160)],
    ]);
    const v = classifySink(perPlane, birthVerdict(true));
    expect(v.sinkClass).toBe("signal-boundary");
    expect(v.signalPlanes).toContain("content");
    expect(v.cymaticTestable).toBe(true); // the planes carry testable rhythm
  });

  test("no plane stands alone + born cross-plane tags RECEIVER-BOUNDARY (purple)", () => {
    const perPlane = new Map<string, readonly number[]>([
      ["content", Array.from({ length: 120 }, (_, i) => 0.01 * noise(i + 1))], // noise alone → not rigid
      ["structure", Array.from({ length: 120 }, (_, i) => 0.01 * noise(i + 500))],
    ]);
    const v = classifySink(perPlane, birthVerdict(true));
    expect(v.sinkClass).toBe("receiver-boundary");
    expect(v.signalPlanes.length).toBe(0); // no plane stands alone — present in no plane
  });

  test("no plane stands alone + NOT born tags NONE", () => {
    const perPlane = new Map<string, readonly number[]>([
      ["content", flat(80)],
      ["structure", flat(80)],
    ]);
    const v = classifySink(perPlane, birthVerdict(false));
    expect(v.sinkClass).toBe("none");
    expect(v.bornCrossPlane).toBe(false);
  });

  test("an invalid birth fails loud (distinct from a valid none)", () => {
    const v = classifySink(new Map(), birthVerdict(false, true));
    expect(v.invalid).toBe(true);
  });

  test("pareidolia guard — a lone rigid plane still tags cymatic, never purple (mint needs cross-plane)", () => {
    // Even with a rigid solo plane, the class reads signal-boundary (in-data), NOT a receiver mint.
    const perPlane = new Map<string, readonly number[]>([["only-one", periodicRhythm(160, 8)]]);
    const v = classifySink(perPlane, birthVerdict(false)); // a lone plane never births (born=false)
    expect(v.sinkClass).toBe("signal-boundary");
    expect(v.bornCrossPlane).toBe(false);
  });
});
