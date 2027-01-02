/**
 * e2e/a-vessel-stands-whole-on-its-hives — one real node vessel on a scratch house boots, wears, writes, restarts and retires
 * with its daemon island starting no provider of its own: each face answers from its own hive at the vessel.
 *
 *   W1  each face, worn, writes in its own wiki and reads it back, and neither reads the other's
 *   W2  the steward stands a wiki and writes a word; the engineer, worn, reads no such word (two faces never answer for each other)
 *   W3  the same root restarts: the steward reads its word again, and the engineer still reads none
 *   W4  the steward retires the wiki once it holds no word; it answers nobody, on this start and on the next
 *
 * A share needs a person's hand, so its walk on a real vessel stands in `share-grant-reaches-face.test.ts`.
 * One staged vessel under a scratch LAR_ROOT, founded by the harness. Canon: lar:///ha.ka.ba/lararium/keyhive/vessel-hives
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { existsSync, mkdirSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { awaitRendezvous, foundStagedHearth, openStaged, stageDir, type CliResult, type LarInstance } from "../harness/instance.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const CLI_BIN = join(REPO_ROOT, "packages/lares-cli/dist/src/bin/lares.js");
const NODE_DIST = join(REPO_ROOT, "packages/lararium-node/dist/src/index.js");
const TEST_DOOR = join(REPO_ROOT, "tools/unlock-test-custody.mjs");
const SLUG = `orchard-${process.pid}`;
const WORD = wikiTitle(SLUG, "First word");

const gaps = [CLI_BIN, NODE_DIST].filter((p) => !existsSync(p)).map((p) => `built ${p} (pnpm build)`);
if (process.env["LAR_TARGET"] === "live") gaps.push("a STAGED target: this walk writes, and never writes to a live hearth");
if (gaps.length > 0) console.error(`a-vessel-stands-whole-on-its-hives: SKIPPED, missing ${gaps.join("; ")}`);

const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`.trim();
const say = (what: string, r: CliResult): void => console.log(`[walk] ${what} (rc ${r.code}): ${said(r).split("\n").slice(0, 8).join(" | ")}`);

let lar: LarInstance;
let root = "";
let port = 0;
let priorHome: string | undefined;
let door: { unlockTestCustody: (root: string, act?: string, face?: number) => Promise<Record<string, unknown> | null> };
const wear = async (face: number): Promise<void> => {
  const a = await door.unlockTestCustody(lar.root, "unlock", face);
  console.log(`[walk] the test door wears h${face}: ${JSON.stringify(a)}`);
  expect(a?.["wears"]).toBe(face);
};
const restart = async (tag: string): Promise<void> => {
  await lar.stopDaemonOnly();
  // barrier: the stand-down's own exit. The same root and port stand again, founded already.
  lar = await openStaged({ tag, root, port, found: async () => {} });
  expect(await awaitRendezvous(lar), lar.bootLog().slice(-2000)).toBe(true);
};
/** The worn face writes in its own wiki and reads it back: its island asked that face's own hive, and the gate let it by. */
const answers = async (page: string): Promise<void> => {
  const title = `lar:///ha.ka.ba/notes/${page}`, text = `${page} writes at home`;
  const put = await lar.cli(["put", `title=${title}`, `text=${text}`, "create=true", "json=false"]);
  expect(put.code, said(put)).toBe(0);
  const read = await lar.cli(["get", `title=${title}`, "json=false"]);
  expect(read.code, said(read)).toBe(0);
  expect(said(read)).toContain(text);
};

