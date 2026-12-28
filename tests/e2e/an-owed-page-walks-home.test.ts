/**
 * LEAD RUNS: this suite stands a staged daemon with two faces.
 * e2e/an-owed-page-walks-home — A FACE LEAVES A PAGE FOR ANOTHER, LIT OR LOCKED, OVER A REAL STAGED DAEMON
 * (lar:///ha.ka.ba/memory/rulings/a-face-leaves-things-for-another-at-once).
 *
 * The steward (h0) puts to `engineer:lar:///<path>`, the engineer's daemon wiki. The daemon wiki asks no share landing, so no person's
 * hand sits in this walk. Faces light and lock through the harness's custody door (`tools/unlock-test-custody.mjs`: `wear(n)` lights h<n>
 * and mounts it, `lock(n)` locks h<n> alone). A staged daemon lights its faces again at its own start, so no restart holds the engineer
 * locked: O2 names that step as skipped, and the restart proves the owed word survives it instead.
 *
 *   O1  both lit: the put answers landed with the address; the engineer reads the words over the steward's key
 *   O2  the engineer locked: the put answers owed; the daemon restarts over the same root; the leave settles on the steward's own plane as
 *       landed, and the page stands once, over the steward's key
 *   O3  each leaves one for the other while the other stands locked (h0 locks after its leave rests, the engineer leaves for it); both light, both pages stand
 *   O4  the same words put twice with the page deleted between: the second put lands
 *
 * Every answer the walk reads prints as a `[walk]` line. SKIPS LOUDLY when the built CLI or vessel stands absent. Staged only.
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
if (gaps.length > 0) console.error(`an-owed-page-walks-home: SKIPPED, missing ${gaps.join("; ")}`);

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
  console.log(`[walk] the test door wears h${face}: ${JSON.stringify(a)}`);
  expect(a?.["wears"], `the house said:\n${lar.bootLog().slice(-2500)}`).toBe(face);
};
const lock = async (face: number): Promise<void> => {
  const a = await bound(`lock h${face}`, door.unlockTestCustody(lar.root, "lock", face), 60_000);
  console.log(`[walk] the test door locks h${face}: ${JSON.stringify(a)}`);
};
const restart = async (tag: string): Promise<void> => {
  const { root, port } = lar;
  await lar.stopDaemonOnly();
  lar = await openStaged({ tag, root, port, found: async () => {} });
  if (!(await awaitRendezvous(lar))) throw new Error(`the restarted daemon bound no rendezvous:\n${lar.bootLog().slice(-800)}`);
};
const pageOf = (name: string) => `ha.ka.ba/probe/owed-${name}-${PID}`;
const leave = (face: string, name: string, words: string) => bound(`put for ${face} (${name})`, lar.cli(["put", `title=${face}:lar:///${pageOf(name)}`, `text=${words}`, "create=true", "json=false"]), 90_000);
const read = (name: string) => bound(`get ${name}`, lar.cli(["get", `title=lar:///${pageOf(name)}`, "json=false"]), 90_000);
/** The face worn reads a page of its own daemon wiki until the words stand: the crossing rides the faces' own doors, so the read waits on the drain and no clock names it. */
const readsWithin = async (name: string, words: string): Promise<CliResult> => {
  let last = await read(name);
  for (let tries = 0; tries < 40 && !said(last).includes(words); tries++) {
    await new Promise<void>((resume) => setTimeout(resume, 500));
    last = await read(name);
  }
  return last;
};

/** What the sender's own plane says of its leave, read as the sender: open while it waits, else the outcome that settled it. */
const leaveOn = async (face: number, id: string): Promise<Record<string, unknown> | "open"> => {
  const shown = await bound(`h${face}'s plane`, lar.cli(["intent", "show", `face=${face}`, "json=true"]), 90_000);
  const plane = JSON.parse(shown.stdout) as { entries: { id: string; status: string }[]; outcomes: { cause: string; winner: boolean; result: Record<string, unknown> }[] };
  const entry = plane.entries.find((e) => e.id === id);
  expect(entry, `h${face}'s plane holds the leave ${id} across the restart`).toBeDefined();
  return entry!.status === "open" ? "open" : plane.outcomes.find((o) => o.cause === id && o.winner)?.result ?? "open";
};
/** The leave's own settling ends the wait: an outcome on the sender's plane, landed or refused in words. A leave that never settles meets the test's own bound. */
const leaveSettles = async (face: number, id: string, signal: AbortSignal): Promise<Record<string, unknown>> => {
  for (;;) {
    signal.throwIfAborted();
    const read = await leaveOn(face, id);
    if (read !== "open") return read;
    await new Promise<void>((resume) => setTimeout(resume, 500));
  }
};

