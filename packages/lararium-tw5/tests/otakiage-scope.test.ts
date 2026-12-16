import { describe, expect, test } from "vitest";
import { crestLanes, inScope, landingOf, parseScope, scopeWord, type Landing } from "../src/otakiage-scope.js";

const root = "lar:///ha.ka.ba/memory/";
const verdict = (h8: string, line: string) => ({
  title: `${root}stream/lares-alpha-00001-${h8}-landed`,
  fields: { stream: "lares-alpha#00001", note: `${line.slice(0, 71)}…`, text: line },
});
const A = "a".repeat(40), B = "b".repeat(40), C = "c".repeat(40), D = "d".repeat(40);
const ENTRIES = [
  verdict("00000001", `landed spirit/ferry: FLOOR GATE LANDED ${A.slice(0, 9)} on develop (was ${B.slice(0, 9)})`),
  verdict("00000002", `landed spirit/oar.2: FLOOR GATE LANDED ${A.slice(0, 9)} on develop (was ${B.slice(0, 9)})`),
  verdict("00000003", `landed spirit/sail: FLOOR GATE LANDED ${B.slice(0, 9)} on develop (was ${C.slice(0, 9)})`),
  verdict("00000004", `landed spirit/keel: FLOOR GATE LANDED ${C.slice(0, 9)} on develop (was ${D.slice(0, 9)})`),
  verdict("00000005", "crest-green develop: the crest reads green"),
];
const landings = (): Landing[] => ENTRIES.map((r) => landingOf(r.title, r.fields)).filter((l): l is Landing => l !== null);

describe("o-takiage reads its scope as a first-class param", () => {
  test("RED: crest, lane and family parse; a malformed word refuses by name with its cure", () => {
    expect(parseScope(`crest:${A}`)).toEqual({ kind: "crest", sha: A, since: null });
    expect(parseScope(`crest:${A.slice(0, 9)}`, C)).toEqual({ kind: "crest", sha: A.slice(0, 9), since: C });
    expect(parseScope("lane:ferry")).toEqual({ kind: "lane", lane: "ferry" });
    expect(parseScope(`family:${root}stream/`)).toEqual({ kind: "family", prefix: `${root}stream/` });
    for (const bad of ["", "crest:", "crest:xyz", "lane:Ferry!", "family:", "wave:1"]) {
      const r = parseScope(bad);
      expect("refusal" in r).toBe(true);
      if ("refusal" in r) expect(r.refusal).toMatch(/scope=crest:<develop sha>/);
    }
    expect(scopeWord({ kind: "lane", lane: "ferry" })).toBe("lane:ferry");
  });

  test("RED: a landed verdict parses off its whole line (the text), a sub-branch folding to its pet; other verdicts read none", () => {
    expect(landings().map((l) => [l.lane, l.sha, l.was])).toEqual([
      ["ferry", A.slice(0, 9), B.slice(0, 9)], ["oar", A.slice(0, 9), B.slice(0, 9)], ["sail", B.slice(0, 9), C.slice(0, 9)], ["keel", C.slice(0, 9), D.slice(0, 9)],
    ]);
  });

  test("RED: a crest resolves its lanes back along the was-chain, stopping at since= (exclusive)", () => {
    expect(crestLanes(landings(), A, C).lanes).toEqual(["ferry", "oar", "sail"]);
    expect(crestLanes(landings(), A.slice(0, 12), null).lanes).toEqual(["ferry", "oar", "sail", "keel"]);
    expect(crestLanes(landings(), B, null).lanes).toEqual(["sail", "keel"]);
    expect(crestLanes(landings(), A, A).lanes).toEqual([]);
    expect(crestLanes(landings(), "e".repeat(40), null).lanes).toEqual([]);
  });

  test("RED: a crest's chain never loops on a cycle the verdicts name", () => {
    const loop = [verdict("1", `landed spirit/x: FLOOR GATE LANDED ${A.slice(0, 9)} on develop (was ${B.slice(0, 9)})`), verdict("2", `landed spirit/y: FLOOR GATE LANDED ${B.slice(0, 9)} on develop (was ${A.slice(0, 9)})`)]
      .map((r) => landingOf(r.title, r.fields)!);
    expect(crestLanes(loop, A, null).lanes).toEqual(["x", "y"]);
  });

  test("RED: a lane holds its own traces and the entries its own hum marked; a neighbour whose name shares a prefix stays out", () => {
    const lanes = ["ferry"];
    const lane = { kind: "lane", lane: "ferry" } as const;
    expect(inScope(lane, lanes, `${root}stream/ferry-11111111-claim`, { stream: "ferry" })).toBe(true);
    expect(inScope(lane, lanes, `${root}stream/ferry-boat-11111111-claim`, { stream: "ferry-boat" })).toBe(false);
    expect(inScope(lane, lanes, `${root}seat/ferry/1`, {})).toBe(true);
    expect(inScope(lane, lanes, `${root}aftermath/ferry/note`, {})).toBe(true);
    expect(inScope(lane, lanes, `${root}aftermath/ferry-boat/note`, {})).toBe(false);
    expect(inScope(lane, lanes, `${root}aftermath-invitation/ferry`, {})).toBe(true);
    expect(inScope(lane, lanes, `${root}stream/oar-22222222-claim`, { stream: "oar", folded: "lar:///ha.ka.ba/shrine/spirit/ferry#/kulana" })).toBe(true);
    expect(inScope(lane, lanes, `${root}stream/oar-22222222-claim`, { stream: "oar", folded: "lar:///ha.ka.ba/shrine/spirit/ferry-boat#/kulana" })).toBe(false);
    // The work record receives the fold and never burns under a lane scope.
    expect(inScope(lane, lanes, `${root}forge/ferry`, {})).toBe(true);
    expect(inScope(lane, lanes, `${root}lane-head/ferry`, {})).toBe(true);
    expect(inScope(lane, lanes, `${root}forge/ferryboat`, {})).toBe(false);
  });

  test("RED: a crest holds each resolved lane's entries; a family holds its prefix alone", () => {
    const crest = { kind: "crest", sha: A, since: null } as const;
    expect(inScope(crest, ["ferry", "oar"], `${root}seat/oar/1`, {})).toBe(true);
    expect(inScope(crest, ["ferry", "oar"], `${root}seat/sail/1`, {})).toBe(false);
    const family = { kind: "family", prefix: `${root}cast/` } as const;
    expect(inScope(family, [], `${root}cast/2026-12-01-x`, {})).toBe(true);
    expect(inScope(family, [], `${root}stream/x`, {})).toBe(false);
  });
});
