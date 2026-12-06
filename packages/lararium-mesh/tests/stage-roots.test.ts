/**
 * stage-roots — the one place that names the memory stage's roots (era-sever, operator ruling 2026-12-05:
 * `kahua` names a layer, never a title path). New writes land under `memory/`; the old era keeps its titles and reads on.
 */
import { describe, expect, test } from "vitest";
import {
  FORGE_BRANCH, OLD_STAGE_ROOT, OLD_WORK_CLASS, STAGE_READ_ROOTS, STAGE_ROOT, getStaged, isStageTitle, oldTwinOf, stagePathOf, stagePrefixFilter,
  stageRootOf, stageTitleOf, stageTitlesOf, stageView, startsWithStage, titlesStaged,
} from "../src/stage-roots.js";
import { MEMORY_PREFIX } from "../src/spirit-shrine/words.js";
import { compactionTitle, isCarry, residueOf, residueTitle } from "../src/spirit-shrine/digests.js";
import { residueFilter } from "../src/spirit-shrine/burn-card.js";
import { carryFilter } from "../src/spirit-shrine/om-card.js";

describe("the stage roots", () => {
  test("RED: writes name the new root, reads scan both, and the forge branch stands under the new root", () => {
    expect(STAGE_ROOT).toBe("lar:///ha.ka.ba/memory/");
    expect(OLD_STAGE_ROOT).toBe("lar:///ha.ka.ba/kahua/memory/");
    expect(STAGE_READ_ROOTS).toEqual([STAGE_ROOT, OLD_STAGE_ROOT]);
    expect(FORGE_BRANCH).toBe("lar:///ha.ka.ba/memory/forge/");
    expect(OLD_WORK_CLASS).toBe("lar:///ha.ka.ba/kahua/memory/work/");
    expect(stageTitleOf("stream/x")).toBe("lar:///ha.ka.ba/memory/stream/x");
  });

  test("a title reads its root, its path and its class under either root, and nothing outside the stage", () => {
    expect(stageRootOf("lar:///ha.ka.ba/memory/seat/a/1")).toBe(STAGE_ROOT);
    expect(stageRootOf("lar:///ha.ka.ba/kahua/memory/seat/a/1")).toBe(OLD_STAGE_ROOT);
    expect(stageRootOf("lar:///ha.ka.ba/lares/api/x")).toBeNull();
    expect(stagePathOf("lar:///ha.ka.ba/kahua/memory/seat/a/1")).toBe("seat/a/1");
    expect(isStageTitle("lar:///ha.ka.ba/memory/x")).toBe(true);
    expect(startsWithStage("lar:///ha.ka.ba/kahua/memory/stream/a-1", "stream/")).toBe(true);
    expect(startsWithStage("lar:///ha.ka.ba/memory/stream/a-1", "seat/")).toBe(false);
    expect(stageTitlesOf("seat/a")).toEqual(["lar:///ha.ka.ba/memory/seat/a", "lar:///ha.ka.ba/kahua/memory/seat/a"]);
    expect(stagePrefixFilter("stream/")).toBe("[prefix[lar:///ha.ka.ba/memory/stream/]] [prefix[lar:///ha.ka.ba/kahua/memory/stream/]]");
  });

  test("RED: a reader finds a record the old era holds, and prefers the new root where both stand", () => {
    const store = new Map<string, string>([["lar:///ha.ka.ba/kahua/memory/state/course", "old"]]);
    expect(getStaged((t) => store.get(t), "state/course")).toBe("old");
    store.set("lar:///ha.ka.ba/memory/state/course", "new");
    expect(getStaged((t) => store.get(t), "state/course")).toBe("new");
    const titles = (prefix: string): string[] => [...store.keys()].filter((t) => t.startsWith(prefix));
    expect(titlesStaged(titles, "state/")).toEqual(["lar:///ha.ka.ba/memory/state/course", "lar:///ha.ka.ba/kahua/memory/state/course"]);
  });

  test("the dual view answers a new-root title from the old era, lists both roots, and writes only where named", () => {
    const store = new Map<string, Record<string, string>>([["lar:///ha.ka.ba/kahua/memory/lane-head/a", { about: "x" }]]);
    const wiki = {
      get: (t: string) => store.get(t),
      titles: (prefix: string) => [...store.keys()].filter((t) => t.startsWith(prefix)),
      put: (t: string, f: Record<string, string>) => { store.set(t, f); },
    };
    const view = stageView(wiki);
    expect(view.get("lar:///ha.ka.ba/memory/lane-head/a")).toEqual({ about: "x" });
    expect(view.titles("lar:///ha.ka.ba/memory/lane-head/")).toEqual(["lar:///ha.ka.ba/kahua/memory/lane-head/a"]);
    view.put("lar:///ha.ka.ba/memory/lane-head/b", { about: "y" });
    expect([...store.keys()].sort()).toEqual(["lar:///ha.ka.ba/kahua/memory/lane-head/a", "lar:///ha.ka.ba/memory/lane-head/b"]);
    expect(oldTwinOf("lar:///ha.ka.ba/memory/x")).toBe("lar:///ha.ka.ba/kahua/memory/x");
    expect(oldTwinOf("lar:///ha.ka.ba/kahua/memory/x")).toBeNull();
  });
});

describe("the shrine's residue", () => {
  test("RED: a new carry and handback land under memory/, and the residue readers still find the old era's", () => {
    expect(MEMORY_PREFIX).toBe(STAGE_ROOT);
    const fresh = compactionTitle("lares-alpha", "a".repeat(64));
    const handback = residueTitle("lares-alpha", "b".repeat(64));
    expect(fresh.startsWith("lar:///ha.ka.ba/memory/")).toBe(true);
    expect(handback.startsWith("lar:///ha.ka.ba/memory/")).toBe(true);
    const old = [fresh.replace(STAGE_ROOT, OLD_STAGE_ROOT), handback.replace(STAGE_ROOT, OLD_STAGE_ROOT), "lar:///ha.ka.ba/kahua/memory/stream/lares-alpha-00001-0a0a0a0a-x"];
    const all = [fresh, handback, ...old, "lar:///ha.ka.ba/memory/stream/other-00001-0a0a0a0a-x"];
    expect(residueOf("lares-alpha", all).sort()).toEqual([fresh, handback, ...old].sort());
    expect(isCarry(old[0]!)).toBe(true);
    expect(isCarry(fresh)).toBe(true);
    expect(residueFilter(["lares-alpha"])).toContain("[prefix[lar:///ha.ka.ba/kahua/memory/stream/lares-alpha-]]");
    expect(residueFilter(["lares-alpha"])).toContain("[prefix[lar:///ha.ka.ba/memory/stream/lares-alpha-]]");
    expect(carryFilter(["lares-alpha"])).toContain("lar:///ha.ka.ba/kahua/memory/");
    expect(carryFilter(["lares-alpha"])).toContain("lar:///ha.ka.ba/memory/");
  });
});
