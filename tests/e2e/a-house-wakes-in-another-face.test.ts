/**
 * LEAD RUNS: this suite stands a staged daemon with two faces over a checkout of its own.
 * e2e/a-house-wakes-in-another-face — A HOUSE THAT FOLLOWS A CHECKOUT RESTARTS, AND ITS SECOND FACE WAKES IT WHILE THE STEWARD STAYS LOCKED
 * (lar:///ha.ka.ba/lares/docs/pono/w26-floor-lane#/the-slices).
 *
 * The household reads its canon for every face it wears. The steward's key names that canon, and a face that wakes alone never holds it, so
 * the hearth's kept registrations name the documents instead (`keptCanon`). The harness's stock door lights every face at once; this walk
 * sends the frame a person's own unlock of one face sends. SKIPS LOUDLY when the built CLI or vessel stands absent. Staged only.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { awaitRendezvous, foundStagedHearth, openStaged, stageDir, type LarInstance } from "../harness/instance.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const CLI_BIN = join(REPO_ROOT, "packages/lares-cli/dist/src/bin/lares.js");
const NODE_DIST = join(REPO_ROOT, "packages/lararium-node/dist/src/index.js");
const gaps = [CLI_BIN, NODE_DIST].filter((p) => !existsSync(p)).map((p) => `built ${p} (pnpm build)`);
if (process.env["LAR_TARGET"] === "live") gaps.push("a STAGED target: this walk writes, and never writes to a live hearth");
if (gaps.length > 0) console.error(`a-house-wakes-in-another-face: SKIPPED, missing ${gaps.join("; ")}`);

type Answer = Record<string, unknown> | null;
let lar: LarInstance, checkout: string, frame: (root: string, frame: unknown) => Promise<Answer>;
const prior: Record<string, string | undefined> = {};
const TITLE = `lar:///ha.ka.ba/probe/woke-alone-${process.pid}`;

describe.skipIf(gaps.length > 0)("a house over a checkout wakes in its second face", () => {
  beforeAll(async () => {
    checkout = mkdtempSync(join(stageDir(), "lares-staged-checkout-"));
    mkdirSync(join(checkout, "bags"));
    writeFileSync(join(checkout, "pnpm-workspace.yaml"), "packages: []\n");
    for (const bag of ["lararium", "crossroads"]) cpSync(join(REPO_ROOT, "bags", bag), join(checkout, "bags", bag), { recursive: true });
    // The household cuts its floor from what git tracks there.
    for (const args of [["init", "-q"], ["add", "-A"], ["-c", "user.name=walk", "-c", "user.email=walk@localhost", "commit", "-q", "--no-gpg-sign", "-m", "canon"]]) execFileSync("git", args, { cwd: checkout });
    prior["LAR_BAGS"] = process.env["LAR_BAGS"];
    process.env["LAR_BAGS"] = join(checkout, "bags");
    ({ sendCustodyFrame: frame } = await import(join(REPO_ROOT, "tools/unlock-test-custody.mjs")) as { sendCustodyFrame: typeof frame });
    lar = await openStaged({ tag: "wakes", found: async (cli, root) => { await foundStagedHearth(cli, root, "steward", ["engineer"]); } });
    if (!(await awaitRendezvous(lar))) throw new Error(`the daemon bound no rendezvous:\n${lar.bootLog().slice(-800)}`);
  }, 900_000);
  afterAll(async () => {
    try { await lar?.stop(); } finally {
      if (prior["LAR_BAGS"] === undefined) delete process.env["LAR_BAGS"]; else process.env["LAR_BAGS"] = prior["LAR_BAGS"];
      if (checkout) rmSync(checkout, { recursive: true, force: true });
    }
  }, 120_000);

  test("RED: after a restart the engineer wakes the house alone, the steward locked: it stands wearing the engineer, reads canon, and a save lands", async () => {
    const { root, port } = lar;
    await lar.stopDaemonOnly();
    lar = await openStaged({ tag: "wakes", root, port, locked: true, found: async () => {} });
    if (!(await awaitRendezvous(lar))) throw new Error(`the restarted daemon bound no rendezvous:\n${lar.bootLog().slice(-800)}`);
    const { TEST_PASSPHRASE } = await import(join(REPO_ROOT, "tools/test-custody-route.mjs")) as { TEST_PASSPHRASE: string };
    const woke = await frame(root, { op: "unlock", credentials: [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }], face: 1 });
    await new Promise<void>((resume) => setTimeout(resume, 500));
    console.log(`[walk] the engineer's unlock answers ${JSON.stringify(woke)}`);
    const status = await frame(root, { op: "custody" });
    console.log(`[walk] the custody reads ${JSON.stringify(status)}`);
    expect(woke, lar.bootLog().slice(-3000)).toMatchObject({ reading: "opens", standing: "hearth", held: true });
    expect(status).toMatchObject({ unlocked: true, facesOpen: 1 });
    expect(lar.bootLog(), "the engineer alone lights").toContain("face engineer@daemon open");
    const put = await lar.cli(["put", `title=${TITLE}`, "text=words of the engineer", "create=true", "json=false"]);
    console.log(`[walk] put (rc ${put.code}): ${put.stdout.slice(0, 300)}${put.stderr.slice(0, 600)}`);
    expect(put.code, put.stderr).toBe(0);
    const got = await lar.cli(["get", `title=${TITLE}`, "json=false"]);
    expect(got.stdout).toContain("words of the engineer");
    const canon = await lar.cli(["get", "title=lar:///ha.ka.ba/lares/api/noosphere-boot", "json=false"]);
    console.log(`[walk] canon (rc ${canon.code}): ${canon.stdout.slice(0, 200)}${canon.stderr.slice(0, 400)}`);
    expect(canon.code, canon.stderr).toBe(0);
  }, 600_000);
});
