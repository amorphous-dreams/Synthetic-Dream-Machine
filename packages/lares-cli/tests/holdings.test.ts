/**
 * holdings — the discovered holdings map (`holdings.ts` discoverHoldings) and the lay's confirmation.
 *
 * The map DISCOVERS every dir under the bags dir, never hardcodes: files, dotted entries, and a missing bags dir all stay out;
 * order sorts stable; each holding carries its disk source and its `lar:///ha.ka.ba/bags/…` bag address. The lay (the mirrors
 * leg alone since the floor landed) refuses an unconfirmed apply out loud where no terminal stands to confirm it.
 */

import { describe, test, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { discoverHoldings } from "../src/holdings.js";
import { cmdLay } from "../src/commands/lay.js";
import type { ParsedArgs } from "../src/parse-args.js";

let root: string;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), "lares-holdings-")); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

describe("discoverHoldings — the discovered holdings map", () => {
  test("maps every dir, sorted, with source path + lar bag address", () => {
    for (const slug of ["lares", "elyncia", "sdm"]) mkdirSync(join(root, "bags", slug), { recursive: true });
    const holdings = discoverHoldings(join(root, "bags"));
    expect(holdings.map((h) => h.holding)).toEqual(["elyncia", "lares", "sdm"]);
    expect(holdings[0]).toEqual({ holding: "elyncia", source: join(root, "bags", "elyncia"), toBag: "lar:///ha.ka.ba/bags/elyncia" });
  });

  test("holds every dir; files and dotted entries stay out", () => {
    for (const slug of ["lares", "scratch", ".git"]) mkdirSync(join(root, "bags", slug), { recursive: true });
    writeFileSync(join(root, "bags", "note.md"), "not a holding\n");
    expect(discoverHoldings(join(root, "bags")).map((h) => h.holding)).toEqual(["lares", "scratch"]);
  });

  test("a missing bags/ answers the empty map (no throw)", () => {
    expect(discoverHoldings(join(root, "nope"))).toEqual([]);
  });
});

describe("the lay's confirmation", () => {
  test("an apply with no yes=true and no terminal refuses out loud, naming the cure", async () => {
    const ttys = [process.stdin.isTTY, process.stdout.isTTY];
    process.stdin.isTTY = false; process.stdout.isTTY = false;
    const errors: string[] = [], error = console.error;
    console.error = (...a: unknown[]) => { errors.push(a.join(" ")); };
    try {
      expect(await cmdLay({ command: "vessel", positional: ["lay"], options: {}, flags: { apply: true } } as ParsedArgs)).toBe(2);
      expect(errors.join("\n")).toContain("lares vessel lay apply=true yes=true");
    } finally { console.error = error; process.stdin.isTTY = ttys[0] as boolean; process.stdout.isTTY = ttys[1] as boolean; }
  });
});
