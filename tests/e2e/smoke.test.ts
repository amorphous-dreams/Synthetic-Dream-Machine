/**
 * e2e/smoke — the first stable harness layer. Codifies the 2026-06-10 live
 * witnesses as repeatable assertions, driven through the REAL lares CLI
 * against a staged (or live) instance. Current canon only:
 *
 *   1. the vessel boots to live with the lares hearth wiki seated (quine default)
 *   2. the vessel catalog carries the operator-minted lares-bag pointer
 *   3. LOAD feeds the hearth carrier-borne (boot meme → 17 records)
 *   4. a place made + add-bag write the user registry (catalog composition lane)
 *
 * Staged-only tests guard on instance.mode — a LIVE target never gets reset,
 * re-seeded, or asserted against genesis state.
 *
 * THE BOOT LOG IS READ AS IT GROWS, NEVER AS ONE SNAPSHOT. The harness resolves `targetInstance()` on
 * `phase → live`; the `live — wiki:` line and the catalog's operator-mint lares-bag record land a beat after
 * that, and under whole-set load the beat outlasts a test's first read. So test 1 waits on its causal line
 * in the vessel's own log, and test 2 waits until the catalog doc's STORED history holds the record. Each
 * wait ends on its event; its ceiling bounds a hang and nothing else, and a miss names what never arrived.
 */

import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { stagedTarget, targetInstance, bootDocUrl, readStagedAtRest, type LarInstance } from "../harness/instance.js";
import { memeticWikitextDeserializer } from "../../packages/lararium-tw5/src/deserializer.js";
import { realmStandingDocUrl } from "../../packages/lararium-mesh/src/realm-bag.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const BOOT_MEME = join(REPO_ROOT, "bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem");
const BOOT_URI  = "lar:///ha.ka.ba/lares/api/noosphere-boot";
const LARES_URI = "lar:///ha.ka.ba/bags/lararium";

let lar: LarInstance;

beforeAll(async () => { lar = await targetInstance(); });
afterAll(async () => { await lar.stop(); });

/** A hang guard for each wait below: past it the wait fails and names what it waited on. */
const WAIT_CEILING_MS = 55_000;
/** How often a wait re-reads a source that grows on its own (the log buffer, the stored doc). It paces reads; it never decides. */
const READ_PACE_MS = 100;

/**
 * Wait until the vessel's own log holds `line`. The log is the vessel's stdout as the harness captures it, so the
 * wait re-reads the growing buffer and ends the moment the line lands. Past the ceiling it fails NAMING the line.
 */
async function untilLogLine(instance: LarInstance, line: RegExp, ceilingMs = WAIT_CEILING_MS): Promise<string> {
  const deadline = Date.now() + ceilingMs;
  for (;;) {
    const hit = line.exec(instance.bootLog());
    if (hit) return hit[0];
    if (Date.now() > deadline) {
      throw new Error(`the vessel's log never printed ${String(line)} within ${ceilingMs}ms; its tail:\n${instance.bootLog().slice(-800)}`);
    }
    await new Promise((r) => setTimeout(r, READ_PACE_MS));
  }
}

type FloorRecord = { tiddler?: { text?: string }; meta?: { authority?: string } };

/**
 * Wait until the catalog doc's STORED history names the Kahu realm's standing registration for `bag` (the live system
 * documents rest in the realm, never in a catalog entry), and answer the document url it names plus whether a catalog entry
 * ALSO names the bag. Each read opens a copy of the vessel's own store through the place's hive (`readStagedAtRest`).
 */
async function untilRealmNames(instance: LarInstance, catalogUrl: string, bag: string, ceilingMs = WAIT_CEILING_MS): Promise<{ docUrl: string; catalogEntry: boolean }> {
  const deadline = Date.now() + ceilingMs;
  let last = "no read ran";
  for (;;) {
    try {
      const named = await readStagedAtRest(instance, async (repo) => {
        const doc = (await repo.find(catalogUrl as never)).doc() as { tiddlers?: Record<string, FloorRecord> };
        const docUrl = realmStandingDocUrl(doc as never, bag);
        return docUrl ? { docUrl, catalogEntry: doc?.tiddlers?.[bag] !== undefined } : null;
      });
      if (named) return named;
      last = "the stored doc names no registration yet";
    } catch (e) { last = String(e); /* the stored doc is not yet loadable: the next read sees what has landed since */ }
    if (Date.now() > deadline) throw new Error(`the stored catalog doc ${catalogUrl} never named a realm registration for ${bag} within ${ceilingMs}ms: ${last}`);
    await new Promise((r) => setTimeout(r, READ_PACE_MS * 5));
  }
}