describe.skipIf(gaps.length > 0)("a real vessel boots, wears, writes, restarts and retires on its hives", () => {
  beforeAll(async () => {
    root = mkdtempSync(join(stageDir(), "lares-stands-whole-"));
    priorHome = process.env["HOME"];
    process.env["HOME"] = join(root, "home");
    mkdirSync(process.env["HOME"], { recursive: true });
    lar = await openStaged({ root, tag: "stands-whole", found: async (cli, staged) => { await foundStagedHearth(cli, staged, "steward", ["engineer"]); } });
    port = lar.port;
    if (!(await awaitRendezvous(lar))) throw new Error(`the staged daemon reached live but bound no rendezvous:\n${lar.bootLog().slice(-800)}`);
    const p = await lar.cli(["persona", "new", "1", "name=engineer", "json=true"]);
    if (p.code !== 0) throw new Error(`persona 1 failed (${p.code})\n${p.stdout.slice(-400)}\n${p.stderr.slice(-800)}`);
    door = await import(TEST_DOOR) as typeof door;
  });

  afterAll(async () => {
    await lar?.stop();
    if (priorHome === undefined) delete process.env["HOME"]; else process.env["HOME"] = priorHome;
  });

  test("W1: each face, worn, writes in its own wiki and reads it back, and neither reads the other's", async () => {
    await wear(0);
    await answers("steward");
    await wear(1);
    await answers("engineer");
    const theirs = await lar.cli(["get", "title=lar:///ha.ka.ba/notes/steward", "json=false"]);
    expect(theirs.code, said(theirs)).not.toBe(0);
    expect(said(theirs)).not.toMatch(/steward writes at home/);
  });

  test("W2: the steward stands a wiki and writes a word; the engineer, worn, reads no such word", async () => {
    await wear(0);
    const init = await lar.cli(["put", `title=${SLUG}:lar:///`, "create=true", "json=false"]);
    say("h0 makes the wiki", init);
    expect(init.code, said(init)).toBe(0);
    const put = await lar.cli(["put", `title=${WORD}`, "create=true", "text=the steward planted this", "json=false"]);
    say("h0 put", put);
    expect(put.code, said(put)).toBe(0);
    const mine = await lar.cli(["get", `title=${WORD}`, "json=false"]);
    expect(said(mine)).toMatch(/the steward planted this/);
    await wear(1);
    const theirs = await lar.cli(["get", `title=${WORD}`, "json=false"]);
    say("h1 get, no share landed", theirs);
    expect(theirs.code).not.toBe(0);
    expect(said(theirs)).not.toMatch(/the steward planted this/);
  });

  test("W3: the same root restarts whole: the steward reads its word again, and the engineer still reads none", async () => {
    await restart("stands-whole-again");
    await wear(0);
    await answers("steward-after-a-restart");
    const mine = await lar.cli(["get", `title=${WORD}`, "json=false"]);
    say("h0 get after the restart", mine);
    expect(mine.code, said(mine)).toBe(0);
    expect(said(mine)).toMatch(/the steward planted this/);
    await wear(1);
    const theirs = await lar.cli(["get", `title=${WORD}`, "json=false"]);
    say("h1 get after the restart", theirs);
    expect(theirs.code).not.toBe(0);
    expect(said(theirs)).not.toMatch(/the steward planted this/);
  });

  test("W4: the steward retires the wiki once it holds no word; it answers nobody, on this start and on the next", async () => {
    await wear(0);
    // CONTROL: a wiki that still holds a word refuses its retire by name, and loses nothing.
    const early = await lar.cli(["wiki", "retire", SLUG, "yes=true", "json=false"]);
    say("h0 wiki retire over a word", early);
    expect(early.code, said(early)).not.toBe(0);
    expect(said(early)).toMatch(/wiki-not-empty/);
    const drop = await lar.cli(["delete", `title=${WORD}`, "json=false"]);
    say("h0 delete", drop);
    expect(drop.code, said(drop)).toBe(0);
    const retire = await lar.cli(["wiki", "retire", SLUG, "yes=true", "json=false"]);
    say("h0 wiki retire", retire);
    expect(retire.code, said(retire)).toBe(0);
    const gone = await lar.cli(["get", `title=${WORD}`, "json=false"]);
    say("h0 get after the retire", gone);
    expect(gone.code).not.toBe(0);
    await restart("stands-whole-retired");
    await wear(0);
    await answers("steward-after-the-retire");
    const still = await lar.cli(["get", `title=${WORD}`, "json=false"]);
    say("h0 get after the retire and a restart", still);
    expect(still.code).not.toBe(0);
    // CONTROL: the vessel itself answers, so the refusal above reads the retired wiki and never a dark house.
    const home = await lar.cli(["wiki", "status", "json=false"]);
    say("h0 wiki status at home", home);
    expect(home.code, said(home)).toBe(0);
  });
});
