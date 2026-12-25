/**
 * LEAD RUNS: this suite stands a staged daemon with two faces.
 * e2e/a-lit-face-takes-the-delete — A DELETE AT ANOTHER FACE'S DESK LANDS, OVER A REAL STAGED DAEMON
 * (lar:///ha.ka.ba/memory/rulings/the-lock-is-the-gate, lar:///ha.ka.ba/memory/rulings/a-face-leaves-things-for-another-at-once).
 *
 * The steward (h0) deletes a page at the engineer's daemon wiki through `engineer:lar:///<page>`, on the road a leave takes (seat, writer, open).
 * No person's hand sits in this walk.
 *
 *   D1  both lit: the delete lands at once; the engineer reads the page gone
 *   D2  the engineer locked: the delete rests owed on the steward's plane and removes nothing while the engineer sleeps; the engineer lights and it acts
 *   D3  the tiddler moved since the version the delete read: the delete lands over the newer words, refuses nothing, and the engineer reads the tiddler gone
 *       and says whose edit it set aside to its asker (the receiving door's `covered` words carried back through the leave road); the engineer
 *       hears one msg naming the title and the heads (kilo's wire pass)
 *   D4  a wiki the engineer holds no seat in refuses by its name
 *
 * Every answer the walk reads prints as a `[walk]` line. SKIPS LOUDLY when the built CLI or vessel stands absent. Staged only.
 */
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { openStaged, awaitRendezvous, foundStagedHearth, stageDir, type CliResult, type LarInstance } from "../harness/instance.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const CLI_BIN = join(REPO_ROOT, "packages/lares-cli/dist/src/bin/lares.js");
const NODE_DIST = join(REPO_ROOT, "packages/lararium-node/dist/src/index.js");
const TEST_DOOR = join(REPO_ROOT, "tools/unlock-test-custody.mjs");
const PID = process.pid;

const gaps = [CLI_BIN, NODE_DIST].filter((p) => !existsSync(p)).map((p) => `built ${p} (pnpm build)`);
if (process.env["LAR_TARGET"] === "live") gaps.push("a STAGED target: this walk writes, and never writes to a live hearth");
if (gaps.length > 0) console.error(`a-lit-face-takes-the-delete: SKIPPED, missing ${gaps.join("; ")}`);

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
const del = (name: string, base?: string, way?: string) => bound(`delete for engineer (${name})`, lar.cli(["delete", `title=engineer:lar:///${pageOf(name)}`, ...(base === undefined ? [] : [`base=${base}`]), ...(way === undefined ? [] : [`way=${way}`]), "json=false"]), 90_000);

/** The files the engineer's mirror holds for a page, once they read as `want`: the page's own, its kāpae mark, or none. */
const onDisk = async (name: string, want: readonly string[]): Promise<string[]> => {
  const held = (): string[] => readdirSync(lar.root, { recursive: true, encoding: "utf8" }).filter((f) => f.includes("/engineer/") && f.includes(`owed-${name}-${PID}.`)).map((f) => f.slice(f.lastIndexOf(".")));
  for (let tries = 0; tries < 60 && String(held()) !== String(want); tries++) await new Promise<void>((resume) => setTimeout(resume, 500));
  return held();
};