describe.skipIf(!stagedTarget)("smoke — the vessel stands", () => {
  test("staged vessel reaches live with the lares hearth wiki seated", async () => {
    expect(lar.bootLog()).toContain("phase → live");
    expect(await untilLogLine(lar, /live — wiki: herm/)).toMatch(/live — wiki: herm/);
  });

  test("the Kahu realm names the live lares document, and no catalog entry does", async () => {
    await untilLogLine(lar, /catalog:\s+automerge:[A-Za-z0-9]+/);
    const catalogUrl = bootDocUrl(lar, "catalog");
    expect(catalogUrl).toBeTruthy();
    const named = await untilRealmNames(lar, catalogUrl!, LARES_URI);
    expect(named.docUrl).toMatch(/^automerge:/);
    // CONTROL: the catalog entry that once named it retired with slice 3
    expect(named.catalogEntry).toBe(false);
  });

  test("CONTROL: a wait on a line the vessel never prints fails, naming the line", async () => {
    await expect(untilLogLine(lar, /a line no vessel prints/, 300)).rejects.toThrow(/never printed \/a line no vessel prints\//);
  });
});

describe.skipIf(!stagedTarget)("smoke — residency canon through the real CLI", () => {
  test("LOAD feeds the hearth carrier-borne: boot meme → parent + every ahu child", async () => {
    const working = "lar:///ha.ka.ba/wikis/herm/working";
    const r = await lar.cli(["lar:///carriage.bag.loads", `source-uri=${BOOT_MEME}`, `to=${working}`, "yes=true", "json=true"]);
    expect(r.json?.["ok"]).toBe(true);
    const data = r.json?.["data"] as { count: number; titles: string[] };
    // DERIVE FROM THE DESERIALIZER, never from a formula over the source. `1 + ahuCount` encoded a
    // model — parent plus one record per ahu — that the D-lift changed under it: four positional parts
    // of a carrier became records of their own, so the boot meme now yields 22 where the formula says
    // 20. A count the membrane computes cannot drift from the membrane.
    const expected = memeticWikitextDeserializer(readFileSync(BOOT_MEME, "utf8"), { title: BOOT_URI }).length;
    expect(data.count).toBe(expected);
    expect(data.titles).toContain("lar:///ha.ka.ba/lares/api/noosphere-boot");
    expect(data.titles).toContain("lar:///ha.ka.ba/lares/api/noosphere-boot#/exchange-protocol");
  });

  test("RED: a word no seat holds refuses by name and the house stays open; CONTROL: a put whose words hold spaces lands", async () => {
    const stray = await lar.cli(["vault", "lock", "1"]);
    expect([stray.code, stray.stderr.includes("word-unseated")], stray.stderr).toEqual([2, true]);
    expect((await lar.cli(["vault", "status"])).stdout).toContain("HELD by the standing vessel");
    const put = await lar.cli(["put", "title=lar:///ha.ka.ba/notes/a-plain-note", "text=the house still opens", "create=true", "json=true"]);
    expect(put.json?.["ok"], JSON.stringify(put.json)).toBe(true);
  });

  test("LOAD refuses a carrier-less gesture loudly (islands never fetch)", async () => {
    const r = await lar.cli(["lar:///carriage.bag.loads", "source-uri=https://example.org/nope", "to=lar:///ha.ka.ba/wikis/herm/working", "yes=true", "json=true"]);
    expect(r.json?.["ok"]).toBe(false);
    // The CLI's error rides a STRUCTURED envelope — `{ code, message, hint? }`. Stringifying the whole
    // object yields "[object Object]", which matches no assertion and names no cause.
    const err = r.json?.["error"] as { message?: string } | string | undefined;
    expect(typeof err === "string" ? err : (err?.message ?? "")).toMatch(/no carriers/);
  });

  test("LOAD into canon refuses and names the herm, where the edit rests", async () => {
    const r = await lar.cli(["lar:///carriage.bag.loads", `source-uri=${BOOT_MEME}`, `to=${LARES_URI}`, "yes=true", "json=true"]);
    expect(r.json?.["ok"]).toBe(false);
    const err = r.json?.["error"] as { message?: string } | undefined;
    expect(err?.message).toMatch(/canon-rests-in-git/);
    expect(err?.message).toContain("lar://herm/");
  });

  test("a place made + add-bag compose the user registry", async () => {
    const g = await lar.cli(["put", "title=garden:lar:///", "create=true", "json=true"]);
    expect(g.json?.["ok"]).toBe(true);
    expect((g.json?.["data"] as { recipeUri?: string })?.recipeUri).toMatch(/recipes\/id-[a-z0-9]+$/);
    const v = await lar.cli(["put", "title=grove:lar:///", "create=true", "json=true"]);
    expect(v.json?.["ok"]).toBe(true);
    const grove = String((v.json?.["data"] as { slug?: string })?.slug);
    expect(grove).toMatch(/^id-/);

    const a = await lar.cli(["wiki", "add-bag", "garden", "grove", "json=true"]);
    expect(a.json?.["ok"], JSON.stringify(a.json)).toBe(true);
    const data = a.json?.["data"] as { status?: string; stack?: string[] };
    expect(data?.status).toBe("added");
    expect(data?.stack).toContain(`lar:///ha.ka.ba/bags/${grove}`);
  });

  test("bag stats answers with the operator's real identity (no placeholder DID)", async () => {
    const r = await lar.cli(["wiki", "status"]);
    expect(r.code).toBe(0);
    expect(r.stdout + r.stderr).not.toMatch(/bad hex length/);
  });
});

describe("smoke — any target (live-safe reads)", () => {
  test("lares vessel read answers from the targeted instance", async () => {
    const r = await lar.cli(["vessel", "read", "json=true"]);
    // A read of local instance health; ok on both modes, and the gesture
    // mutates nothing — the one assertion a LIVE hearth always tolerates.
    expect(r.code).toBe(0);
  });
});
