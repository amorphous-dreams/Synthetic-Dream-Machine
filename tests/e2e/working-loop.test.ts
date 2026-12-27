/**
 * e2e/working-loop — the herm's shared working layer and the canon shore above it.
 *
 * Residency verbs run IN the active wiki island over ITS composite (where the
 * per-wiki working layer + canon both live), commanded via `lares lar://herm/carriage.*`
 * (→ the `wiki-act` forwarder → placeWikiVerb); the admin never reaches the
 * per-fingerprint working binding.
 *
 *   W1 — LOAD --to wikis/herm/working, by lar://herm/ → the carrier projects to the
 *        herm's shared working layer, realms/herm/wikis/herm/ (the working write-layer disk surface).
 *   W2 — MOVE wikis/herm/working → bags/lararium, by lar://herm/, refuses: canon moves by the checkout alone, so the refusal names
 *        the offer, and the carrier stays where it rested. `book-put-then-promote` walks a promotion into a wiki's own canon.
 *
 * THE FED CARRIER IS ONE THE FLOOR NEVER HELD (floor-overlay: a write whose record equals its floor record clears the
 * overlay entry, so the floor answers beneath and no canon byte rests twice). The checkout's own boot seed would land
 * in bags/lararium as a cleared entry and mirror nothing; a renamed copy lands live, so the promotion mirrors.
 */

import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { stagedTarget, targetInstance, wikiWorkspaceDir, type LarInstance } from "../harness/instance.js";
import { freshCarrierOf } from "../harness/promote.js";

/** The boot seed, by its house address: the harness finds its carrier through the house's canon walk. */
const BOOT_MEME = "lar:///ha.ka.ba/lares/api/noosphere-boot";
const BOOT_URI  = "lar:///ha.ka.ba/lares/api/working-loop-probe";
const WORKING   = "lar:///ha.ka.ba/wikis/herm/working";
const CANON     = "lar:///ha.ka.ba/bags/lararium";
const REL = "ha.ka.ba/lares/api/working-loop-probe.mem";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let lar: LarInstance;

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

/** True once the probe carrier appears (want=true) / vanishes (want=false) under dir. */
async function awaitCarrier(dir: string, want: boolean, timeoutMs = 45_000): Promise<boolean> {
  const start = Date.now();
  for (;;) {
    const present = walk(dir).some((f) => f.endsWith("working-loop-probe.mem"));
    if (present === want) return true;
    if (Date.now() - start > timeoutMs) return false;
    await sleep(500);
  }
}

beforeAll(async () => { lar = await targetInstance(); });
afterAll(async () => { await lar.stop(); });

describe.skipIf(!stagedTarget)("the working layer and the canon shore (island-local, by the act's address)", () => {
  test("W1 — LOAD --to working by lar://herm/ projects to wikis/ (the live write layer)", async () => {
    const r = await lar.cli(["lar://herm/carriage.bag.loads", `source-uri=${freshCarrierOf(BOOT_MEME, "noosphere-boot", "working-loop-probe")}`, `to=${WORKING}`, "yes=true", "json=true"]);
    expect(r.json?.["ok"], `LOAD --to working by lar://herm/ failed: ${JSON.stringify(r.json)}`).toBe(true);
    expect(await awaitCarrier(wikiWorkspaceDir(lar.root, "herm"), true), "carrier did not project into the herm's working layer").toBe(true);
    // and NOT into canon yet — promotion is a separate, deliberate act.
    expect(existsSync(join(lar.root, "bags/lararium", REL)), "carrier reached canon without promotion").toBe(false);
  });

  test("W2 — a MOVE into house canon refuses, names the offer, and leaves the carrier in the working layer", async () => {
    const r = await lar.cli(["lar://herm/carriage.bag.moves", `title=${BOOT_URI}`, `from=${WORKING}`, `to=${CANON}`, "yes=true", "json=true"]);
    expect((r.json?.["error"] as { message?: string } | undefined)?.message, JSON.stringify(r.json)).toContain("lares meme offer <uri> bag=lararium");
    expect(existsSync(join(lar.root, "bags/lararium", REL)), "the carrier reached canon").toBe(false);
    expect(await awaitCarrier(wikiWorkspaceDir(lar.root, "herm"), true), "the carrier left the working layer").toBe(true);
  });

  test("W3 — the offer the refusal names finds the page in the herm, by the address the refusal gives", async () => {
    const offered = await lar.cli(["meme", "offer", BOOT_URI.replace("lar:///", "lar://herm/"), "bag=lararium", "json=true"]);
    expect(offered.json, offered.stderr).toMatchObject({ ok: true, data: { landed: true, source: expect.arrayContaining([WORKING]) } });
    expect((offered.json?.["data"] as { records: Array<{ title: string }> }).records.map((r) => r.title)).toContain(BOOT_URI);
    const listed = await lar.cli(["meme", "offer", "show", "bag=lararium", "json=true"]);
    expect(JSON.stringify(listed.json), "the open offers name the page").toContain(BOOT_URI);
  });
});
