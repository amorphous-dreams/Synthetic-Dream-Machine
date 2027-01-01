/**
 * LEAD RUNS: this suite stands a staged daemon with three faces.
 * e2e/share-grant-reaches-face — A LANDED GRANT REACHES ITS FACE (the referee walk's friction 4).
 *
 * Walked live (2026-11-21): the steward (h0) shared a house canon wiki (`elyncia-referee`, its canon sourced from the checkout's
 * `bags/`) with write to the referee (h2); the share answered landed, and h2, worn, still read `wiki-unreached` for the wiki on
 * every door, across a remount. A house canon wiki's tiddler delegated no canon (right: every face reads house canon from the
 * floor) and so handed the grantee nothing, not even the wiki's recipe tiddler, and no catalog the grantee's mount read named the
 * wiki. The walk here stands the same house on a scratch root:
 *
 *   CONTROL  before the share, h2 worn reaches no such wiki (`wiki-unreached`)
 *   RED      h0 shares the house canon wiki with write to h2; h2 worn reaches it, reads its canon, and its write lands in the
 *            wiki's working layer
 *   RED      `lares wear 2` onto the face already worn replays the landing and changes nothing more; h2 still reaches the wiki
 *   RED      a read-only grantee (h1) reaches the wiki and reads its working layer read-only; its put never lands there
 *
 * The canon source is the root's own `bags/` (a copy of the checkout's `elyncia-referee` alone), so the vessel seats the wiki as
 * house canon as the live house did. Every answer the walk reads prints as a `[walk]` line. SKIPS LOUDLY when the built CLI or
 * vessel stands absent. Staged only.
 */
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { cpSync, existsSync, mkdirSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { openStaged, awaitRendezvous, foundStagedHearth, stageDir, type CliResult, type LarInstance } from "../harness/instance.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const CLI_BIN = join(REPO_ROOT, "packages/lares-cli/dist/src/bin/lares.js");
const NODE_DIST = join(REPO_ROOT, "packages/lararium-node/dist/src/index.js");
const TEST_DOOR = join(REPO_ROOT, "tools/unlock-test-custody.mjs");
const SLUG = "elyncia-referee";

const gaps = [CLI_BIN, NODE_DIST].filter((p) => !existsSync(p)).map((p) => `built ${p} (pnpm build)`);
if (process.env["LAR_TARGET"] === "live") gaps.push("a STAGED target — this walk writes, and never writes to a live hearth");
if (gaps.length > 0) console.error(`share-grant-reaches-face: SKIPPED — missing ${gaps.join("; ")}`);

const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`.trim();
const say = (what: string, r: CliResult): void => console.log(`[walk] ${what} (rc ${r.code}): ${said(r).split("\n").slice(0, 8).join(" | ")}`);

let lar: LarInstance;
let priorHome: string | undefined;
let door: { unlockTestCustody: (root: string, act?: string, face?: number) => Promise<Record<string, unknown> | null> };
const wear = async (face: number): Promise<void> => {
  const a = await door.unlockTestCustody(lar.root, "unlock", face);
  console.log(`[walk] the test door wears h${face}: ${JSON.stringify(a)}`);
  expect(a?.["wears"]).toBe(face);
};

describe.skipIf(gaps.length > 0)("★ a landed grant reaches its face: a house canon wiki shared with write reaches its grantee ★", () => {
  beforeAll(async () => {
    const root = mkdtempSync(join(stageDir(), "lares-grant-reaches-"));
    priorHome = process.env["HOME"];
    process.env["HOME"] = join(root, "home");
    mkdirSync(process.env["HOME"], { recursive: true });
    // THE CANON SOURCE: the root's own bags/, holding the referee's wiki alone, so the vessel seats it as house canon.
    cpSync(join(REPO_ROOT, "bags", SLUG), join(root, "bags", SLUG), { recursive: true });
    // THE FACES FOUND IN THE ONE FOUNDING ACT (no client opens the vessel key): `persona new` then names and pours each on the
    // standing vessel.
    lar = await openStaged({ root, tag: "grant-reaches", found: async (cli, staged) => { await foundStagedHearth(cli, staged, "steward", ["engineer", "referee"]); } });
    if (!(await awaitRendezvous(lar))) throw new Error(`the staged daemon reached live but bound no rendezvous:\n${lar.bootLog().slice(-800)}`);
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

  test("CONTROL: the steward stands the wiki; before any share the referee reaches no such wiki", async () => {
    await wear(0);
    const init = await lar.cli(["put", `title=${SLUG}:lar:///`, "create=true", "json=false"]);
    say("h0 makes the wiki", init);
    expect(init.code, said(init)).toBe(0);
    await wear(2);
    const status = await lar.cli(["wiki", "status", `title=lar://${SLUG}/`, "json=false"]);
    say("h2 wiki status before the share", status);
    expect(status.code).not.toBe(0);
    // An address naming a wiki this face's island book never bound refuses at the address, before any wiki opens.
    expect(said(status)).toMatch(/address-out-of-reach: .*names the island elyncia-referee/);
  });

  test("RED: the steward shares the house canon wiki with write to the referee; the referee, worn, reaches it and its write lands in the wiki's working layer", async () => {
    await wear(0);
    const share = await lar.cli(["wiki", "share", SLUG, "read=h0 h2", "write=h2", "json=false"]);
    say("h0 wiki share", share);
    expect(share.code, said(share)).toBe(0);
    expect(said(share), "the house canon wiki's hand-over lands whole beside the seat, and nothing waits").toMatch(/landed: 1 grant\(s\)(?!; \d+ wait)/);
    await wear(2);
    const status = await lar.cli(["wiki", "status", `title=lar://${SLUG}/`, "json=false"]);
    say("h2 wiki status after the share", status);
    expect(status.code, said(status)).toBe(0);
    expect(said(status)).toMatch(new RegExp(`read-only\\s+lar:///ha\\.ka\\.ba/bags/${SLUG}`));
    expect(said(status)).toMatch(new RegExp(`read \\+ write lar:///ha\\.ka\\.ba/wikis/${SLUG}/working\\s+<- a write lands here`));
    const put = await lar.cli(["put", `title=${wikiTitle(SLUG, "Referee smoke")}`, "create=true", "text=the referee writes here", "json=false"]);
    say("h2 put", put);
    expect(put.code, said(put)).toBe(0);
    expect(said(put)).toMatch(new RegExp(`in lar:///ha\\.ka\\.ba/wikis/${SLUG}/working`));
  });

  test("RED: a wear onto the face already worn replays the landing and moves nothing more; the referee still reaches the wiki", async () => {
    await wear(2);
    // The test door wears a face and lands no share: the command's first wear lands what waited, and its second one replays.
    say("h2 lares wear 2, landing", await lar.cli(["wear", "2", "json=false"]));
    const again = await lar.cli(["wear", "2", "json=false"]);
    say("h2 lares wear 2 (worn already)", again);
    expect(again.code, said(again)).toBe(0);
    expect(said(again)).toMatch(/stands worn already/);
    expect(said(again), "a replay over a landed share names no move").not.toMatch(/shares: /);
    const get = await lar.cli(["get", `title=${wikiTitle(SLUG, "Referee smoke")}`, "json=false"]);
    say("h2 get", get);
    expect(get.code, said(get)).toBe(0);
    expect(said(get)).toMatch(/the referee writes here/);
  });

  // THE HOUSE'S STANDING DESIGN for a face with no writer's seat (the rite's `layer: personal` for the referee): its put never
  // touches the shared working layer and lands in its own personal layer instead. The walk reads that the working layer refuses it.
  test("RED: a READ-ONLY grantee reaches the wiki and reads its working layer read-only; its put never lands there (its own personal layer takes it)", async () => {
    await wear(0);
    const share = await lar.cli(["wiki", "share", SLUG, "read=h1", "json=false"]);
    say("h0 wiki share --read h1", share);
    expect(share.code, said(share)).toBe(0);
    await wear(1);
    const status = await lar.cli(["wiki", "status", `title=lar://${SLUG}/`, "json=false"]);
    say("h1 wiki status (a reader)", status);
    expect(status.code, said(status)).toBe(0);
    expect(said(status)).toMatch(new RegExp(`read-only\\s+lar:///ha\\.ka\\.ba/wikis/${SLUG}/working`));
    const get = await lar.cli(["get", `title=${wikiTitle(SLUG, "Referee smoke")}`, "json=false"]);
    say("h1 get (a reader)", get);
    expect(get.code, said(get)).toBe(0);
    expect(said(get)).toMatch(/the referee writes here/);
    const put = await lar.cli(["put", `title=${wikiTitle(SLUG, "Engineer smoke")}`, "create=true", "text=a reader tries to write", "json=false"]);
    say("h1 put (a reader)", put);
    expect(said(status), "the reader's writes land in the reader's own layer").toMatch(new RegExp(`read \\+ write\\s+lar:///ha\\.ka\\.ba/wikis/${SLUG}/personal\\s+<- a write lands here`));
    expect(said(put)).not.toMatch(new RegExp(`in lar:///ha\\.ka\\.ba/wikis/${SLUG}/working`));
    expect(said(put)).toMatch(new RegExp(`in lar:///ha\\.ka\\.ba/wikis/${SLUG}/personal`));
    // The writer reads the shared working layer and finds no record of the reader's there.
    await wear(2);
    const theirs = await lar.cli(["get", `title=${wikiTitle(SLUG, "Engineer smoke")}`, "json=false"]);
    say("h2 get of the reader's title", theirs);
    expect(said(theirs)).not.toMatch(new RegExp(`bag: lar:///ha\\.ka\\.ba/wikis/${SLUG}/working`));
  });

  // A WEAR AMONG FACES THAT STAND LIT moves the pointer alone, through the vessel's own process and the person's own command.
  test("RED: a person turns between two lit faces by `lares wear`; no wiki closes, no composition stands again, and each face keeps its own page and its own half-typed draft", async () => {
    const page = "The same title", draft = "Draft of 'The same title'";
    const lares = async (...argv: string[]): Promise<string> => { const r = await lar.cli([...argv, "json=false"]); say(argv.join(" "), r); expect(r.code, said(r)).toBe(0); return said(r); };
    // THE STEWARD ALONE READS THE HOUSE'S LIVE CANON in this staged root, so its wear composes whole; the two guests read the same floor.
    for (const face of [1, 2]) { await lares("wear", String(face)); await lares("put", `title=${page}`, "create=true", `text=written by h${face}`); }
    await lares("wear", "1");
    await lares("put", `title=${draft}`, "create=true", "text=half a sent");
    const from = lar.bootLog().length, took: number[] = [];
    for (const face of [2, 1, 2, 1]) {
      const startedAt = performance.now();
      await lares("wear", String(face));
      took.push(Math.round(performance.now() - startedAt));
      expect(await lares("get", `title=${page}`)).toContain(`written by h${face}`);
      const half = said(await lar.cli(["get", `title=${draft}`, "json=false"]));
      if (face === 1) expect(half).toContain("half a sent"); else expect(half).not.toContain("half a sent");
    }
    const log = lar.bootLog().slice(from);
    const wears = log.split("\n").filter((line) => line.includes("[wear]"));
    console.log(`[measured] four \`lares wear\` commands, command line and all: ${took.join(", ")} ms\n${wears.join("\n")}`);
    expect(wears.filter((line) => line.includes("worn in place"))).toHaveLength(4);
    expect(log, "no seat turned and nothing composed again").not.toMatch(/composes whole|the seat followed/);
  });
});
