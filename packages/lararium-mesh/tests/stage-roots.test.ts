/**
 * stage-roots — the one place that names the memory stage's root (era-sever, operator ruling 2026-12-05:
 * `kahua` names a layer, never a title path; "it's all tiddlywiki, no back compat needed").
 */
import { describe, expect, test } from "vitest";
import { FORGE_BRANCH, STAGE_ROOT, isStageTitle, stagePathOf, stageTitleOf } from "../src/stage-roots.js";
import { MEMORY_PREFIX, sideOf } from "../src/spirit-shrine/words.js";
import { compactionTitle, isCarry, residueOf, residueTitle } from "../src/spirit-shrine/digests.js";
import { offeringOf } from "../src/spirit-shrine/offers-echoes-mandate.js";
import { residueFilter } from "../src/spirit-shrine/burn-card.js";
import { carryFilter } from "../src/spirit-shrine/om-card.js";
import { lanesOf, mandateOf, summonsOf } from "../src/spirit-summons.js";

describe("the stage root", () => {
  test("RED: one root names every stage title, and the forge branch stands under it", () => {
    expect(STAGE_ROOT).toBe("lar:///ha.ka.ba/memory/");
    expect(FORGE_BRANCH).toBe("lar:///ha.ka.ba/memory/forge/");
    expect(stageTitleOf("stream/x")).toBe("lar:///ha.ka.ba/memory/stream/x");
    expect(stagePathOf("lar:///ha.ka.ba/memory/seat/a/1")).toBe("seat/a/1");
    expect(isStageTitle("lar:///ha.ka.ba/memory/x")).toBe(true);
  });

  test("a title under the old layer's prefix reads as no stage title: a plain tiddler any filter reaches by prefix", () => {
    expect(isStageTitle("lar:///ha.ka.ba/kahua/memory/seat/a/1")).toBe(false);
    expect(stagePathOf("lar:///ha.ka.ba/kahua/memory/seat/a/1")).toBeNull();
    expect(isStageTitle("lar:///ha.ka.ba/lares/api/x")).toBe(false);
  });
});

describe("the shrine's records", () => {
  test("RED: every shrine-adjacent title derives from the one root", () => {
    expect(MEMORY_PREFIX).toBe(STAGE_ROOT);
    const titles = [
      compactionTitle("lares-alpha", "a".repeat(64)), residueTitle("lares-alpha", "b".repeat(64)), sideOf("lares-alpha"), offeringOf("lares-alpha"),
      mandateOf("c".repeat(64)), summonsOf("c".repeat(64)), lanesOf({ pet: "lares-alpha", instance: "00001" }),
    ];
    for (const title of titles) expect(title.startsWith(STAGE_ROOT), title).toBe(true);
  });

  test("the residue readers scan the one root", () => {
    const fresh = compactionTitle("lares-alpha", "a".repeat(64));
    const handback = residueTitle("lares-alpha", "b".repeat(64));
    const stream = `${STAGE_ROOT}stream/lares-alpha-00001-0a0a0a0a-x`;
    const all = [fresh, handback, stream, `${STAGE_ROOT}stream/other-00001-0a0a0a0a-x`, "lar:///ha.ka.ba/kahua/memory/stream/lares-alpha-00001-0a0a0a0a-x"];
    expect(residueOf("lares-alpha", all).sort()).toEqual([fresh, handback, stream].sort());
    expect(isCarry(fresh)).toBe(true);
    expect(residueFilter(["lares-alpha"])).toContain(`[prefix[${STAGE_ROOT}stream/lares-alpha-]]`);
    expect(carryFilter(["lares-alpha"])).toContain(STAGE_ROOT);
    expect(`${residueFilter(["lares-alpha"])} ${carryFilter(["lares-alpha"])}`).not.toContain("kahua");
  });
});
