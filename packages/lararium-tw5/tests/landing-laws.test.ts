import { describe, expect, test } from "vitest";
import { GENERATED, MERGE_CONFIG, genesisPlanOf, isGenerated, stageStepsOf } from "../src/landing-laws.js";

describe("the landing laws' pure decision core", () => {
  test("isGenerated: genesis, the plugin packs and the mesh memes read build-written; source reads not", () => {
    expect(GENERATED.length).toBeGreaterThan(0);
    for (const p of ["genesis/cas/abc", "genesis/unbaked.json", "packages/lararium-tw5/plugins/lares-lararium.json", "bags/lararium/ha.ka.ba/lararium/mesh/x.mem"]) expect(isGenerated(p), p).toBe(true);
    for (const p of ["packages/lares-cli/src/x.ts", "tools/door.mjs"]) expect(isGenerated(p), p).toBe(false);
  });
  test("MERGE_CONFIG names merge.renames=false", () => expect([...MERGE_CONFIG]).toEqual(["-c", "merge.renames=false"]));
  test("genesisPlanOf: genesis conflicts ride one checkout of the side's tree; the rest comes back; none, no steps", () => {
    expect(genesisPlanOf(["genesis/a", "tools/x"], "HEAD")).toEqual({ steps: [["checkout", "HEAD", "--", "genesis"], ["add", "-A", "genesis"]], rest: ["tools/x"] });
    expect(genesisPlanOf(["tools/x"], "HEAD")).toEqual({ steps: [], rest: ["tools/x"] });
  });
  test("stageStepsOf: stage 3 takes theirs, else stage 2 takes ours, else the path leaves", () => {
    expect(stageStepsOf("f", { has3: true, has2: true })).toEqual([["checkout", "--theirs", "--", "f"], ["add", "--", "f"]]);
    expect(stageStepsOf("f", { has3: false, has2: true })).toEqual([["checkout", "--ours", "--", "f"], ["add", "--", "f"]]);
    expect(stageStepsOf("f", { has3: false, has2: false })).toEqual([["rm", "-q", "--", "f"]]);
  });
});
