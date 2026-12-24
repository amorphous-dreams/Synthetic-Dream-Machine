/**
 * holdings — the discovered holdings map (`holdings.ts` discoverHoldings).
 *
 * The map DISCOVERS every dir under the bags dir, never hardcodes: files, dotted entries, and a missing bags dir all stay out;
 * order sorts stable; each holding carries its disk source and its `lar:///ha.ka.ba/bags/…` bag address.
 */

import { describe, test, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { discoverHoldings } from "../src/holdings.js";

let root: string;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), "lares-holdings-")); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

describe("discoverHoldings — the discovered holdings map", () => {
  test("maps every dir, sorted, with source path + lar bag address", () => {
    for (const slug of ["lararium", "elyncia", "sdm"]) mkdirSync(join(root, "bags", slug), { recursive: true });
    const holdings = discoverHoldings(join(root, "bags"));
    expect(holdings.map((h) => h.holding)).toEqual(["elyncia", "lararium", "sdm"]);
    expect(holdings[0]).toEqual({ holding: "elyncia", source: join(root, "bags", "elyncia"), toBag: "lar:///ha.ka.ba/bags/elyncia" });
  });

  test("holds every dir; files and dotted entries stay out", () => {
    for (const slug of ["lararium", "scratch", ".git"]) mkdirSync(join(root, "bags", slug), { recursive: true });
    writeFileSync(join(root, "bags", "note.md"), "not a holding\n");
    expect(discoverHoldings(join(root, "bags")).map((h) => h.holding)).toEqual(["lararium", "scratch"]);
  });

  test("a missing bags/ answers the empty map (no throw)", () => {
    expect(discoverHoldings(join(root, "nope"))).toEqual([]);
  });
});
