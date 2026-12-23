/**
 * wikis-ingest-back.test.ts — thread 2: the working write-layer's disk
 * surface ingests BACK. working projects per-wiki to wikis/{slug}/…;
 * editing a projected wikis/ file and running
 * `lares ingest source=<wikis> to=working in-wiki=true` derives the carrier
 * URI off the working plane (wikisFileToUri) and lands the edit back in
 * working — closing the loop the projection opened (wikis/ projected OUT
 * only until this thread).
 *
 *   WB1 — round-trip identity: a settled wikis/ mirror scans all-unchanged
 *         through the working plane (proves wikisFileToUri ⇄ the projector)
 *   WB2 — a disk edit on a wikis/ file ingests back to working in one cycle
 *
 * Staged-only (mutating). Rides the live CLI + the wiki island (--in-wiki),
 * mirroring ingest-quiescence Q1/Q2 on the write-layer plane.
 */

import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { stagedTarget, targetInstance, wikiWorkspaceDir, type LarInstance } from "../harness/instance.js";
import { projectionDrained, settleWordOver } from "../harness/settle-word.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const BOOT_MEME = join(REPO_ROOT, "bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem");
const WORKING   = "lar:///ha.ka.ba/wikis/lararium/working";

let lar: LarInstance;
let wikisDir  = "";
let projected = "";   // the boot carrier as projected under wikis/{slug}/

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

async function awaitWikisCarrier(timeoutMs = 60_000): Promise<string> {
  const start = Date.now();
  for (;;) {
    const hit = walk(wikisDir).find((f) => f.endsWith("noosphere-boot.mem"));
    if (hit) return hit;
    if (Date.now() - start > timeoutMs) throw new Error("boot carrier never projected under wikis/");
    await sleep(500);
  }
}

function ingest(extra: string[]): ReturnType<LarInstance["cli"]> {
  return lar.cli(["ingest", `source=${wikisDir}`, `to=${WORKING}`, "in-wiki=true", ...extra, "json=true"]);
}

beforeAll(async () => {
  lar = await targetInstance();
  if (!stagedTarget) return;
  // Each wiki projects its own tree under `wikis/<slug>/` (the daemon's own rides `faces/<pet name>/wiki/`, in the face's root), so the
  // scan back into `wikis/lararium/working` reads `wikis/lararium/` alone — a sibling wiki's tree is never its source.
  wikisDir = wikiWorkspaceDir(lar.root, "lararium");
  const r = await lar.cli(["lar:///carriage.bag.loads", `source-uri=${BOOT_MEME}`, `to=${WORKING}`, "in-wiki=true", "yes=true", "json=true"]);
  if (r.json?.["ok"] !== true) throw new Error(`seed LOAD --to working failed: ${JSON.stringify(r.json)}`);
  projected = await awaitWikisCarrier();
  // The file stands; the island looks at the disk and drains its queue before any scan reads it.
  await projectionDrained(lar);
}, 120_000);
afterAll(async () => { await lar.stop(); });

describe.skipIf(!stagedTarget)("wikis ingest-back — the working write-layer round-trips", () => {
  test("WB1 — a settled wikis/ mirror scans all-unchanged through working", async () => {
    const r = await ingest([]);
    const d = r.json?.["data"] as Record<string, unknown>;
    // the wikis/ carrier derived a URI off the working plane — NOT skipped
    expect(Number(d["scanned"])).toBeGreaterThanOrEqual(1);
    expect((d["skipped"] as string[]) ?? [], `skipped: ${JSON.stringify(d["skipped"])}`).toHaveLength(0);
    expect(d["new"]).toBe(0);
    expect(d["changed"]).toBe(0);
  }, 60_000);

  test("WB2 — a disk edit on a wikis/ file ingests back to working in one cycle", async () => {
    const before = readFileSync(projected, "utf8");
    // Bind to the SHAPE of a heading in the dialect the PROJECTION speaks — memetic-wikitext, where `!`
    // opens a heading and `#` opens an ordered list item. Hunting the carrier's markdown `#` here matched
    // a list item instead, edited it, and the round-trip came back a conflict rather than an ingest.
    const edited = before.replace(/^(!\s+\S.*)$/m, "$1 (wikis-ingest-back-edit)");
    expect(edited).not.toBe(before);  // guard: a carrier with no heading at all fails loud, never a no-op
    writeFileSync(projected, edited);

    const r = await ingest(["apply=true", "yes=true"]);
    const d = r.json?.["data"] as Record<string, unknown>;
    const carriers = d["carriers"] as Array<Record<string, unknown>>;
    expect(carriers?.[0]?.["decision"]).toBe("ingest");

    // the working projection re-renders canonical, the edit preserved. THE SETTLE WORD: the apply answers
    // once that projection has run, so the file reads as it leaves it. No nap, no quiet-window poll.
    settleWordOver(r, { settledCount: 1 });
    const settled = readFileSync(projected, "utf8");
    expect(settled).toContain("(wikis-ingest-back-edit)");

    // ONE cycle: the next scan reads the working mirror unchanged
    const r2 = await ingest([]);
    const d2 = r2.json?.["data"] as Record<string, unknown>;
    expect(d2["changed"]).toBe(0);
    expect(Number(d2["unchanged"])).toBeGreaterThanOrEqual(1);
  }, 120_000);
});
