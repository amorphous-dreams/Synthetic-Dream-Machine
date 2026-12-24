/**
 * THE CROSSROADS STANDS IN THE HERM REALM (operator ruling 2026-12-24): `herm:lar://crossroads/`, one page book every hand on the
 * vessel reads and writes, and every vessel of one Nexus opens the same pages.
 *
 *   C1  a page one face saves reads back under a second face, and rests at realms/herm/wikis/crossroads/
 *   C2  the pages survive a restart, and the disk shows them once
 *   C3  no daemon wiki holds them: the page answers `not-found` at the face's own wiki
 *   C4  a second vessel of the Nexus reads the page, and its own page reads back at the first
 *
 * Both vessels found on a seed OLDER than these wikis: its list names neither the herm nor the crossroads.
 */
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { openStaged, openStagedJoinee, stageDir, type CliResult, type LarInstance, type StagedJoinee } from "../harness/instance.js";

const DOOR = join(new URL("../..", import.meta.url).pathname, "tools/unlock-test-custody.mjs");
const PAGE = "ha.ka.ba/probe/crossroads-page", HERE = `herm:lar://crossroads/${PAGE}`;
const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`.trim();
const get = (at: LarInstance, title: string) => at.cli(["get", `title=${title}`, "json=true"]);
const put = (at: LarInstance, title: string, text: string) => at.cli(["put", `title=${title}`, `text=${text}`, "json=true"]);
/** Ask until the page carries `words`; the last answer stands where it never does. */
async function until(at: LarInstance, title: string, words: string): Promise<string> {
  let out = "";
  for (let i = 0; i < 30; i++) { out = said(await get(at, title)); if (out.includes(words)) return out; await new Promise((r) => setTimeout(r, 1000)); }
  return out;
}

/** A seed as it read before the place wikis joined it. */
function olderSeed(root: string): void {
  const file = join(root, "genesis", "seed.json"), seed = JSON.parse(readFileSync(file, "utf8")) as { tiddlers: Record<string, unknown> };
  for (const slug of ["herm", "crossroads"]) {
    expect(seed.tiddlers).toHaveProperty([`lar:///ha.ka.ba/bags/floor/recipes/${slug}`]);
    delete seed.tiddlers[`lar:///ha.ka.ba/bags/floor/recipes/${slug}`];
  }
  writeFileSync(file, JSON.stringify(seed));
}

describe.skipIf(process.env["LAR_TARGET"] === "live")("the crossroads wiki", () => {
  let pair: StagedJoinee, A: LarInstance, priorHome: string | undefined, priorGenesis: string | undefined;
  let door: { unlockTestCustody: (root: string, act?: string, face?: number) => Promise<Record<string, unknown> | null> };
  const wear = async (face: number): Promise<void> => { expect((await door.unlockTestCustody(A.root, "unlock", face))?.["wears"]).toBe(face); };

  beforeAll(async () => {
    priorHome = process.env["HOME"];
    priorGenesis = process.env["LAR_GENESIS"];
    delete process.env["LAR_GENESIS"];   // a named seed outranks the one this house carries
    process.env["HOME"] = join(mkdtempSync(join(stageDir(), "crossroads-home-")), "home");
    mkdirSync(process.env["HOME"], { recursive: true });
    pair = await openStagedJoinee({ tag: "crossroads", facesA: ["engineer"], seedA: olderSeed, afterA: async (a) => {
      const p = await a.cli(["persona", "new", "1", "name=engineer", "json=true"]);
      expect(p.code, said(p)).toBe(0);
    } });
    A = pair.A;
    door = await import(DOOR) as typeof door;
  }, 600_000);
  afterAll(async () => { if (A !== pair?.A) await A?.stop(); await pair?.stop();   // C2 stands a second daemon on A's root, which the pair never held
    if (priorHome === undefined) delete process.env["HOME"]; else process.env["HOME"] = priorHome; if (priorGenesis !== undefined) process.env["LAR_GENESIS"] = priorGenesis; }, 120_000);

  test("the founding wrote neither wiki into its floor", async () => {
    const held = await A.cli(["get", "filter=[prefix[lar:///ha.ka.ba/bags/floor/recipes/]]", "json=true"]);
    expect((held.json?.["data"] as { titles?: string[] } | undefined)?.titles, said(held)).toEqual(["lar:///ha.ka.ba/bags/floor/recipes/lararium"]);
  }, 60_000);

  // FIRST, while the link the join dialed still stands: wearing a face re-stands the vessel and drops it.
  test("C4 a second vessel of the Nexus opens the same pages, both ways", async () => {
    expect(pair.B, pair.joinGate ?? "").not.toBeNull();
    const saved = await put(A, `lar://crossroads/${PAGE}-from-a`, "WORDS-FROM-A");
    expect(saved.code, said(saved)).toBe(0);
    expect(await until(pair.B!, `${HERE}-from-a`, "WORDS-FROM-A")).toContain("WORDS-FROM-A");
    const from = await put(pair.B!, `lar://crossroads/${PAGE}-from-b`, "WORDS-FROM-B");
    expect(from.code, said(from)).toBe(0);
    expect(await until(A, `${HERE}-from-b`, "WORDS-FROM-B")).toContain("WORDS-FROM-B");
  }, 300_000);

  test("C1 C3 two faces share the pages, the herm realm's folder holds them, and no daemon wiki does", async () => {
    await wear(0);
    const saved = await put(A, `lar://crossroads/${PAGE}`, "FIRST-WORDS");
    expect(saved.code, said(saved)).toBe(0);
    expect(said(await get(A, `lar:///${PAGE}`)), "the face's own wiki stacks no crossroads").not.toContain("FIRST-WORDS");
    await wear(1);
    expect(said(await get(A, HERE))).toContain("FIRST-WORDS");
    const second = await put(A, `lar://crossroads/${PAGE}-second`, "SECOND-WORDS");
    expect(second.code, said(second)).toBe(0);
    await wear(0);
    expect(said(await get(A, `${HERE}-second`))).toContain("SECOND-WORDS");
    const files = join(A.root, "realms", "herm", "wikis", "crossroads");
    await expect.poll(() => [PAGE, `${PAGE}-second`].map((p) => [".mem", ".tid"].map((x) => join(files, p + x)).find(existsSync)).map((f) => (f ? readFileSync(f, "utf8") : "")).join("\n"), { timeout: 30_000 })
      .toMatch(/FIRST-WORDS[^]*SECOND-WORDS/);
  }, 300_000);

  test("C2 the pages survive a restart", async () => {
    const { root, port } = A;
    await A.stopDaemonOnly();
    A = await openStaged({ root, port, found: async () => {} });
    expect(await until(A, HERE, "FIRST-WORDS")).toContain("FIRST-WORDS");
  }, 300_000);
});
