/**
 * LEAD RUNS: this suite stands a staged daemon with two faces.
 * e2e/a-leave-reaches-named-wikis — a face leaves a page in a lit, unmounted face's NAMED wiki, over a whole staged daemon
 * (lar:///ha.ka.ba/memory/rulings/the-lock-is-the-gate: the worn face fills a blank and withholds nothing).
 *
 * The engineer wears once and founds its own wiki `mine` (a private cabal of one: no share landing, so no person's hand sits here). The steward,
 * worn, puts at `engineer:lar://mine/<path>` while the engineer stands lit and unmounted; the engineer's own seat pays and the page lands in that
 * wiki's working layer with no wear. A named wiki may stand shared, so its page keeps no writer's key until each realm has its own seat key
 * (lar:///ha.ka.ba/course/names-stay-in-the-book). A locked engineer takes the same put as owed.
 * SKIPS LOUDLY when the built CLI or vessel stands absent. Staged only.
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
  expect(a?.["wears"]).toBe(face);
};

describe.skipIf(gaps.length > 0)("a leave reaches a lit, unmounted face's named wiki", () => {
  beforeAll(async () => {
    const root = mkdtempSync(join(stageDir(), "lares-leave-named-"));
    priorHome = process.env["HOME"];
    process.env["HOME"] = join(root, "home");
    mkdirSync(process.env["HOME"], { recursive: true });
    lar = await openStaged({ root, tag: "leave-named", found: async (cli, staged) => { await foundStagedHearth(cli, staged, "steward", ["engineer"]); } });
    if (!(await awaitRendezvous(lar))) throw new Error(`the staged daemon bound no rendezvous:\n${lar.bootLog().slice(-800)}`);
    const p = await lar.cli(["persona", "new", "1", "name=engineer", "json=true"]);
    if (p.code !== 0) throw new Error(`persona 1 failed (${p.code})\n${p.stdout.slice(-400)}\n${p.stderr.slice(-800)}`);
    door = await import(TEST_DOOR) as typeof door;
  });

  afterAll(async () => {
    await lar?.stop();
    if (priorHome === undefined) delete process.env["HOME"]; else process.env["HOME"] = priorHome;
  });

  const page = `ha.ka.ba/probe/named-${PID}`;
  const readsWithin = async (name: string, words: string): Promise<CliResult> => {
    let last = await lar.cli(["get", `title=lar://mine/${name}`, "json=false"]);
    for (let tries = 0; tries < 40 && !said(last).includes(words); tries++) { await new Promise<void>((r) => setTimeout(r, 500)); last = await lar.cli(["get", `title=lar://mine/${name}`, "json=false"]); }
    return last;
  };

  test("the steward's put at the engineer's named wiki lands with no wear; the engineer reads it, and the page gives away no key", async () => {
    await wear(1);
    const init = await lar.cli(["put", "title=mine:lar:///", "create=true", "json=false"]);
    say("h1 makes the wiki mine", init);
    expect(init.code, said(init)).toBe(0);
    await wear(0);
    const key = await wornKey((args) => lar.cli(args));
    const words = `left in a named wiki ${PID}`;
    const put = await lar.cli(["put", `title=engineer:lar://mine/${page}`, `text=${words}`, "create=true", "json=false"]);
    say("h0 puts at engineer:lar://mine", put);
    expect(put.code, said(put)).toBe(0);
    expect(said(put)).toMatch(/landed/);
    await wear(1);
    const back = await readsWithin(page, words);
    say("h1 reads the page in mine", back);
    expect(said(back)).toContain(words);
    expect(said(back), "a page others may read says neither the leaver's key nor their pet name").not.toMatch(new RegExp(`modifier|${key}|steward`));
  });

  test("a locked engineer takes the same put as owed, and a read of it refuses face-not-open", async () => {
    await wear(0);
    const locked = await door.unlockTestCustody(lar.root, "lock", 1);
    expect(locked?.["locked"]).toBe(true);
    const put = await lar.cli(["put", `title=engineer:lar://mine/${page}-owed`, `text=for a locked face ${PID}`, "create=true", "json=false"]);
    say("h0 puts for the locked engineer", put);
    expect(said(put)).toMatch(/owed/);
    const read = await lar.cli(["get", `title=engineer:lar://mine/${page}-owed`, "json=false"]);
    say("h0 reads the locked engineer", read);
    expect(said(read)).toMatch(/face-not-open/);
  });
});
