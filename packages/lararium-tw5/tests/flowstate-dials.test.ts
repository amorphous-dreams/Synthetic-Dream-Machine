/**
 * flowstate-dials — THE OPERATOR'S THREE DIALS (lar:///ha.ka.ba/memory/work/seat-depth, move 2): `reach` (arms at once),
 * `depth` (agents per arm) and `pace` (mana target, %/h), each an entry tiddler under `$:/config/lares/flowstate/dials/` in the
 * daemon-face wiki with an `auto` default. An entry reads `auto` where absent or blank; a bad entry throws naming itself.
 * RED-FIRST: written by seat-depth#1.
 */
import { describe, expect, test } from "vitest";
import { DIALS_ROOT, DIAL_NAMES, dialTitle, dialsOf, settleDials, type DialEntries } from "../src/flowstate-dials.js";

const entries = (m: Record<string, Record<string, string>>): DialEntries => ({ get: (t) => m[t] });

describe("the dial entries", () => {
  test("RED: each dial rides its own entry under the dials root", () => {
    expect(DIALS_ROOT).toBe("$:/config/lares/flowstate/dials");
    expect([...DIAL_NAMES]).toEqual(["reach", "depth", "pace"]);
    expect(dialTitle("depth")).toBe("$:/config/lares/flowstate/dials/depth");
  });
  test("RED: an absent or blank entry reads auto; a number reads as itself", () => {
    expect(dialsOf(entries({}))).toEqual({ reach: "auto", depth: "auto", pace: "auto" });
    expect(dialsOf(entries({ [dialTitle("reach")]: { value: "4" }, [dialTitle("depth")]: { value: " " }, [dialTitle("pace")]: { value: "12.5" } }))).toEqual({ reach: 4, depth: "auto", pace: 12.5 });
  });
  test("RED: a bad entry throws naming its dial", () => {
    expect(() => dialsOf(entries({ [dialTitle("reach")]: { value: "0" } }))).toThrow(/reach/);
    expect(() => dialsOf(entries({ [dialTitle("depth")]: { value: "17" } }))).toThrow(/depth/);
    expect(() => dialsOf(entries({ [dialTitle("pace")]: { value: "-1" } }))).toThrow(/pace/);
    expect(() => dialsOf(entries({ [dialTitle("reach")]: { value: "two" } }))).toThrow(/reach/);
    expect(() => dialsOf(entries({ [dialTitle("depth")]: { value: "1.5" } }))).toThrow(/depth/);
  });
  test("RED: auto settles to the house's defaults, pace to the even-spend rate the ledger names (or null where it names none)", () => {
    expect(settleDials({ reach: "auto", depth: "auto", pace: "auto" }, { evenPace: 0.6 })).toEqual({ reach: 2, depth: 1, pace: 0.6 });
    expect(settleDials({ reach: "auto", depth: "auto", pace: "auto" }, {})).toEqual({ reach: 2, depth: 1, pace: null });
    expect(settleDials({ reach: 4, depth: 3, pace: 9 }, { evenPace: 0.6 })).toEqual({ reach: 4, depth: 3, pace: 9 });
  });
});
