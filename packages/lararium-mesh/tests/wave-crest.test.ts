/**
 * THE CREST NEVER CUTS A FAMILY, AND IT BOUNDS EVERY AXIS IT WEIGHS.
 *
 * `takeCrest` lifts the landing queue's slice rule (whole families up to the quota; a family larger than the quota rides
 * alone) so an INGEST wave crests the same way, bounded by carriers, encoded bytes and estimated objects at once.
 * No clock steps a depth: a crest's size reads off the queue and the limits alone.
 */
import { describe, expect, test } from "vitest";
import { overlapRounds, pathsOverlap, sharedClaim, touchesOf, takeCrest, type WaveWeight } from "../src/index.js";

interface Fam { readonly id: string; readonly w: WaveWeight }
const fam = (id: string, count: number, bytes = 0, ops = 0): Fam => ({ id, w: { count, bytes, ops } });
const weigh = (f: Fam): WaveWeight => f.w;
const crests = (queue: Fam[], limits: { count: number; bytes: number; ops: number }): string[][] => {
  const out: string[][] = [];
  while (queue.length) out.push(takeCrest(queue, weigh, limits).map((f) => f.id));
  return out;
};
const wide = { count: 1_000, bytes: 1_000_000, ops: 1_000_000 };

describe("takeCrest — the nalu slice rule, every axis", () => {
  test("whole families up to the count quota; the next family opens the next crest", () => {
    expect(crests([fam("a", 150), fam("b", 40), fam("c", 30)], { ...wide, count: 200 })).toEqual([["a", "b"], ["c"]]);
  });

  test("bytes bound a crest though the count still has room", () => {
    expect(crests([fam("a", 1, 600), fam("b", 1, 600), fam("c", 1, 300)], { ...wide, bytes: 1_000 })).toEqual([["a"], ["b", "c"]]);
  });

  test("estimated objects bound a crest though count and bytes still have room", () => {
    expect(crests([fam("a", 1, 1, 70), fam("b", 1, 1, 40), fam("c", 1, 1, 20)], { ...wide, ops: 100 })).toEqual([["a"], ["b", "c"]]);
  });

  test("a family heavier than every limit rides alone, whole, and the queue moves on", () => {
    expect(crests([fam("big", 5, 5_000, 5_000), fam("after", 1, 1, 1)], { count: 2, bytes: 10, ops: 10 })).toEqual([["big"], ["after"]]);
  });

  test("order holds: a light family never jumps ahead of the heavy one that blocks it", () => {
    expect(crests([fam("a", 1, 0, 90), fam("b", 1, 0, 90), fam("c", 1, 0, 5)], { ...wide, ops: 100 })).toEqual([["a"], ["b", "c"]]);
  });
});

describe("overlapRounds — a backlog crests every disjoint family at once; families sharing a file crest in sequence", () => {
  const files: Record<string, readonly string[] | undefined> = {
    a: ["tools/a.mjs"], b: ["tools/b.mjs"], c: ["tools/a.mjs", "tools/c.mjs"], d: ["tools/d.mjs"], e: ["tools/c.mjs"], u: undefined,
  };
  const rounds = (ids: string[]) => overlapRounds(ids, (id) => files[id]).map((r) => r.join(""));

  test("disjoint families ride one round, in queue order", () => {
    expect(rounds(["a", "b", "d"])).toEqual(["abd"]);
  });

  test("a family sharing a file with an earlier one rides the round after it; the rest still ride the first", () => {
    // c shares tools/a.mjs with a; e shares tools/c.mjs with c, so e follows c
    expect(rounds(["a", "b", "c", "d", "e"])).toEqual(["abd", "c", "e"]);
  });

  test("a family whose files read unknown overlaps nothing; an empty queue answers no round", () => {
    expect(rounds(["a", "u", "c"])).toEqual(["au", "c"]);
    expect(rounds([])).toEqual([]);
  });
});

describe("claims name their files — a work record's touches field, read as paths and globs", () => {
  test("touchesOf splits on blanks and commas and drops a leading ./", () => {
    expect(touchesOf("tools/wave.mjs, ./packages/lares-cli/src/**  docs/")).toEqual(["tools/wave.mjs", "packages/lares-cli/src/**", "docs/"]);
    expect(touchesOf(undefined)).toEqual([]);
  });

  test("pathsOverlap: one path, a glob over a path, a directory over its files, two globs on one stem", () => {
    expect(pathsOverlap("a/b.ts", "a/b.ts")).toBe(true);
    expect(pathsOverlap("a/b.ts", "a/c.ts")).toBe(false);
    expect(pathsOverlap("a/*.ts", "a/b.ts")).toBe(true);
    expect(pathsOverlap("a/*.ts", "a/x/b.ts")).toBe(false);
    expect(pathsOverlap("a/**", "a/x/b.ts")).toBe(true);
    expect(pathsOverlap("a/", "a/x/b.ts")).toBe(true);
    expect(pathsOverlap("a/**", "b/**")).toBe(false);
    expect(pathsOverlap("a/**", "a/x/*.ts")).toBe(true);
  });

  test("sharedClaim names the first overlapping pair; disjoint claims answer null", () => {
    expect(sharedClaim(["x/y.ts", "a/**"], ["a/b.ts"])).toEqual({ mine: "a/**", theirs: "a/b.ts" });
    expect(sharedClaim(["x"], ["y"])).toBeNull();
  });

  test("overlapRounds reads globs through a shares predicate: a glob family follows the family whose file it covers", () => {
    const claims: Record<string, string[]> = { a: ["pkg/a.ts"], g: ["pkg/**"], z: ["other/z.ts"] };
    expect(overlapRounds(["a", "g", "z"], (id) => claims[id], pathsOverlap).map((r) => r.join(""))).toEqual(["az", "g"]);
  });
});
