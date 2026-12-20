/**
 * LEAD RUNS: this suite stands a staged daemon with two faces.
 * e2e/a-moved-page-keeps-both-words — A LEAVE WHOSE PAGE MOVED LANDS BESIDE IT, OVER A REAL STAGED DAEMON
 * (lar:///ha.ka.ba/memory/claude/project/fields-merge-drafts-stand-apart, lar:///ha.ka.ba/memory/forge/design/a-leave-breathes-as-a-change).
 *
 * The steward (h0) leaves a page at the engineer's daemon wiki naming the base it read (`base=`); the engineer moved the page since.
 * The leave lands at the heads the steward read (the base the engineer's put handed back), so it stands concurrent with the engineer's move:
 * Automerge keeps one value live and the house's own shard keeps the other as `Draft of '<page>' by <who>` (`draft.of`), which `[has[draft.of]]` finds.
 * No person's hand sits in this walk.
 *
 *   M1  both lit: the leave lands; both words stand (page plus draft); the filter finds the draft
 *   M2  the engineer locked: the leave rests owed with its base; the engineer lights; both words stand
 *
 * Every answer the walk reads prints as a `[walk]` line. SKIPS LOUDLY when the built CLI or vessel stands absent. Staged only.
 */
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { existsSync, mkdirSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { openStaged, awaitRendezvous, foundStagedHearth, stageDir, type CliResult, type LarInstance } from "../harness/instance.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const CLI_BIN = join(REPO_ROOT, "packages/lares-cli/dist/src/bin/lares.js");
const NODE_DIST = join(REPO_ROOT, "packages/lararium-node/dist/src/index.js");
const TEST_DOOR = join(REPO_ROOT, "tools/unlock-test-custody.mjs");
const PID = process.pid;

const gaps = [CLI_BIN, NODE_DIST].filter((p) => !existsSync(p)).map((p) => `built ${p} (pnpm build)`);
if (process.env["LAR_TARGET"] === "live") gaps.push("a STAGED target: this walk writes, and never writes to a live hearth");
if (gaps.length > 0) console.error(`a-moved-page-keeps-both-words: SKIPPED, missing ${gaps.join("; ")}`);

const T0 = Date.now();
const mark = (what: string): void => console.log(`[walk +${Math.round((Date.now() - T0) / 1000)}s] ${what}`);
/** A step that outlasts its bound names itself and fails the test: a hang reads as one named line within the bound, never a silent wait. */
const bound = async <T,>(what: string, pending: Promise<T>, ms: number): Promise<T> => {
  let timer: NodeJS.Timeout | undefined;
  const hung = new Promise<never>((_, reject) => { timer = setTimeout(() => { mark(`HUNG at ${what} past ${ms / 1000}s`); reject(new Error(`HUNG at ${what} past ${ms / 1000}s`)); }, ms); });
  try { const out = await Promise.race([pending, hung]); mark(`${what}: done`); return out; } finally { clearTimeout(timer); }
};
const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`.trim();
const say = (what: string, r: CliResult): void => console.log(`[walk] ${what} (rc ${r.code}): ${said(r).split("\n").slice(0, 6).join(" | ")}`);

let lar: LarInstance;
let priorHome: string | undefined;
let door: { unlockTestCustody: (root: string, act?: string, face?: number) => Promise<Record<string, unknown> | null> };
const wear = async (face: number): Promise<void> => {
  const a = await bound(`wear h${face}`, door.unlockTestCustody(lar.root, "unlock", face), 150_000);
  console.log(`[walk] the test door wears h${face}: ${JSON.stringify({ wears: a?.["wears"], reading: a?.["reading"], held: a?.["held"] })}`);
  expect(a?.["wears"]).toBe(face);
};
const lock = async (face: number): Promise<void> => {
  const a = await bound(`lock h${face}`, door.unlockTestCustody(lar.root, "lock", face), 60_000);
  console.log(`[walk] the test door locks h${face}: ${JSON.stringify(a)}`);
};
const pageOf = (name: string) => `ha.ka.ba/probe/owed-${name}-${PID}`;
const read1 = (name: string) => bound(`get ${name}`, lar.cli(["get", `title=lar:///${pageOf(name)}`, "json=false"]), 90_000);

/** The base a put hands back: the heads the layer stood at once it landed (a write lands at the heads it read). */
const headsIn = (r: CliResult): string => { const m = /base: (heads:[\w,]+)/.exec(said(r)); if (!m) throw new Error(`no base in: ${said(r)}`); return m[1]!; };
const own = (name: string, words: string, create: boolean) => bound(`h1 puts ${name}`, lar.cli(["put", `title=lar:///${pageOf(name)}`, `text=${words}`, ...(create ? ["create=true"] : []), "json=false"]), 90_000);
const waiting = () => bound("filter drafts for the engineer", lar.cli(["get", "filter=[has[draft.of]]", "fields=title,text,modifier,draft.of,lar-conflict-fields,lar-conflict-live,lar-conflict-actor", "all=true", "json=false"]), 90_000);
const drafted = async (words: string): Promise<CliResult> => {
  let last = await waiting();
  for (let tries = 0; tries < 40 && !said(last).includes(words); tries++) { await new Promise<void>((resume) => setTimeout(resume, 500)); last = await waiting(); }
  return last;
};
const leaveStale = (name: string, words: string, base: string) => bound(`put for engineer (${name}, stale base)`, lar.cli(["put", `title=engineer:lar:///${pageOf(name)}`, `text=${words}`, `base=${base}`, "json=false"]), 90_000);

describe.skipIf(gaps.length > 0)("★ a leave whose page moved lands beside it ★", () => {
  beforeAll(async () => {
    const root = mkdtempSync(join(stageDir(), "lares-moved-page-"));
    priorHome = process.env["HOME"];
    process.env["HOME"] = join(root, "home");
    mkdirSync(process.env["HOME"], { recursive: true });
    lar = await openStaged({ root, tag: "moved-page", found: async (cli, staged) => { await foundStagedHearth(cli, staged, "steward", ["engineer"]); } });
    if (!(await awaitRendezvous(lar))) throw new Error(`the staged daemon reached live but bound no rendezvous:\n${lar.bootLog().slice(-800)}`);
    const p = await lar.cli(["persona", "new", "1", "name=engineer", "json=true"]);
    if (p.code !== 0) throw new Error(`persona 1 failed (${p.code})\n${p.stdout.slice(-400)}\n${p.stderr.slice(-800)}`);
    door = await import(TEST_DOOR) as typeof door;
  }, 300_000);

  afterAll(async () => {
    await lar?.stop();
    if (priorHome === undefined) delete process.env["HOME"]; else process.env["HOME"] = priorHome;
  });

  test("M1: both lit, the engineer moved the page after the steward read it: the leave lands as a draft, the page keeps the engineer's words, one filter finds the draft", async () => {
    await wear(0); await wear(1);
    const first = await own("m1", `the page as the steward read it ${PID}`, true);
    say("h1 creates the page", first);
    const read = headsIn(first);
    const moved = `the engineer moved the page ${PID}`;
    say("h1 moves the page", await own("m1", moved, false));
    await wear(0);
    const words = `the steward's words on a moved page ${PID}`;
    const put = await leaveStale("m1", words, read);
    say("h0 leaves with the stale base", put);
    expect(put.code, said(put)).toBe(0);
    expect(said(put), "a moved page never refuses a leave").not.toMatch(/conflict|refused/);
    await wear(1);
    const found = await drafted("Draft of");
    say("h1 filters the drafts", found);
    const page = await read1("m1");
    say("h1 reads the page", page);
    // THE HOUSE'S OWN SHARD: the leave landed at the heads the steward read, so it stands concurrent with the engineer's move; Automerge keeps one
    // value live by its own deterministic order and the other stands as `Draft of '<page>' by <who>` with `draft.of` set (`has[draft.of]` finds it).
    expect(said(found), "a draft stands beside the page").toContain("draft.of=lar:///" + pageOf("m1"));
    expect(said(found)).toContain("lar-conflict-fields=text");
    const both = said(found) + said(page);
    expect(both, "the leaver's words stand").toContain(words);
    expect(both, "the engineer's newer words stand").toContain(moved);
    expect(said(page), "the page names who left it").toContain("steward");
    await wear(0);
  }, 900_000);

  test("M2: the engineer locked, the leave rests owed with its stale base; the engineer lights; the draft stands and the page keeps its words", async () => {
    await wear(0); await wear(1);
    const first = await own("m2", `read by the steward ${PID}`, true);
    const read = headsIn(first);
    const moved = `moved before the engineer locked ${PID}`;
    await own("m2", moved, false);
    await wear(0);
    await lock(1);
    const words = `the steward's words, owed ${PID}`;
    const put = await leaveStale("m2", words, read);
    say("h0 leaves for the locked engineer", put);
    expect(said(put)).toMatch(/owed/);
    await wear(1);
    const found = await drafted("Draft of");
    say("h1 filters the drafts", found);
    const page = await read1("m2");
    say("h1 reads the page", page);
    expect(said(found), "a draft stands beside the page").toContain("draft.of=lar:///" + pageOf("m2"));
    const both = said(found) + said(page);
    expect(both, "the leaver's words stand").toContain(words);
    expect(both, "the engineer's words stand").toContain(moved);
    await wear(0);
  }, 900_000);
});
