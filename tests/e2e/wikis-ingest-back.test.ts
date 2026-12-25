/**
 * wikis-ingest-back.test.ts — thread 2: the working write-layer's disk
 * surface ingests BACK. working projects per-wiki to wikis/{slug}/…;
 * editing a projected wikis/ file and running
 * `lares ingest source=<wikis> to=working in-wiki=herm` derives the carrier
 * URI off the working plane (wikisFileToUri) and lands the edit back in
 * working — closing the loop the projection opened (wikis/ projected OUT
 * only until this thread).
 *
 *   WB1 — round-trip identity: a settled wikis/ mirror scans all-unchanged
 *         through the working plane (proves wikisFileToUri ⇄ the projector)
 *   WB2 — a disk edit on a wikis/ file ingests back to working in one cycle
 *   WB3 — quiescence: the settled file's bytes hold once the island looked at the disk and drained its queue
 *   WB4 — non-NFC bytes refuse loudly at the gesture and never enter the merge seat
 *   WB5 — a canon page with one edited section reaches disk as one whole file: the layer holds the edit alone, canon the rest
 *
 * A canon edit rests in the herm's working layer until residency carries it to the canon bag, so this layer guards the disk loop.
 * Staged-only (mutating). Rides the live CLI + the wiki island (--in-wiki).
 */

import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { readFileSync, writeFileSync, existsSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { ownCarrier } from "../harness/own-carriers.js";
import { stagedTarget, targetInstance, wikiWorkspaceDir, type LarInstance } from "../harness/instance.js";
import { projectionDrained, settleWordOver } from "../harness/settle-word.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const BOOT_MEME = join(REPO_ROOT, "bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem");
const WORKING   = "lar:///ha.ka.ba/wikis/herm/working";

let lar: LarInstance;
let wikisDir  = "";
let projected = "";   // the boot carrier, under an address canon lacks, as projected under wikis/{slug}/
let fedFrom = "";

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
  return lar.cli(["ingest", `source=${wikisDir}`, `to=${WORKING}`, "in-wiki=herm", ...extra, "json=true"]);
}

beforeAll(async () => {
  lar = await targetInstance();
  if (!stagedTarget) return;
  // Each wiki projects its own tree under `wikis/<slug>/` (the daemon's own rides `faces/<pet name>/wiki/`, in the face's root), so the
  // scan back into `wikis/herm/working` reads `wikis/herm/` alone — a sibling wiki's tree is never its source.
  wikisDir = wikiWorkspaceDir(lar.root, "herm");
  fedFrom = mkdtempSync(join(tmpdir(), "ingest-back-"));
  const { file } = ownCarrier(BOOT_MEME, fedFrom, "ha.ka.ba/notes/noosphere-boot")!;
  const r = await lar.cli(["lar:///carriage.bag.loads", `source-uri=${file}`, `to=${WORKING}`, "in-wiki=herm", "yes=true", "json=true"]);
  if (r.json?.["ok"] !== true) throw new Error(`seed LOAD --to working failed: ${JSON.stringify(r.json)}`);
  projected = await awaitWikisCarrier();
  // The file stands; the island looks at the disk and drains its queue before any scan reads it.
  await projectionDrained(lar);
});
afterAll(async () => { if (fedFrom) rmSync(fedFrom, { recursive: true, force: true }); await lar.stop(); });

describe.skipIf(!stagedTarget)("wikis ingest-back — the working write-layer round-trips", () => {
  test("WB1 — a settled wikis/ mirror scans all-unchanged through working", async () => {
    const r = await ingest([]);
    const d = r.json?.["data"] as Record<string, unknown>;
    // the wikis/ carrier derived a URI off the working plane — NOT skipped
    expect(Number(d["scanned"])).toBeGreaterThanOrEqual(1);
    expect((d["skipped"] as string[]) ?? [], `skipped: ${JSON.stringify(d["skipped"])}`).toHaveLength(0);
    expect(d["new"]).toBe(0);
    expect(d["changed"]).toBe(0);
  });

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
  });

  test("WB3 — quiescence: zero writes after the round settles", async () => {
    const settled = readFileSync(projected, "utf8");
    expect(await projectionDrained(lar)).toEqual({ pending: 0 });
    expect(readFileSync(projected, "utf8")).toBe(settled);
  });

  test("WB4 — the NFC membrane refuses foreign normal forms loudly", async () => {
    const body = readFileSync(projected, "utf8").replace(/noosphere-boot/g, "nfd-probe").replace("! Entry", "! Entrée".normalize("NFD"));
    expect(body).not.toBe(body.normalize("NFC"));
    writeFileSync(join(dirname(projected), "nfd-probe.mem"), body);

    const d = (await ingest([])).json?.["data"] as Record<string, unknown>;
    expect(d["nonNfc"]).toContain("lar:///ha.ka.ba/notes/nfd-probe");
    expect(d["changed"]).toBe(0);
    expect(d["new"]).toBe(0);
  });

  test("WB5 — a canon page with one edited section reaches disk as one whole file", async () => {
    const canon = readFileSync(BOOT_MEME, "utf8"), edit = "Edited in the herm, by the door a person uses.";
    const put = await lar.cli(["put", "title=lar://herm/ha.ka.ba/lares/api/noosphere-boot#/the-eris-shrine", `text=${edit}`, "json=true"]);
    expect(put.json?.["ok"], JSON.stringify(put).slice(0, 2_000)).toBe(true);
    await projectionDrained(lar);
    const files = walk(wikisDir).filter((f) => f.includes(join("lares", "api", "noosphere-boot")));
    expect(files.map((f) => f.slice(wikisDir.length))).toHaveLength(1);
    const words = readFileSync(files[0]!, "utf8"), slots = (text: string): string[] => [...text.matchAll(/^<<~ ahu slot=`([^`]+)`>>$/gm)].map((m) => m[1]!);
    expect(words).toContain(edit);
    expect(slots(words)).toEqual(slots(canon));
  });
});
