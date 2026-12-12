/**
 * boot-banner — a process's first composition prints every address line; a later composition of the same process prints
 * only the lines whose value moved and ONE fold line that names the composition, the process and the lines it folded.
 *
 * CONTROL: a line whose value moved between compositions prints in full and stays out of the fold line.
 */

import { describe, expect, test } from "vitest";

import { bannerMemo, foldedBanner, type BannerLine } from "../src/boot-banner.js";

const floorLines: BannerLine[] = [["catalog:   ", "automerge:cat"], ["floor:     ", "automerge:ora"], ["daemon:    ", "automerge:dae"]];
const hearthLines: BannerLine[] = [["catalog:  ", "automerge:cat"], ["floor:    ", "automerge:ora"], ["lararium: ", "automerge:lar"], ["daemon:   ", "automerge:dae"]];

describe("the floor banner folds at a later composition", () => {
  test("the first composition prints every line as it stands, and no fold line", () => {
    expect(foldedBanner(bannerMemo(), "[herm]", floorLines, 7)).toEqual([
      "[herm] catalog:   automerge:cat",
      "[herm] floor:     automerge:ora",
      "[herm] daemon:    automerge:dae",
    ]);
  });

  test("the second composition prints the line the first never named and folds the three it repeats into one line", () => {
    const memo = bannerMemo();
    foldedBanner(memo, "[herm]", floorLines, 7);
    expect(foldedBanner(memo, "[lararium]", hearthLines, 7)).toEqual([
      "[lararium] lararium: automerge:lar",
      "[lararium] composition 2 of pid 7: a custody unlock, a lock or a mount's close stood a fresh composition over the same store, so its pid and phase lines print again; catalog, floor, daemon read as an earlier composition printed them",
    ]);
  });

  test("CONTROL: a line whose value moved prints in full and stays out of the fold", () => {
    const memo = bannerMemo();
    foldedBanner(memo, "[herm]", floorLines, 7);
    const lines = foldedBanner(memo, "[lararium]", [["catalog:  ", "automerge:cat"], ["floor:    ", "automerge:moved"], ["daemon:   ", "automerge:dae"]], 7);
    expect(lines[0]).toBe("[lararium] floor:    automerge:moved");
    expect(lines[1]).toMatch(/composition 2 of pid 7: .*; catalog, daemon read as an earlier composition printed them$/);
    // A third composition folds against the values the second printed.
    expect(foldedBanner(memo, "[herm]", [["floor:     ", "automerge:moved"]], 7)).toEqual([
      expect.stringMatching(/^\[herm\] composition 3 of pid 7: .*; floor read as an earlier composition printed them$/),
    ]);
  });

  test("a composition whose every line moved says so in its one line", () => {
    const memo = bannerMemo();
    foldedBanner(memo, "[herm]", floorLines, 7);
    expect(foldedBanner(memo, "[herm]", [["catalog:   ", "automerge:other"]], 7).at(-1)).toMatch(/; every address line moved and prints above$/);
  });

  test("the fold line names no boot milestone and ends no pid line", () => {
    const memo = bannerMemo();
    foldedBanner(memo, "[herm]", floorLines, 7);
    const fold = foldedBanner(memo, "[lararium]", hearthLines, 7).at(-1)!;
    // The two readings the store door takes off a boot log (`stand-socket-wait` MILESTONE_LINE, `store-door` standBootLog).
    expect(fold).not.toMatch(/\bphase → ([a-z0-9-]+)\s*$/);
    expect(fold).not.toMatch(/\bboot pid (\d+)\s*$/);
  });
});
