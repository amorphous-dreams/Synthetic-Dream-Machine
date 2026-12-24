/**
 * e2e/working-loop — the live working→canon loop, witnessed end-to-end.
 *
 * Residency verbs run IN the active wiki island over ITS composite (where the
 * per-wiki working layer + canon both live), commanded via `lares lar:///carriage.* in-wiki=true`
 * (→ the `wiki-act` forwarder → placeWikiVerb); the admin never reaches the
 * per-fingerprint working binding.
 *
 *   W1 — LOAD --to wikis/lararium/working --in-wiki → the carrier projects to the
 *        lares working layer, realms/lares/wikis/lararium/ (the working write-layer disk surface).
 *   W2 — MOVE wikis/lararium/working → bags/lararium --in-wiki (PROMOTION) → the
 *        carrier publishes to bags/lararium (canon) AND retracts from wikis/.
 *
 * Closes the working/canon spine's live loop: edit (→ working → wikis/) →
 * promote (→ canon → bags/), island-local.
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
const WORKING   = "lar:///ha.ka.ba/wikis/lararium/working";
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

beforeAll(async () => { lar = await targetInstance(); }, 120_000);
afterAll(async () => { await lar.stop(); });

describe.skipIf(!stagedTarget)("working→canon live loop (island-local, --in-wiki)", () => {
  test("W1 — LOAD --to working --in-wiki projects to wikis/ (the live write layer)", async () => {
    const r = await lar.cli(["lar:///carriage.bag.loads", `source-uri=${freshCarrierOf(BOOT_MEME, "noosphere-boot", "working-loop-probe")}`, `to=${WORKING}`, "in-wiki=true", "yes=true", "json=true"]);
    expect(r.json?.["ok"], `LOAD --to working --in-wiki failed: ${JSON.stringify(r.json)}`).toBe(true);
    expect(await awaitCarrier(wikiWorkspaceDir(lar.root, "lararium"), true), "carrier did not project into the lares working layer").toBe(true);
    // and NOT into canon yet — promotion is a separate, deliberate act.
    expect(existsSync(join(lar.root, "bags/lararium", REL)), "carrier reached canon without promotion").toBe(false);
  }, 90_000);

  test("W2 — MOVE working→lares canon --in-wiki (promotion) publishes to bags/lararium + retracts wikis/", async () => {
    const r = await lar.cli(["lar:///carriage.bag.moves", `title=${BOOT_URI}`, `from=${WORKING}`, `to=${CANON}`, "in-wiki=true", "yes=true", "json=true"]);
    expect(r.json?.["ok"], `MOVE working→lares canon --in-wiki failed: ${JSON.stringify(r.json)}`).toBe(true);
    expect(await awaitCarrier(join(lar.root, "bags/lararium"), true), "carrier did not publish to bags/lararium (canon)").toBe(true);
    expect(await awaitCarrier(wikiWorkspaceDir(lar.root, "lararium"), false), "carrier still sits in the lares working layer after promotion").toBe(true);
  }, 90_000);
});
