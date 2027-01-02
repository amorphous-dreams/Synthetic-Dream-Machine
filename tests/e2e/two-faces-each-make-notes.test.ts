/**
 * LEAD RUNS: this suite stands a staged daemon with two faces.
 * e2e/two-faces-each-make-notes — TWO FACES OF ONE HOUSE EACH MAKE A WIKI OF ONE WORD, and neither one's words reach the other's.
 *
 * The steward (h0) makes `notes` and writes a page; the engineer (h1) makes its own `notes` and writes another. Each wear pours the
 * worn face's folders, so a shared folder would carry one face's page into the other's wiki.
 *
 *   T1  each face reads its own page and never the other's, across two rounds of wears
 *   T2  the steward's page rests in the realm's folder, the engineer's in the engineer's own root, and neither folder holds both
 *   T3  the realm label still names the steward as the founder
 *   T4  the engineer's pour names the steward's folder as another maker's, never as a folder that failed to pour
 *   T5  the steward shares its `notes`: the engineer opens both, `lar://notes/` its own and the steward's by the address the survey prints, and a
 *       word written in each stays in each, for both faces, on disk and through the door. Sharing takes a person's hand, so this leg
 *       skips by name under an AI launcher and runs in CI.
 *
 * SKIPS LOUDLY when the built CLI or vessel stands absent. Staged only.
 */
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { nameSeatSkip, seatLaunched } from "../harness/seat-launch.js";
import { openStaged, awaitRendezvous, foundStagedHearth, stageDir, type CliResult, type LarInstance } from "../harness/instance.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const CLI_BIN = join(REPO_ROOT, "packages/lares-cli/dist/src/bin/lares.js");
const NODE_DIST = join(REPO_ROOT, "packages/lararium-node/dist/src/index.js");
const TEST_DOOR = join(REPO_ROOT, "tools/unlock-test-custody.mjs");
const SLUG = "notes", PAGE = "ha.ka.ba/probe/whose";
const PAGES = [0, 1].map((face) => ({ title: wikiTitle(SLUG, `lar:///${PAGE}-h${face}`), words: `words of face ${face} ${process.pid}` }));

const gaps = [CLI_BIN, NODE_DIST].filter((p) => !existsSync(p)).map((p) => `built ${p} (pnpm build)`);
if (process.env["LAR_TARGET"] === "live") gaps.push("a STAGED target — this walk writes, and never writes to a live hearth");
if (gaps.length > 0) console.error(`two-faces-each-make-notes: SKIPPED — missing ${gaps.join("; ")}`);

