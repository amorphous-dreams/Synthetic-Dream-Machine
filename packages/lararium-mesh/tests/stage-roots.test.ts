/**
 * stage-roots — the one place that names the memory stage's root (era-sever, operator ruling 2026-12-05:
 * `kahua` names a layer, never a title path; "it's all tiddlywiki, no back compat needed").
 */
import { describe, expect, test } from "vitest";
import { FORGE_BRANCH, STAGE_ROOT, isStageTitle, stagePathOf, stageTitleOf } from "../src/stage-roots.js";
import { MEMORY_PREFIX } from "../src/spirit-shrine/words.js";
import { compactionTitle, isCarry, residueOf, residueTitle } from "../src/spirit-shrine/digests.js";
import { residueFilter } from "../src/spirit-shrine/burn-card.js";
import { carryFilter } from "../src/spirit-shrine/om-card.js";

describe("the stage root", () => {
  test("RED: one root names every stage title, and the forge branch stands under it", () => {
    expect(STAGE_ROOT).toBe("lar:///ha.ka.ba/memory/");
    expect(FORGE_BRANCH).toBe("lar:///ha.ka.ba/memory/forge/");
    expect(stageTitleOf("stream/x")).toBe("lar:///ha.ka.ba/memory/stream/x");
    expect(stagePathOf("lar:///ha.ka.ba/memory/seat/a/1")).toBe("seat/a/1");
    expect(isStageTitle("lar:///ha.ka.ba/memory/x")).toBe(true);
  });

  test("a title whose memory segment nests below another branch reads as no stage title: the root alone decides", () => {
    expect(isStageTitle("lar:///ha.ka.ba/lares/memory/seat/a/1")).toBe(false);
    expect(stagePathOf("lar:///ha.ka.ba/lares/memory/seat/a/1")).toBeNull();
    expect(isStageTitle("lar:///ha.ka.ba/lares/api/x")).toBe(false);
  });
});

describe("the shrine's records", () => {
  test("RED: every shrine-adjacent title derives from the one root", () => {
    expect(MEMORY_PREFIX).toBe(STAGE_ROOT);
    const titles = [
      compactionTitle("lares-alpha", "a".repeat(64)), residueTitle("lares-alpha", "b".repeat(64)),
    ];
    for (const title of titles) expect(title.startsWith(STAGE_ROOT), title).toBe(true);
  });

  test("the residue readers scan the one root", () => {
    const fresh = compactionTitle("lares-alpha", "a".repeat(64));
    const returned = residueTitle("lares-alpha", "b".repeat(64));
    const stream = `${STAGE_ROOT}stream/lares-alpha-00001-0a0a0a0a-x`;
    const all = [fresh, returned, stream, `${STAGE_ROOT}stream/other-00001-0a0a0a0a-x`, "lar:///ha.ka.ba/lares/memory/stream/lares-alpha-00001-0a0a0a0a-x"];
    expect(residueOf("lares-alpha", all).sort()).toEqual([fresh, returned, stream].sort());
    expect(isCarry(fresh)).toBe(true);
    expect(residueFilter(["lares-alpha"])).toContain(`[prefix[${STAGE_ROOT}stream/lares-alpha-]]`);
    expect(carryFilter(["lares-alpha"])).toContain(STAGE_ROOT);
    const prefixes = [...`${residueFilter(["lares-alpha"])} ${carryFilter(["lares-alpha"])}`.matchAll(/\[prefix\[([^\]]*)\]\]/g)].map((m) => m[1] ?? "");
    expect(prefixes.length).toBeGreaterThan(0);
    for (const prefix of prefixes) expect(prefix.startsWith(STAGE_ROOT), prefix).toBe(true);
  });
});
