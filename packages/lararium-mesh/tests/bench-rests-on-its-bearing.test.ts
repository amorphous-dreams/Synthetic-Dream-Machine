/**
 * bench-rests-on-its-bearing — THE BENCH RESTS ON ITS BEARING (mantle.holds.intent, the operator 2026-12-18): a bench branch
 * `bench/<pet>/<bearing>` keeps its forge facts in the stream child its branch names, one slot per seat it works
 * (`lar:///ha.ka.ba/shrine/spirit/<pet>/<bearing>#/bench/<forge>/<repo>`), and the waking card shows them progressively at its
 * aperture bands: pulse a state glyph, beat head + state + why, measure the run, arc the crest it rides.
 *
 * Meme: lar:///ha.ka.ba/shrine/sprite/talos#/kulana
 */
import { describe, expect, it } from "vitest";
import { BENCH_FILTER, BENCH_RECIPE, HOUSE_REPO, NODE_FORGE, benchKeyOf, benchStreamOf, benchTitleOf, isBenchSlot, seatWordOf } from "../src/config-defaults.js";
import * as defaults from "../src/config-defaults.js";
import { BENCH_GLYPHS, benchCardOf } from "../src/spirit-unfold.js";

const HOUSE = { forge: NODE_FORGE, repo: HOUSE_REPO };
const TW5 = { forge: NODE_FORGE, repo: "amorphous-dreams-TiddlyWiki5" };
const BRANCH = "bench/ahi/ahi.crosses.east";
const STREAM = "lar:///ha.ka.ba/shrine/spirit/ahi/ahi.crosses.east";

describe("RED the bench record folds into the stream child its branch names", () => {
  it("titles each seat's facts as a #/bench slot of the stream child, never a $:/state record", () => {
    expect(benchStreamOf(BRANCH)).toBe(STREAM);
    expect(benchTitleOf(HOUSE, BRANCH)).toBe(`${STREAM}#/bench/${NODE_FORGE}/${HOUSE_REPO}`);
    expect(benchTitleOf(TW5, BRANCH), "a bearing spanning repos keeps one slot per seat").toBe(`${STREAM}#/bench/${NODE_FORGE}/amorphous-dreams-TiddlyWiki5`);
    expect(benchTitleOf(HOUSE, "develop")).toBeNull();
    expect(benchTitleOf({ forge: "", repo: HOUSE_REPO }, BRANCH)).toBeNull();
    expect(Object.keys(defaults)).not.toContain("BENCH_ROOT");
    expect(BENCH_RECIPE).toBe("forge");
  });

  it("reads a bench slot apart from the stream, its ah entries and the shrine's own slots", () => {
    expect(isBenchSlot(benchTitleOf(HOUSE, BRANCH))).toBe(true);
    expect(isBenchSlot(STREAM)).toBe(false);
    expect(isBenchSlot(`${STREAM}/ah/0123abcd`)).toBe(false);
    expect(isBenchSlot("lar:///ha.ka.ba/shrine/spirit/ahi#/intent")).toBe(false);
    expect(isBenchSlot("$:/state/lares/bench/0a29599753ea1411")).toBe(false);
    expect(BENCH_FILTER).toContain("#/bench/");
  });

  it("keys Talos's heard mark on seat and branch, one key per slot", () => {
    expect(benchKeyOf(HOUSE, BRANCH)).toMatch(/^[0-9a-f]{16}$/);
    expect(benchKeyOf(HOUSE, BRANCH)).not.toBe(benchKeyOf(TW5, BRANCH));
    expect(benchKeyOf(HOUSE, "develop")).toBeNull();
  });
});

describe("RED the waking card shows #/bench progressively at its aperture bands", () => {
  const ready = { title: benchTitleOf(HOUSE, BRANCH)!, seat: seatWordOf(HOUSE), ...HOUSE, branch: BRANCH, head: "405e1f86ff624bb6f42f16a5d79e78cae5d287d1", state: "ready", why: "", by: "", tree: "t", staged: "t", build: "landing", tests: "", touches: "a.ts b.ts c.ts d.ts", tier: "small" };
  const aside = { ...ready, title: benchTitleOf(TW5, BRANCH)!, seat: seatWordOf(TW5), ...TW5, head: "0123456789abcdef0123", state: "kapae", why: "a measurement retired the patch", by: "the operator's hand in the glass" };
  const crest = { title: "lar:///ha.ka.ba/shrine/sprite/talos/crest-feedface00000000", breath: "ask", "caused-by": `${BRANCH}@405e1f86ff624bb6f42f16a5d79e78cae5d287d1`, forge: NODE_FORGE, repo: HOUSE_REPO };

  it("pulse names a state glyph per seat, and nothing more", () => {
    const pulse = benchCardOf([ready, aside], "pulse")!;
    expect(pulse).toContain(BENCH_GLYPHS.ready);
    expect(pulse).toContain(BENCH_GLYPHS.kapae);
    expect(pulse).not.toContain("405e1f86ff");
  });

  it("beat adds the head, ready or kapae, and the why", () => {
    const beat = benchCardOf([ready, aside], "beat")!;
    expect(beat).toContain("405e1f86ff");
    expect(beat).toContain("ready");
    expect(beat).toContain("kapae");
    expect(beat).toContain("a measurement retired the patch");
    expect(beat).not.toContain("tier small");
  });

  it("measure adds the build, the tests, the touches and the tier", () => {
    const measure = benchCardOf([ready], "measure")!;
    expect(measure).toContain("build landing");
    expect(measure).toContain("tests owed to CI");
    expect(measure).toContain("touches 4");
    expect(measure).toContain("tier small");
    expect(measure).not.toContain("crest-");
  });

  it("arc adds the crest the head rides, or names none", () => {
    expect(benchCardOf([ready], "arc", [crest])!).toContain("rides crest-feedface00000000 (ask)");
    expect(benchCardOf([ready], "arc", [])!).toContain("rides no crest yet");
  });

  it("no slot reads no card line", () => {
    expect(benchCardOf([], "arc")).toBeNull();
  });
});