describe.skipIf(gaps.length > 0)("★ a lit face takes the delete ★", () => {
  beforeAll(async () => {
    const root = mkdtempSync(join(stageDir(), "lares-delete-"));
    priorHome = process.env["HOME"];
    process.env["HOME"] = join(root, "home");
    mkdirSync(process.env["HOME"], { recursive: true });
    lar = await openStaged({ root, tag: "delete-leave", found: async (cli, staged) => { await foundStagedHearth(cli, staged, "steward", ["engineer"]); } });
    if (!(await awaitRendezvous(lar))) throw new Error(`the staged daemon reached live but bound no rendezvous:\n${lar.bootLog().slice(-800)}`);
    const p = await lar.cli(["persona", "new", "1", "name=engineer", "json=true"]);
    if (p.code !== 0) throw new Error(`persona 1 failed (${p.code})\n${p.stdout.slice(-400)}\n${p.stderr.slice(-800)}`);
    door = await import(TEST_DOOR) as typeof door;
  });

  afterAll(async () => {
    await lar?.stop();
    if (priorHome === undefined) delete process.env["HOME"]; else process.env["HOME"] = priorHome;
  });

  test("D1: both lit: the delete naming the base it read lands, and the engineer reads the page gone", async () => {
    await wear(0); await wear(1);
    const words = `the engineer's page ${PID}`;
    const first = await own("d1", words, true);
    const read = headsIn(first);
    expect(await onDisk("d1", [".tid"])).toEqual([".tid"]);
    await wear(0);
    const gone = await del("d1", read);
    say("h0 deletes through the visit", gone);
    expect(gone.code, said(gone)).toBe(0);
    expect(said(gone)).toMatch(/landed/);
    // Two layers of a face nobody wears stand unread, so a delete naming no way leaves a mark; `way=reveal` lifts it.
    expect(await onDisk("d1", [".kapae"])).toEqual([".kapae"]);
    expect(said(await del("d1", undefined, "reveal"))).toMatch(/landed/);
    expect(await onDisk("d1", []), "the reveal leaves nothing").toEqual([]);
    await wear(1);
    const back = await read1("d1");
    say("h1 reads the page", back);
    expect(said(back), "the page left").not.toContain(words);
    await wear(0);
  });

  test("D2: the engineer locked: the delete rests owed and removes nothing while it sleeps; the engineer lights and the delete acts", async () => {
    await wear(0); await wear(1);
    const words = `the owed page ${PID}`;
    const first = await own("d2", words, true);
    const read = headsIn(first);
    await wear(0);
    await lock(1);
    const gone = await del("d2", read);
    say("h0 deletes for the locked engineer", gone);
    expect(said(gone)).toMatch(/owed/);
    await wear(1);
    // The owed word crosses when both faces stand lit; the page reads gone at the engineer's light.
    let back = await read1("d2");
    for (let tries = 0; tries < 40 && said(back).includes(words); tries++) { await new Promise<void>((resume) => setTimeout(resume, 500)); back = await read1("d2"); }
    say("h1 reads the page", back);
    expect(said(back), "the owed delete acted at the light").not.toContain(words);
    await wear(0);
  });

  test("D3: the tiddler moved since the version the delete read: the delete lands over the newer words, refuses nothing, and the engineer reads the tiddler gone", async () => {
    await wear(0); await wear(1);
    const first = await own("d3", `read by the steward ${PID}`, true);
    const read = headsIn(first);
    const moved = `the engineer moved the tiddler ${PID}`;
    await own("d3", moved, false);
    await wear(0);
    const gone = await del("d3", read);
    say("h0 deletes at the stale base", gone);
    expect(gone.code, said(gone)).toBe(0);
    expect(said(gone)).toMatch(/landed/);
    expect(said(gone)).not.toMatch(/conflict/);
    // THE ASKER HEARS THE COVERED WORDS the home road gives: whose edit, and the heads that hold them.
    expect(said(gone)).toMatch(/set aside over/);
    const at = /at=(heads:[0-9a-f,]+)/.exec(said(gone))?.[1];
    expect(at, `the answer names the heads: ${said(gone)}`).toBeDefined();
    await wear(1);
    const back = await read1("d3");
    say("h1 reads the tiddler", back);
    expect(said(back), "the delete set the newer words aside").not.toContain(moved);
    // THE COVERED FACE HEARS ONE MSG naming the title and the heads, over the wire road.
    const heard = () => bound("engineer reads the inbox", lar.cli(["msg", "stream=engineer", "mu=?0", "json=false"]), 90_000);
    let inbox = await heard();
    for (let tries = 0; tries < 40 && !said(inbox).includes(pageOf("d3")); tries++) { await new Promise<void>((resume) => setTimeout(resume, 500)); inbox = await heard(); }
    say("h1 reads its inbox", inbox);
    expect(said(inbox), "the msg names the title").toContain(pageOf("d3"));
    // The inbox shows each letter's opening and the line that reads it whole; the letter itself names the heads.
    const whole = /Read it whole: lares get title=(\S+) aperture=arc/.exec(said(inbox))?.[1];
    expect(whole, `the inbox names how to read the letter: ${said(inbox)}`).toBeDefined();
    const letter = await bound("engineer reads the letter", lar.cli(["get", `title=${whole!}`, "aperture=arc", "json=false"]), 90_000);
    expect(said(letter), "the msg names the heads").toContain(at!);
    // `get at=` over these heads reads the words back (tests/wiki-door-delete-moved.test.ts proves it over a real engine); the staged daemon's
    // baked genesis carries the `at` param only after the landing's bake.
    await wear(0);
  });

  test("D4: a wiki the engineer holds no seat in refuses by its name", async () => {
    await wear(0);
    const ghost = await bound("delete at a wiki with no seat", lar.cli(["delete", `title=engineer:lar://ghost/${pageOf("d4")}`, "json=false"]), 90_000);
    say("h0 deletes in a wiki the engineer holds no seat in", ghost);
    expect(ghost.code).not.toBe(0);
    expect(said(ghost)).toMatch(/cross-face-wiki-(unseated|unreached)|votum-bag-unheld|leave-seat-reads-only: .*no writer's seat in the wiki ghost/);
  });
});
