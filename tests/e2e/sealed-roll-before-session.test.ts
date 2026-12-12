/**
 * e2e/sealed-roll-before-session — a removal roll that reaches the daemon island of a founder that dials no Nexus takes no
 * reading until the vessel's own chain stands at its place, and then finds no founding to roll: the founder's face bags rest
 * clear (cold-t2/blind.md H1: no chain, no reading).
 *
 * THE LAW IT READS. The seal narrows to custody (lar:///ha.ka.ba/lararium/mesh/sealed-store#/owed, "R1 overruled (operator,
 * 2026-11-28)": "every wiki content store, every face's bag, every device slot and every floor document rests clear in the
 * replica home"), so no face bag founds a content key and "a bag no key ever served owes no roll, and settles"
 * (sealed-store#/what-the-code-holds, the roll's subscription). The holder reads `unknown-bag` while no chain stands (the
 * roll comes again) and `bag-unfounded` once one does.
 *
 * THE STAND. A founds its hearth and a Nexus key; B lands A's fleet-join answer. A (the face's root holder) raises a
 * shadow over B's device on the face's fleet board. A's fold sets off its seat settler, which drives the daemon
 * island's `seat-duties` with no session call behind it.
 *
 *   R1 — A's island answers the roll: once its chain stands, each bag the scope reaches reads `bag-unfounded`; no founding
 *        rolls or fails a mint (none stands), and the settler marks no raise answered before the holder first reads
 *
 * The suite runs only in a STAGED target.
 */
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { readFileSync } from "node:fs";
import { openStagedJoinee, type StagedJoinee } from "../harness/instance.js";
import { mintStagedNexusKey } from "../harness/vessel-key.js";

const staged = process.env["LAR_TARGET"] !== "live";
let pair: StagedJoinee | null = null;
let kapae: { code: number; stdout: string; stderr: string } | null = null;

beforeAll(async () => {
  if (!staged) return;
  pair = await openStagedJoinee({ tag: "roll-before-session", riteA: async (_cli, rootA) => { await mintStagedNexusKey(rootA); } });
  if (!pair.B) throw new Error(`B never stood: ${pair.joinGate ?? ""}`);
  const request = JSON.parse(readFileSync(pair.fleet.request, "utf8")) as { atomKey?: string };
  if (!request.atomKey) throw new Error("the fleet-join request names no atom key");
  kapae = await pair.A.cli(["edge", "kapae", `device=${request.atomKey}`, "face=0", "json=true"]);
}, 600_000);

afterAll(async () => { await pair?.stop(); });

describe.runIf(staged)("a removal roll at a founder that dials no Nexus", () => {
  test("R1 — A's island answers the roll once its chain stands at its place: no face bag holds a founding, so none rolls, and no raise marks answered before the holder reads", async () => {
    expect(kapae?.code, `${kapae?.stdout}\n${kapae?.stderr}`).toBe(0);
    const lines = (): string[] => pair!.A.bootLog().split("\n");
    const reports = (): string[] => lines().filter((l) => l.includes("[daemon] content-key roll:"));
    // The wait COUNTS looks, never compares a clock: the roll comes again until the holder reads under a chain.
    const read = (seen: readonly string[]): boolean => seen.some((l) => /: bag-unfounded /.test(l));
    for (let look = 0; !read(reports()) && look < 240; look++) await new Promise((r) => setTimeout(r, 500));
    const seen = reports();
    process.stderr.write(`roll reports:\n  ${seen.join("\n  ")}\nseat lines:\n  ${lines().filter((l) => l.includes("[edge-seats]")).slice(-8).join("\n  ")}\n`);
    expect(seen.length, pair!.A.bootLog().slice(-3000)).toBeGreaterThan(0);
    // POSITIVE: the holder read under the chain and found the bag unfounded (a face bag rests clear: no key ever served it).
    expect(seen.filter((l) => /: bag-unfounded /.test(l)).length, seen.join("\n")).toBeGreaterThan(0);
    // No founding stands, so nothing rolls and no mint fails.
    expect(seen.filter((l) => /: (rolled|mint-failed|no-head-held) /.test(l)), seen.join("\n")).toEqual([]);
    // No raise reads answered ahead of the holder's first reading under a chain.
    const all = lines();
    const firstRead = all.findIndex((l) => l.includes("[daemon] content-key roll: bag-unfounded "));
    const marks = all.map((l, i) => [l, i] as const).filter(([l]) => /\[edge-seats\] settled on a fold: .*?\b([1-9]\d*) marked/.test(l));
    expect(marks.filter(([, i]) => i < firstRead).map(([l]) => l)).toEqual([]);
  }, 180_000);
});
