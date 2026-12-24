/**
 * LEAD RUNS: this suite stands a staged daemon with two faces.
 * e2e/visit-reads-a-faces-wiki — A VISIT READS ANOTHER FACE'S NAMED WIKI, SEATED BY THE HOUSEHOLD DEFAULT (`lar://B@notes/x`).
 *
 * The seated path over a real daemon on a scratch root: the steward (A, h0) stands the `notes` wiki, the household default seats the
 * engineer (B, h1), and each face wears once so its seat lands. B writes a page into notes, then A, worn with B lit, visits B's notes.
 *
 *   V1  `get title=lar://engineer@notes/<path>` and `get title=engineer:lar://notes/<path>` both return B's words and print the
 *       address `engineer:lar://notes/<path>`; that printed address reads the same record back
 *   V2  a `put` through that address lands in the engineer's wiki (the engineer reads it back, the steward named as who left it); a `delete` through it removes the page the same way; a wiki the engineer holds no seat in refuses by its name
 *   V3  the daemon stops and restarts over the same root; wearing B reads the same page with the same words, and wearing A visits again
 *
 * THE SEAT NEEDS A PERSON'S HAND: the household landing rides `share-set`, which runs on a real terminal or at the glass and refuses
 * `hand-unattested` anywhere no process chain attests one (a container's detached exec; `share-grant-reaches-face` meets the same wall
 * there). So the seated steps pass where the hand attests, and the refusal steps (V2) stand without it.
 *
 * Every answer the walk reads prints as a `[walk]` line. SKIPS LOUDLY when the built CLI or vessel stands absent. Staged only.
 */
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { existsSync, mkdirSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { openStaged, awaitRendezvous, foundStagedHearth, stageDir, type CliResult, type LarInstance } from "../harness/instance.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const CLI_BIN = join(REPO_ROOT, "packages/lares-cli/dist/src/bin/lares.js");
const NODE_DIST = join(REPO_ROOT, "packages/lararium-node/dist/src/index.js");
const TEST_DOOR = join(REPO_ROOT, "tools/unlock-test-custody.mjs");
const SLUG = "notes";
const PAGE = "ha.ka.ba/probe/visits-x";
const WORDS = `the engineer notes ${process.pid}`;

const gaps = [CLI_BIN, NODE_DIST].filter((p) => !existsSync(p)).map((p) => `built ${p} (pnpm build)`);
if (process.env["LAR_TARGET"] === "live") gaps.push("a STAGED target — this walk writes, and never writes to a live hearth");
if (gaps.length > 0) console.error(`visit-reads-a-faces-wiki: SKIPPED — missing ${gaps.join("; ")}`);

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
const visit = (title: string, more: readonly string[] = []) => lar.cli(["get", `title=${title}`, "json=false", ...more]);
/** Set where the share landing answered `hand-unattested`: no person's hand sits here, so the seated steps skip and V2 still runs. */
let unattested = false;
const printed = `engineer:lar://${SLUG}/${PAGE}`;

describe.skipIf(gaps.length > 0)("★ a visit reads a lit face's named wiki, seated by the household default ★", () => {
  beforeAll(async () => {
    const root = mkdtempSync(join(stageDir(), "lares-visit-wiki-"));
    priorHome = process.env["HOME"];
    process.env["HOME"] = join(root, "home");
    mkdirSync(process.env["HOME"], { recursive: true });
    lar = await openStaged({ root, tag: "visit-wiki", found: async (cli, staged) => { await foundStagedHearth(cli, staged, "steward", ["engineer"]); } });
    if (!(await awaitRendezvous(lar))) throw new Error(`the staged daemon reached live but bound no rendezvous:\n${lar.bootLog().slice(-800)}`);
    const p = await lar.cli(["persona", "new", "1", "name=engineer", "json=true"]);
    if (p.code !== 0) throw new Error(`persona 1 failed (${p.code})\n${p.stdout.slice(-400)}\n${p.stderr.slice(-800)}`);
    door = await import(TEST_DOOR) as typeof door;
  }, 300_000);

  afterAll(async () => {
    await lar?.stop();
    if (priorHome === undefined) delete process.env["HOME"]; else process.env["HOME"] = priorHome;
  });

  test("SETUP: the steward stands notes, each face wears once so its household seat lands, the engineer writes a page, the steward wears with the engineer lit", async () => {
    await wear(0);
    const init = await lar.cli(["wiki", "init", SLUG, "json=false"]);
    say("h0 wiki init notes", init);
    expect(init.code, said(init)).toBe(0);
    // THE HOUSEHOLD DEFAULT LANDS WITH ANY SHARE LANDING (the staged door carries no attested wear replay): a narrow share of a second
    // wiki lands the share config, and the config's household list seats every face in notes, which no entry narrows.
    const side = await lar.cli(["wiki", "init", "side", "json=false"]);
    say("h0 wiki init side", side);
    const share = await lar.cli(["wiki", "share", "side", "read=h0", "json=false"]);
    say("h0 wiki share side (the landing that carries the household default)", share);
    // ONLY ONE REFUSAL SKIPS: `share-set` asks for a person's hand by design, and a run where none attests reads that one code. Any other
    // answer, a refusal under another name included, still fails here.
    if (share.code !== 0 && /hand-unattested/.test(said(share))) {
      unattested = true;
      console.error("visit-reads-a-faces-wiki: the seated steps (V1, V3, and V2's leave) SKIP: the share landing answered hand-unattested, and it asks a person's hand. "
        + "A person runs this at their own terminal: `lares wiki share side read=h0` on a vessel with the engineer lit, then this suite. V2 still runs.");
      return;
    }
    expect(share.code, said(share)).toBe(0);
    await wear(1);
    await wear(0);
    await wear(1);
    const status = await lar.cli(["wiki", "status", `title=lar://${SLUG}/`, "json=false"]);
    say("h1 wiki status notes", status);
    const put = await lar.cli(["put", `title=${wikiTitle(SLUG, `lar:///${PAGE}`)}`, "create=true", `text=${WORDS}`, "json=false"]);
    say("h1 put into notes", put);
    expect(put.code, said(put)).toBe(0);
    const own = await lar.cli(["get", `title=${wikiTitle(SLUG, `lar:///${PAGE}`)}`, "json=false"]);
    say("h1 get its own page", own);
    expect(said(own)).toContain(WORDS);
    await wear(0);
    const roster = await lar.cli(["vessel", "roster", "skip-build=true", "json=false"]);
    say("h0 vessel roster", roster);
  }, 600_000);

  test("V1: both spellings of the visit return the engineer's words and print the engineer's full address, which reads the same record back", async (ctx) => {
    if (unattested) ctx.skip();
    const bySeat = await visit(`lar://engineer@${SLUG}/${PAGE}`);
    say("h0 get lar://engineer@notes/…", bySeat);
    expect(bySeat.code, said(bySeat)).toBe(0);
    expect(said(bySeat)).toContain(WORDS);
    expect(said(bySeat)).toContain(printed);
    const byRealm = await visit(printed);
    say("h0 get engineer:lar://notes/…", byRealm);
    expect(byRealm.code, said(byRealm)).toBe(0);
    expect(said(byRealm)).toContain(WORDS);
    expect(said(byRealm)).toContain(printed);
    expect(said(byRealm)).not.toContain("engineer@");
  }, 240_000);

  test("V2: a put through that address lands in the engineer's wiki and the engineer reads it back naming the steward; a delete through it removes the page; a wiki the engineer holds no seat in refuses by its name", async (ctx) => {
    const LEFT = `${PAGE}-left`;
    const LEFT_WORDS = `left by the steward ${process.pid}`;
    if (!unattested) {
      const put = await lar.cli(["put", `title=engineer:lar://${SLUG}/${LEFT}`, `text=${LEFT_WORDS}`, "create=true", "json=false"]);
      say("h0 put through the visit", put);
      expect(put.code, said(put)).toBe(0);
      expect(said(put)).toMatch(/landed/);
      expect(said(put)).toContain(`engineer:lar://${SLUG}/${LEFT}`);
      await wear(1);
      const back = await lar.cli(["get", `title=lar://${SLUG}/${LEFT}`, "json=false"]);
      say("h1 reads what the steward left", back);
      expect(said(back)).toContain(LEFT_WORDS);
      expect(said(back), "the page names who left it").toContain("steward");
      await wear(0);
      const gone = await lar.cli(["delete", `title=engineer:lar://${SLUG}/${LEFT}`, "json=false"]);
      say("h0 delete through the visit", gone);
      expect(gone.code, said(gone)).toBe(0);
      expect(said(gone)).toMatch(/landed/);
      await wear(1);
      const after = await lar.cli(["get", `title=lar://${SLUG}/${LEFT}`, "json=false"]);
      say("h1 reads the page the steward deleted", after);
      expect(said(after), "the delete took the page").not.toContain(LEFT_WORDS);
      await wear(0);
    } else console.error("visit-reads-a-faces-wiki: V2's leave SKIPS where no hand attests the seat; the ghost refusal still runs.");
    const ghost = await visit(`engineer:lar://ghost/${PAGE}`);
    say("h0 get a wiki the engineer holds no seat in", ghost);
    expect(ghost.code).not.toBe(0);
    expect(said(ghost)).toMatch(/cross-face-wiki-(unseated|unreached)/);
    void ctx;
  }, 600_000);

  test("V2b: a visit to the engineer's herm reads its whole floor, the house canon and TiddlyWiki's manual alike, and asks no person's hand", async () => {
    await wear(1);
    await wear(0);
    // The visited herm reads its whole floor: the house canon and TiddlyWiki's manual alike.
    for (const [page, holds] of [["ha.ka.ba/lares/api/pono/lar-uri", "lar-uri"], ["#backlinks%20Operator", "backlinks"]] as const) {
      const read = await visit(`engineer:lar://herm/${page}`);
      say(`h0 visits the engineer's herm for ${page}`, read);
      expect(read.code, said(read)).toBe(0);
      expect(said(read)).toContain(holds);
    }
  }, 240_000);

  test("V3: the daemon restarts over the same root; wearing the engineer reads the page back whole, and the steward visits again", async (ctx) => {
    if (unattested) ctx.skip();
    const { root, port } = lar;
    await lar.stopDaemonOnly();
    lar = await openStaged({ tag: "visit-wiki-2", root, port, found: async () => {} });
    if (!(await awaitRendezvous(lar))) throw new Error(`the restarted daemon bound no rendezvous:\n${lar.bootLog().slice(-800)}`);
    await wear(1);
    const own = await lar.cli(["get", `title=${wikiTitle(SLUG, `lar:///${PAGE}`)}`, "json=false"]);
    say("h1 get after the restart", own);
    expect(own.code, said(own)).toBe(0);
    expect(said(own)).toContain(WORDS);
    await wear(0);
    const again = await visit(printed);
    say("h0 visit after the restart", again);
    expect(again.code, said(again)).toBe(0);
    expect(said(again)).toContain(WORDS);
    expect(said(again)).toContain(printed);
  }, 600_000);
});
