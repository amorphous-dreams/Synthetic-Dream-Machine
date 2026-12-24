/**
 * e2e/promotion-publish-diff — the cap-gated promotion MOVE, witnessed as a
 * disk publish-diff (shore-law: working↔canon crosses only by an audited MOVE).
 *
 * Promotion is CARRIER-grain (operator ruling 2026-06-18): a MOVE of a carrier
 * root carries its whole group (root + #fragment + /path), so a meme publishes
 * entire and never orphans a fragment. Here the lararium wiki's working layer → the lararium bag (both
 * disk-mirrored, both in the one wiki's stack) IS the working→canon crossing. The lararium bag stacks under the
 * herm/hearth wiki alone (floor.split), so it stands no lares-wiki shore.
 *
 * THE round-trip's three once-unbuilt pieces are now CLOSED, each witnessed:
 *   - V3 (the working disk mirror) — working-loop.test.ts
 *   - working CLI-reachability + ingest-back — wikis-ingest-back.test.ts (--in-wiki)
 *   - minted-@{slug} canon projection — minted-canon-projection.test.ts
 * This vector keeps its own focus: the MOVE gate + change-id + effect-record +
 * the disk publish-diff, working → lares.
 */

import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { stagedTarget, targetInstance, type LarInstance } from "../harness/instance.js";
import { freshCarrierOf } from "../harness/promote.js";
import { OUTCOME_URI_PREFIX } from "../../packages/lararium-mesh/src/verb-tiddler.js";

/** The boot seed, by its house address: the harness finds its carrier through the house's canon walk. */
const BOOT_MEME = "lar:///ha.ka.ba/lares/api/noosphere-boot";
// A CARRIER THE FLOOR NEVER HELD: its whole family lands live in the lararium bag, so the MOVE carries every member.
const BOOT_URI  = "lar:///ha.ka.ba/lares/api/publish-probe";
const WORKING_LARES = "lar:///ha.ka.ba/wikis/lararium/working";
const LARES_URI = "lar:///ha.ka.ba/bags/lararium";
const REL = "ha.ka.ba/lares/api/publish-probe.mem";

/** The lararium wiki's working layer mirrors in its realm (`realms/<realm pet name>/wikis/<slug>`). */
const WORKING_MIRROR = "realms/lares/wikis/lararium";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let lar: LarInstance;

/** Poll a path until it reaches the wanted existence state (or timeout). */
async function awaitFileState(path: string, want: boolean, timeoutMs = 30_000): Promise<boolean> {
  const start = Date.now();
  for (;;) {
    if (existsSync(path) === want) return true;
    if (Date.now() - start > timeoutMs) return false;
    await sleep(500);
  }
}

/** Poll BOTH publish surfaces in one window — the carrier gains the destination
 *  mirror AND leaves the source mirror (the cross-mirror move resolves together). */
async function awaitPublishDiff(gainPath: string, losePath: string, timeoutMs = 45_000): Promise<{ gained: boolean; lost: boolean }> {
  const start = Date.now();
  for (;;) {
    const gained = existsSync(gainPath);
    const lost   = !existsSync(losePath);
    if ((gained && lost) || Date.now() - start > timeoutMs) return { gained, lost };
    await sleep(500);
  }
}

beforeAll(async () => {
  lar = await targetInstance();
  if (!stagedTarget) return;   // mutating — staged only
  const r = await lar.cli(["lar:///carriage.bag.loads", `source-uri=${freshCarrierOf(BOOT_MEME, "noosphere-boot", "publish-probe")}`, `to=${WORKING_LARES}`, "yes=true", "json=true"]);
  if (r.json?.["ok"] !== true) throw new Error(`seed LOAD failed: ${JSON.stringify(r.json)}`);
  if (!(await awaitFileState(join(lar.root, WORKING_MIRROR, REL), true)))
    throw new Error("seed: the working-layer projection never materialized");
}, 120_000);
afterAll(async () => { await lar.stop(); });

describe.skipIf(!stagedTarget)("promotion publish-diff — the cap-gated carrier MOVE across a canon shore", () => {
  test("P1 — the cap-gated carrier MOVE succeeds for the owner, with an audit record", async () => {
    const r = await lar.cli(["lar:///carriage.bag.moves", `title=${BOOT_URI}`, `from=${WORKING_LARES}`, `to=${LARES_URI}`, "yes=true", "json=true"]);
    expect(r.json?.["ok"]).toBe(true);
    const data = r.json?.["data"] as Record<string, unknown>;
    // THE AUDIT NAMES THE OUTCOME BY THE BUILT PREFIX: `OUTCOME_URI_PREFIX = `${ANSWER_HOME_ID}/outcomes/`` (the outcome
    // waits in the vessel's answer store, placement over patterns), so the record reads under `vessel/answers/outcomes/`.
    expect(String(data?.["audit"]).startsWith(OUTCOME_URI_PREFIX), String(data?.["audit"])).toBe(true);
    expect(String(data?.["audit"])).toMatch(/^lar:\/\/\/ha\.ka\.ba\/vessel\/answers\/outcomes\/\S+$/);  // the effect-record audit URI
    expect(Number(data?.["moved"])).toBeGreaterThan(1);             // the WHOLE carrier group, not one title
  }, 60_000);

  test("P2 — the disk publish-diff: the whole carrier moves the working mirror → bags/lararium", async () => {
    const { gained, lost } = await awaitPublishDiff(
      join(lar.root, "bags/lararium",    REL),
      join(lar.root, WORKING_MIRROR,  REL),
    );
    expect(gained, "the carrier did not publish under bags/lararium").toBe(true);
    expect(lost,   "the carrier still sits in the working mirror").toBe(true);
  }, 90_000);
});
