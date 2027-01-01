/**
 * LEAD RUNS: this suite stands a staged daemon and rests it once.
 * A CLAIM COMES DOWN AND RETURNS, read where a person reads it: in the crossroads wiki, over the public board, through the terminal.
 *
 *   D1  a published name's claim stands in the crossroads
 *   D2  `handle take-down` leaves the claim resting, with its last word; a second press moves nothing
 *   D3  the claim still rests after its key turned
 *   D4  the claim still rests after the house rested and woke
 *   D5  `handle put-back` shows it again, under the same id
 *   D6  a burned name reads ended, and no put-back returns it
 */
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { mkdirSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { awaitRendezvous, foundStagedHearth, openStaged, stageDir, type CliResult, type LarInstance } from "../harness/instance.js";

const DOOR = join(new URL("../..", import.meta.url).pathname, "tools/unlock-test-custody.mjs");
const CLAIMS = "$:/status/lares/crossroads/claims", WORD = "River-Stone";
const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`.trim();

describe.skipIf(process.env["LAR_TARGET"] === "live")("a claim taken down for now", () => {
  let lar: LarInstance, priorHome: string | undefined, nym = "";
  const act = async (...words: string[]): Promise<string> => { const r = await lar.cli(["handle", ...words]); expect(r.code, said(r)).toBe(0); return said(r); };
  /** What the crossroads wiki holds, as its own engine laid it. */
  const board = async (): Promise<string> => said(await lar.cli(["get", "title=lar://crossroads/", `filter=[prefix[${CLAIMS}]]`, "fields=board,waits-for,nym,word,last-word,stands,why", "json=true"]));
  const reads = (stands: string) => expect.poll(board, { timeout: 60_000 }).toMatch(new RegExp(`"stands":\\s*"${stands}"`));
  const wear = async (): Promise<void> => { const door = await import(DOOR) as { unlockTestCustody: (root: string, act?: string, face?: number) => Promise<Record<string, unknown> | null> }; expect((await door.unlockTestCustody(lar.root, "unlock", 0))?.["wears"]).toBe(0); };

  beforeAll(async () => {
    const root = mkdtempSync(join(stageDir(), "lares-claim-rests-"));
    priorHome = process.env["HOME"];
    process.env["HOME"] = join(root, "home");
    mkdirSync(process.env["HOME"], { recursive: true });
    lar = await openStaged({ root, tag: "claim-rests", found: async (cli, staged) => { await foundStagedHearth(cli, staged, "steward"); } });
    if (!(await awaitRendezvous(lar))) throw new Error(`the staged daemon bound no rendezvous:\n${lar.bootLog().slice(-800)}`);
    await wear();
  });
  afterAll(async () => { await lar?.stop(); if (priorHome === undefined) delete process.env["HOME"]; else process.env["HOME"] = priorHome; });

  test("D1 a published name's claim stands in the crossroads", async () => {
    await act("publish", WORD);
    await reads("stands");
    const now = await board();
    expect(now).toContain(WORD);
    nym = /"nym":\s*"([^"]+)"/.exec(now)?.[1] ?? "";
    expect(nym).not.toBe("");
  });

  test("D2 taken down, it rests with its last word, and a second press moves nothing", async () => {
    expect(await act("take-down")).toContain("came down");
    await reads("down");
    expect(await board()).toMatch(new RegExp(`"last-word":\\s*"${WORD}"`));
    expect(await act("take-down")).toContain("nothing moved");
  });

  test("D3 a turned key leaves it resting", async () => {
    await act("rotate");
    expect(await act("take-down"), "the fresh key carries the mark already").toContain("nothing moved");
    await reads("down");
  });

  test("D4 a rested house wakes with it still down", async () => {
    const { root, port } = lar;
    await lar.stopDaemonOnly();
    lar = await openStaged({ root, port, found: async () => {} });
    expect(await awaitRendezvous(lar)).toBe(true);
    await wear();
    await reads("down");
  });

  test("D5 put back, the same name shows again", async () => {
    expect(await act("put-back")).toContain("shows again");
    await reads("stands");
    expect(await board()).toContain(nym);
    expect(await act("put-back")).toContain("nothing moved");
  });

  test("D6 an ended name stays ended", async () => {
    await act("burn");
    await reads("burned");
    await lar.cli(["handle", "put-back"]);
    const after = await board();
    expect(after).toMatch(/"stands":\s*"burned"/);
    expect(after).not.toMatch(/"stands":\s*"stands"/);
  });
});
