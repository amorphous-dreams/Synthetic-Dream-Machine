/**
 * forwarders-burned — no tracked file names the former affordance seat: every carrier answers at its bearing alone
 * (`lar:///<t1.t2.t3>`), and the forwarders that once stood at the old titles burned (operator, 2026-12-04, on
 * lar:///ha.ka.ba/kahua/memory/work/forwarders-burn). The work record and git history keep the name; the tree holds none.
 *
 * The needle rides in parts, so this file never names what it forbids.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/affordance
 */
import { describe, test, expect } from "vitest";
import { execFileSync } from "node:child_process";

const REPO = new URL("../../..", import.meta.url).pathname;
const FORMER = ["lar:///ha.ka.ba/lares/", "af", "ford/"].join("");
const trackedHolding = (needle: string): string[] => {
  try {
    return execFileSync("git", ["grep", "-l", "-F", "-e", needle], { cwd: REPO, encoding: "utf8", maxBuffer: 1 << 26 }).split("\n").filter(Boolean);
  } catch (e) {
    if ((e as { status?: number }).status === 1) return [];
    throw e;
  }
};

describe("the forwarders burned", () => {
  test("CONTROL: the tracked-tree search finds a name that stands (the API root)", () => {
    expect(trackedHolding("lar:///ha.ka.ba/lares/api").length).toBeGreaterThan(0);
  });

  test("no tracked file names the former affordance seat", () => {
    expect(trackedHolding(FORMER)).toEqual([]);
  });
});
