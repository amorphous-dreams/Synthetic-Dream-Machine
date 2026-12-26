/**
 * THE LIBRARY BAG POURS FROM THE REALM (library-rests-as-a-realm): the library realm's bag folder
 * (`realms/library/bags/library/`) reads as a realm bag leaf whose canon bag names the library wiki's own canon
 * (`LIBRARY_BAG`), and the index carriers the library store writes rest inside that leaf — so what `lares library acquire`
 * lands pours into the library wiki's canon, with no working layer between. No other wiki stacks that bag.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";
import { LIBRARY_BAG, wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { bagLeavesOf, wikiLeavesOf } from "../src/wiki-leaves.js";
import { acquireIntoLibrary, libraryBagHome, libraryIndexPath } from "../src/library-store.js";

/** The scratch library realm stands as its own git history, as every house's does: git serves each body. */
function realmHistory(house: string): void {
  const dir = join(house, "realms", "library");
  mkdirSync(dir, { recursive: true });
  const env = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_"))), GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
  for (const args of [["init", "-q", "-b", "main"], ["config", "--local", "user.name", "library"], ["config", "--local", "user.email", "library@realm.invalid"]]) {
    execFileSync("git", ["-C", dir, ...args], { env });
  }
}

let house: string;
const saved = process.env["LAR_ROOT"];
beforeEach(() => { house = mkdtempSync(join(tmpdir(), "lar-library-rung-")); process.env["LAR_ROOT"] = house; realmHistory(house); });
afterEach(() => { if (saved === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = saved; rmSync(house, { recursive: true, force: true }); });

describe("the library realm's bag leaf feeds the library wiki's canon", () => {
  test("★ realms/library/bags/library reads as the library realm's bag leaf, its canon the library bag ★", () => {
    mkdirSync(libraryBagHome(), { recursive: true });
    const leaves = bagLeavesOf(house).map((l) => [l.owner, l.pet, l.slug, l.dir]);
    expect(leaves).toEqual([["realm", "library", "library", resolve(house, "realms/library/bags/library")]]);
    expect(wikiBagUri(leaves[0]![2] as string)).toBe(LIBRARY_BAG);
  });

  test("★ an acquired body's index carrier rests inside that leaf; the body's shelf reads as no wiki or bag leaf ★", () => {
    mkdirSync(join(house, "in"));
    writeFileSync(join(house, "in", "kumulipo-beckwith.mem"), "the chant", "utf8");
    acquireIntoLibrary(join(house, "in", "kumulipo-beckwith.mem"), { kind: "chants/kumulipo" });
    expect(resolve(libraryIndexPath("chants/kumulipo")).startsWith(resolve(house, "realms/library/bags/library") + "/")).toBe(true);
    expect(bagLeavesOf(house).map((l) => l.slug)).toEqual(["library"]);
    expect(wikiLeavesOf(house, "ahi").filter((l) => l.pet === "library")).toEqual([]);
  });
});
