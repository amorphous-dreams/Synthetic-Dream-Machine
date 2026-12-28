/**
 * LEAD RUNS: this suite stands a staged daemon with three faces.
 * e2e/a-leave-meets-the-fence — a face leaves a page for a LIT face that is not the mounted one, over a whole staged daemon.
 *
 * The raised house refused this (2026-12-19): worn h1 put to a lit sibling and the daemon's content fence answered
 * `content-mounted-only`, because the drain's paid verb ran as a sibling with no face named, and the leave's bag put named no reason.
 * The walk: h1 is worn, h2 stands lit and unmounted, h1 leaves a page at `referee:lar:///<path>`, h2 reads it and its `modifier` names h1.
 * A face that stands locked takes the same put as an owed word, and nothing stands in its wiki until it lights (no put passes the fence for it).
 * The daemon wiki needs no share landing, so no person's hand sits in this walk. SKIPS LOUDLY when the built CLI or vessel stands absent. Staged only.
 */
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { existsSync, mkdirSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { openStaged, awaitRendezvous, foundStagedHearth, stageDir, type CliResult, type LarInstance } from "../harness/instance.js";
import { wornKey } from "./writer-key.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const CLI_BIN = join(REPO_ROOT, "packages/lares-cli/dist/src/bin/lares.js");
const NODE_DIST = join(REPO_ROOT, "packages/lararium-node/dist/src/index.js");
const TEST_DOOR = join(REPO_ROOT, "tools/unlock-test-custody.mjs");
const PID = process.pid;

const gaps = [CLI_BIN, NODE_DIST].filter((p) => !existsSync(p)).map((p) => `built ${p} (pnpm build)`);
if (process.env["LAR_TARGET"] === "live") gaps.push("a STAGED target: this walk writes, and never writes to a live hearth");
if (gaps.length > 0) console.error(`a-leave-meets-the-fence: SKIPPED, missing ${gaps.join("; ")}`);

const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`.trim();
const say = (what: string, r: CliResult): void => console.log(`[walk] ${what} (rc ${r.code}): ${said(r).split("\n").slice(0, 4).join(" | ")}`);

let lar: LarInstance;
let priorHome: string | undefined;
let door: { unlockTestCustody: (root: string, act?: string, face?: number) => Promise<Record<string, unknown> | null> };
const wear = async (face: number): Promise<void> => {
  const a = await door.unlockTestCustody(lar.root, "unlock", face);
  expect(a?.["wears"], `h${face} worn: ${JSON.stringify(a)}`).toBe(face);
};

describe.skipIf(gaps.length > 0)("a leave for a lit, unmounted face passes the content fence", () => {
  beforeAll(async () => {
    const root = mkdtempSync(join(stageDir(), "lares-leave-fence-"));
    priorHome = process.env["HOME"];
    process.env["HOME"] = join(root, "home");
    mkdirSync(process.env["HOME"], { recursive: true });
    lar = await openStaged({ root, tag: "leave-fence", found: async (cli, staged) => { await foundStagedHearth(cli, staged, "steward", ["engineer", "referee"]); } });
    if (!(await awaitRendezvous(lar))) throw new Error(`the staged daemon bound no rendezvous:\n${lar.bootLog().slice(-800)}`);
    for (const [n, name] of [[1, "engineer"], [2, "referee"]] as const) {
      const p = await lar.cli(["persona", "new", String(n), `name=${name}`, "json=true"]);
      if (p.code !== 0) throw new Error(`persona ${n} failed (${p.code})\n${p.stdout.slice(-400)}\n${p.stderr.slice(-800)}`);
    }
    door = await import(TEST_DOOR) as typeof door;
  });

  afterAll(async () => {
    await lar?.stop();
    if (priorHome === undefined) delete process.env["HOME"]; else process.env["HOME"] = priorHome;
  });

  test("worn h1 leaves for lit, unmounted h2; h2 reads it and its modifier names h1", async () => {
    const page = `ha.ka.ba/probe/fence-${PID}`, words = `left across the fence ${PID}`;
    await wear(0); await wear(2); await wear(1);
    const key = await wornKey((args) => lar.cli(args));
    const put = await lar.cli(["put", `title=referee:lar:///${page}`, `text=${words}`, "create=true", "json=false"]);
    say("h1 puts for h2", put);
    expect(put.code, said(put)).toBe(0);
    expect(said(put)).toMatch(/landed/);
    await wear(2);
    let back = await lar.cli(["get", `title=lar:///${page}`, "json=false"]);
    for (let tries = 0; tries < 40 && !said(back).includes(words); tries++) { await new Promise<void>((r) => setTimeout(r, 500)); back = await lar.cli(["get", `title=lar:///${page}`, "json=false"]); }
    say("h2 reads the page", back);
    expect(said(back)).toContain(words);
    expect(said(back), "the page keeps the key of who left it").toContain(`modifier: ${key}`);
  });

  test("a face the caller has not lit stays shut: the put answers owed, a read of it refuses face-not-open, and the fence passes nothing for it", async () => {
    const page = `ha.ka.ba/probe/fence-shut-${PID}`;
    await wear(1);
    const lock = await door.unlockTestCustody(lar.root, "lock", 2);
    expect(lock?.["locked"]).toBe(true);
    const put = await lar.cli(["put", `title=referee:lar:///${page}`, `text=for a shut face ${PID}`, "create=true", "json=false"]);
    say("h1 puts for the locked h2", put);
    expect(said(put)).toMatch(/owed/);
    const read = await lar.cli(["get", `title=referee:lar:///${page}`, "json=false"]);
    say("h1 reads the locked h2", read);
    expect(said(read)).toMatch(/face-not-open/);
  });
});
