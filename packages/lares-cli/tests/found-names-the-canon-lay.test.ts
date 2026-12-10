/**
 * A FRESH HOUSE SERVES ITS CANON OFF THE FLOOR SNAPSHOT until a lay writes live canon, so `lares wear 0 pour=true` refuses
 * `param-unknown` where the floor's `face.mount.wears` predates `pour`. The founding names the lay that cures it, ahead of the pour,
 * and names the one road (founding-runbook#/found) in its order: up, the canon lay, the faces, the pour, the census. The disk
 * declares each realm wiki and face wiki, so the pour mints them and the road carries no `wiki init` (operator ruling 2026-12-09).
 */
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { FOUNDING_ROAD } from "../src/commands/found.js";

const src = readFileSync(new URL("../src/commands/found.ts", import.meta.url), "utf8");

describe("found names the canon lay before the first pour", () => {
  test("the envelope names the lay road", () => {
    expect(src).toMatch(/canon: \{ laid: false, at: "after-unlock", reads: "lares vessel lay canon=true" \},\n\s+pour: \{ poured: false/);
  });
  test("the human lines name the lay before the pour", () => {
    const lay = src.indexOf("`lares vessel lay canon=true` lays the checkout's canon");
    const pour = src.indexOf("its pour:     ");
    expect(lay).toBeGreaterThan(0);
    expect(lay).toBeLessThan(pour);
  });
});

describe("found names the one road in its order", () => {
  test("up, the canon lay, the new faces, face 0's pour, the census", () => {
    expect(FOUNDING_ROAD).toEqual([
      "lares up",
      "lares vessel lay canon=true",
      "lares persona new <N> name=<pet>",
      "lares wear 0 pour=true",
      "lares vessel census",
    ]);
  });
  test("the envelope carries the road, and the human lines walk it in the same order", () => {
    expect(src).toMatch(/road: FOUNDING_ROAD,/);
    const at = ["stand it:     `lares up`", "`lares vessel lay canon=true`", "`lares persona new <N> name=<pet>`", "its pour:     \\`lares wear 0 pour=true\\`"].map((s) => src.indexOf(s, src.indexOf("persona zero  \"${name}\"")));
    for (const i of at) expect(i).toBeGreaterThan(0);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(src).not.toContain("stand it:     lares vessel stand");
    expect(src).not.toContain("`lares wiki init <slug>` mints each realm leaf");
  });
});
