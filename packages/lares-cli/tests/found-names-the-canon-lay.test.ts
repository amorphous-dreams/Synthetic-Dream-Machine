/**
 * A FRESH HOUSE SERVES ITS CANON OFF THE FLOOR SNAPSHOT until a lay writes live canon, so `lares wear 0 pour=true` refuses
 * `param-unknown` where the floor's `face.mount.wears` predates `pour`. The founding names the lay that cures it, ahead of the pour.
 */
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/commands/found.ts", import.meta.url), "utf8");

describe("found names the canon lay before the first pour", () => {
  test("the envelope names the lay road", () => {
    expect(src).toMatch(/canon: \{ laid: false, at: "after-unlock", reads: "lares vessel lay canon=true" \},\n\s+pour: \{ poured: false/);
  });
  test("the human lines name the lay before the pour", () => {
    const lay = src.indexOf("`lares vessel lay canon=true` lays the checkout's canon");
    const pour = src.indexOf("its pour:     nothing poured yet");
    expect(lay).toBeGreaterThan(0);
    expect(lay).toBeLessThan(pour);
  });
});