const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`.trim();
const say = (what: string, r: CliResult): void => console.log(`[walk] ${what} (rc ${r.code}): ${said(r).split("\n").slice(0, 8).join(" | ")}`);
/** Every file's words under a folder, a set-aside git tree left out; empty where the folder stands nowhere. */
const wordsUnder = (dir: string): string => !existsSync(dir) ? "" : readdirSync(dir).filter((n) => n !== ".git")
  .map((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? wordsUnder(p) : readFileSync(p, "utf8"); }).join("\n");

let lar: LarInstance;
let priorHome: string | undefined;
let door: { unlockTestCustody: (root: string, act?: string, face?: number) => Promise<Record<string, unknown> | null> };
const wear = async (face: number): Promise<void> => {
  const a = await door.unlockTestCustody(lar.root, "unlock", face);
  console.log(`[walk] the test door wears h${face}: ${JSON.stringify(a)}`);
  expect(a?.["wears"]).toBe(face);
};

describe.skipIf(gaps.length > 0)("★ two faces of one house each make a `notes` ★", () => {
  beforeAll(async () => {
    nameSeatSkip("two-faces-each-make-notes", ["T5 the steward shares its notes, and the engineer holds both"]);
    const root = mkdtempSync(join(stageDir(), "lares-two-notes-"));
    priorHome = process.env["HOME"];
    process.env["HOME"] = join(root, "home");
    mkdirSync(process.env["HOME"], { recursive: true });
    lar = await openStaged({ root, tag: "two-notes", found: async (cli, staged) => { await foundStagedHearth(cli, staged, "steward", ["engineer"]); } });
    if (!(await awaitRendezvous(lar))) throw new Error(`the staged daemon reached live but bound no rendezvous:\n${lar.bootLog().slice(-800)}`);
    const p = await lar.cli(["persona", "new", "1", "name=engineer", "json=true"]);
    if (p.code !== 0) throw new Error(`persona 1 failed (${p.code})\n${p.stdout.slice(-400)}\n${p.stderr.slice(-800)}`);
    door = await import(TEST_DOOR) as typeof door;
  });

  afterAll(async () => {
    await lar?.stop();
    if (priorHome === undefined) delete process.env["HOME"]; else process.env["HOME"] = priorHome;
  });

  test("SETUP: each face, worn, makes its own notes and writes a page there", async () => {
    for (const face of [0, 1]) {
      await wear(face);
      const init = await lar.cli(["put", `title=${SLUG}:lar:///`, "create=true", "json=false"]);
      say(`h${face} makes the wiki notes`, init);
      expect(init.code, said(init)).toBe(0);
      if (face === 1) expect(said(init), "the second maker hears of the first, and gets one of its own").toContain("steward:lar://notes/ goes by this word too; yours stands beside it");
      const put = await lar.cli(["put", `title=${PAGES[face]!.title}`, "create=true", `text=${PAGES[face]!.words}`, "json=false"]);
      say(`h${face} put`, put);
      expect(put.code, said(put)).toBe(0);
    }
  });

  test("T1: each face reads its own page and never the other's, across two rounds of wears", async () => {
    for (const face of [0, 1, 0, 1]) {
      await wear(face);
      const own = await lar.cli(["get", `title=${PAGES[face]!.title}`, "json=false"]);
      say(`h${face} reads its own`, own);
      expect(said(own)).toContain(PAGES[face]!.words);
      const other = await lar.cli(["get", `title=${PAGES[1 - face]!.title}`, "json=false"]);
      say(`h${face} asks for the other's`, other);
      expect(said(other)).not.toContain(PAGES[1 - face]!.words);
    }
  });

  test("T2, T3: each page rests in its maker's folder alone, and the label keeps its founder", () => {
    const realm = wordsUnder(join(lar.root, "realms", SLUG, "wikis", SLUG)), own = wordsUnder(join(lar.root, "faces", "engineer", "wikis", SLUG));
    expect([realm.includes(PAGES[0]!.words), realm.includes(PAGES[1]!.words)], "the realm's folder").toEqual([true, false]);
    expect([own.includes(PAGES[0]!.words), own.includes(PAGES[1]!.words)], "the engineer's own folder").toEqual([false, true]);
    const label = JSON.parse(readFileSync(join(lar.root, "config", "realm-labels", `${SLUG}.json`), "utf8")) as { realms: Array<{ slug: string; owner?: string }> };
    const founder = label.realms.find((r) => r.slug === SLUG)!.owner!;
    expect((JSON.parse(readFileSync(join(lar.root, "config", "face-labels", `${founder}.json`), "utf8")) as { petname: string }).petname).toBe("steward");
  });

  test("T4: the engineer's pour names the steward's folder as another maker's, never as one that failed", () => {
    // The pour may meet the folder before the engineer makes its own or after; either way it says whose the folder reads as.
    expect(lar.bootLog()).toMatch(new RegExp(`realms/${SLUG}/wikis/${SLUG}: (this folder holds another maker's "${SLUG}"|"${SLUG}" waits for its owner steward|"${SLUG}" belongs to steward, whose own engine pours this folder)`));
    expect(lar.bootLog()).not.toContain(`realms/${SLUG}/wikis/${SLUG}: no road pours it`);
  });

  test("T4b RED: a visit to the engineer's notes opens the engineer's, though the steward calls a wiki notes too", async () => {
    await wear(0);
    const theirs = await lar.cli(["get", `title=${PAGES[1]!.title.replace("lar://", "engineer:lar://")}`, "json=false"]);
    say("h0 visits the engineer's notes", theirs);
    expect(said(theirs)).toContain(PAGES[1]!.words);
  });

  test.skipIf(seatLaunched)("T5: shared, both open to the engineer, and a word written in each stays in each", async () => {
    let steward = "";
    const theirs = (page: string): string => wikiTitle(steward, `lar:///${PAGE}-${page}`), mine = (page: string): string => wikiTitle(SLUG, `lar:///${PAGE}-${page}`);
    const get = async (title: string): Promise<string> => said(await lar.cli(["get", `title=${title}`, "json=false"]));
    const put = async (title: string, words: string): Promise<void> => { const did = await lar.cli(["put", `title=${title}`, "create=true", `text=${words}`, "json=false"]); expect(did.code, said(did)).toBe(0); };
    await wear(0);
    const shared = await lar.cli(["wiki", "share", SLUG, "read=h1", "write=h1", `handle=${SLUG}`, "json=false"]);
    say("h0 shares notes", shared);
    expect(shared.code, said(shared)).toBe(0);
    await wear(1);
    const survey = said(await lar.cli(["wiki", "status", "json=false"]));
    steward = /\(shared by [^\n]*(?:\n\s+↳[^\n]*)*?goes by notes too; lar:\/\/(id-[a-z0-9]{26})\/ opens this one/.exec(survey)?.[1] ?? "";
    expect(steward, `the survey tells the engineer a second notes arrived, and what opens it: ${survey}`).not.toBe("");
    expect(await get(theirs("h0"))).toContain(PAGES[0]!.words);
    expect(await get(mine("h1"))).toContain(PAGES[1]!.words);
    expect(await get(mine("h0")), "the steward's page never shows under my own word").not.toContain(PAGES[0]!.words);
    await put(theirs("in-theirs"), "the engineer's word in the steward's notes");
    await put(mine("in-mine"), "the engineer's word in its own notes");
    await wear(0);
    expect(await get(mine("in-theirs"))).toContain("the engineer's word in the steward's notes");
    expect(await get(mine("in-mine"))).not.toContain("the engineer's word in its own notes");
    const realm = wordsUnder(join(lar.root, "realms", SLUG, "wikis", SLUG)), own = wordsUnder(join(lar.root, "faces", "engineer", "wikis", SLUG));
    expect([realm.includes("word in the steward's notes"), realm.includes("word in its own notes")]).toEqual([true, false]);
    expect([own.includes("word in the steward's notes"), own.includes("word in its own notes")]).toEqual([false, true]);
  });
});
