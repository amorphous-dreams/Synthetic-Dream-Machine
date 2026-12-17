/**
 * THE LIBRARY RUNG POURS FROM THE REALM (library-rests-as-a-realm, L1b): the library realm's bag folder
 * (`realms/library/bags/library/`) reads as a realm bag leaf whose canon bag names the rung every recipe stacks
 * (`LIBRARY_BAG`), and the index carriers the library store writes rest inside that leaf — so what `lares library acquire`
 * lands pours into the bag a cast's stack reads, with no working layer between.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { LIBRARY_BAG, wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { bagLeavesOf, wikiLeavesOf } from "../src/wiki-leaves.js";
import { acquireIntoLibrary, libraryBagHome, libraryIndexPath } from "../src/library-store.js";

let house: string;
const saved = process.env["LAR_ROOT"];
beforeEach(() => { house = mkdtempSync(join(tmpdir(), "lar-library-rung-")); process.env["LAR_ROOT"] = house; });
afterEach(() => { if (saved === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = saved; rmSync(house, { recursive: true, force: true }); });

describe("the library realm's bag leaf feeds the rung", () => {
  test("★ realms/library/bags/library reads as the library realm's bag leaf, its canon the rung's bag ★", () => {
    mkdirSync(libraryBagHome(), { recursive: true });
    const leaves = bagLeavesOf(house).map((l) => [l.owner, l.pet, l.slug, l.dir]);
    expect(leaves).toEqual([["realm", "library", "library", resolve(house, "realms/library/bags/library")]]);
    expect(wikiBagUri(leaves[0]![2] as string)).toBe(LIBRARY_BAG);
  });

  test("★ an acquired body's index carrier rests inside that leaf; the body's shelf reads as no wiki or bag leaf ★", () => {
    mkdirSync(join(house, "in"));
    writeFileSync(join(house, "in", "kumulipo-beckwith.mem"), "the chant", "utf8");
    acquireIntoLibrary(join(house, "in", "kumulipo-beckwith.mem"), { kind: "kumulipo" });
    expect(resolve(libraryIndexPath("kumulipo")).startsWith(resolve(house, "realms/library/bags/library") + "/")).toBe(true);
    expect(bagLeavesOf(house).map((l) => l.slug)).toEqual(["library"]);
    expect(wikiLeavesOf(house, "ahi").filter((l) => l.pet === "library")).toEqual([]);
  });
});