describe.skipIf(gaps.length > 0)("★ a face leaves a page for another, lit or locked ★", () => {
  beforeAll(async () => {
    const root = mkdtempSync(join(stageDir(), "lares-owed-page-"));
    priorHome = process.env["HOME"];
    process.env["HOME"] = join(root, "home");
    mkdirSync(process.env["HOME"], { recursive: true });
    lar = await openStaged({ root, tag: "owed-page", found: async (cli, staged) => { await foundStagedHearth(cli, staged, "steward", ["engineer"]); } });
    mark("the staged house stands unlocked");
    if (!(await awaitRendezvous(lar))) throw new Error(`the staged daemon reached live but bound no rendezvous:\n${lar.bootLog().slice(-800)}`);
    const p = await lar.cli(["persona", "new", "1", "name=engineer", "json=true"]);
    mark(`persona new 1 (rc ${p.code})`);
    if (p.code !== 0) throw new Error(`persona 1 failed (${p.code})\n${p.stdout.slice(-400)}\n${p.stderr.slice(-800)}`);
    door = await import(TEST_DOOR) as typeof door;
  });

  afterAll(async () => {
    await lar?.stop();
    if (priorHome === undefined) delete process.env["HOME"]; else process.env["HOME"] = priorHome;
  });

  test("O1: both faces lit, the steward's put answers landed with the address, and the engineer reads the words and the steward's name", async () => {
    await wear(0); await wear(1); await wear(0);
    const key = await wornKey((args) => lar.cli(args));
    const words = `left while both stand lit ${PID}`;
    const put = await leave("engineer", "o1", words);
    say("h0 put to the engineer", put);
    expect(put.code, said(put)).toBe(0);
    expect(said(put)).toMatch(/landed/);
    expect(said(put)).toContain(`engineer:lar:///${pageOf("o1")}`);
    await wear(1);
    const back = await readsWithin("o1", words);
    say("h1 reads the page", back);
    expect(said(back)).toContain(words);
    expect(said(back), "the page keeps the key of who left it").toContain(`modifier: ${key}`);
    await wear(0);
    const visit = await bound("the steward visits the page", lar.cli(["get", `title=engineer:lar:///${pageOf("o1")}`, "json=false"]), 90_000);
    say("h0 visits the page", visit);
    expect(said(visit), "the address the put answered reads back").toContain(words);
  });

  test("O2: the engineer locked, the put answers owed; the daemon restarts over the same root; the page stands once, naming the steward", async ({ signal }) => {
    const key = await wornKey((args) => lar.cli(args));
    await lock(1);
    const words = `left while the engineer stood locked ${PID}`;
    const put = await leave("engineer", "o2", words);
    say("h0 put to the locked engineer", put);
    expect(put.code, said(put)).toBe(0);
    expect(said(put)).toMatch(/status: owed/);
    const id = /^id: ([0-9a-f]{64})$/m.exec(said(put))?.[1];
    expect(id, said(put)).toBeDefined();
    await restart("owed-page-2");
    await wear(0);
    // SKIPPED BY NAME: "the engineer still locked across the restart". The staged daemon lights every face again as it starts, so the owed
    // page may land at the start itself; what the walk proves is that the word rested on the steward's plane and survives the restart.
    console.error("an-owed-page-walks-home O2: the step 'restart with the engineer still locked, nothing landed' SKIPS: the staged daemon relights its faces at start.");
    const settled = await leaveSettles(0, id!, signal);
    console.log(`[walk] the steward's plane says of its leave: ${JSON.stringify(settled)}`);
    expect(settled, "the leave landed, and no refusal ended it").toMatchObject({ left: "landed" });
    await wear(1);
    const back = await readsWithin("o2", words);
    say("h1 reads the page", back);
    expect(said(back)).toContain(words);
    expect(said(back), "the page keeps the key of who left it").toContain(`modifier: ${key}`);
    const shelf = await bound("list o2", lar.cli(["get", `filter=[prefix[lar:///${pageOf("o2")}]]`, "fields=title", "all=true", "json=false"]), 90_000);
    say("h1 lists the page's title", shelf);
    expect((said(shelf).match(new RegExp(pageOf("o2"), "g")) ?? []).length, "the page stands once").toBeLessThanOrEqual(2);
    await wear(0);
  });

  test("O3: each leaves one for the other while the other stands locked, then both light and both pages stand", async () => {
    const forEngineer = `for the engineer ${PID}`, forSteward = `for the steward ${PID}`;
    await wear(0);
    await lock(1);
    const toEngineer = await leave("engineer", "o3a", forEngineer);
    say("h0 puts for the locked engineer", toEngineer);
    expect(said(toEngineer)).toMatch(/owed/);
    // The steward locks with its leave resting on its own plane; the engineer lights, so its door cannot hear the steward's vow, and leaves one back.
    await lock(0);
    await wear(1);
    console.log("[walk] h0 locked, h1 mounted");
    const key = await wornKey((args) => lar.cli(args));
    const toSteward = await leave("steward", "o3b", forSteward);
    say("h1 puts for the locked steward", toSteward);
    expect(said(toSteward)).toMatch(/owed/);
    await wear(0);
    await wear(1);
    const engineerReadsNow = await readsWithin("o3a", forEngineer);
    say("h1 reads what the steward left", engineerReadsNow);
    expect(said(engineerReadsNow)).toContain(forEngineer);
    await wear(0);
    const stewardReads = await readsWithin("o3b", forSteward);
    say("h0 reads what the engineer left", stewardReads);
    expect(said(stewardReads)).toContain(forSteward);
    expect(said(stewardReads), "the page keeps the key of who left it").toContain(`modifier: ${key}`);
  });

  test("O4: the same words put twice with the page deleted between: the second put lands", async () => {
    await wear(0); await wear(1); await wear(0);
    const words = `the same words ${PID}`;
    const monday = await leave("engineer", "o4", words);
    say("h0 first put", monday);
    expect(said(monday)).toMatch(/landed/);
    await wear(1);
    expect(said(await readsWithin("o4", words))).toContain(words);
    const gone = await bound("delete o4", lar.cli(["delete", `title=lar:///${pageOf("o4")}`, "json=false"]), 90_000);
    say("h1 deletes the page", gone);
    expect(gone.code, said(gone)).toBe(0);
    await wear(0);
    const friday = await leave("engineer", "o4", words);
    say("h0 second put", friday);
    expect(said(friday)).toMatch(/landed/);
    await wear(1);
    const back = await readsWithin("o4", words);
    say("h1 reads the page again", back);
    expect(said(back)).toContain(words);
    await wear(0);
  });
});
