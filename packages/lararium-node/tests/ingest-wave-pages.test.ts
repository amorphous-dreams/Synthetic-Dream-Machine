/**
 * THE INGEST SETTLE CRESTS ITS FIRST PASS AS A NALU.
 *
 * The 2026-11-22 lay handed the daemon one INGEST of 194 lares carriers and the shared Automerge engine died applying it.
 * The settle now crests its first pass the way the landing queue slices (`wave-crest`): whole families (a renamed carrier
 * with the deletion of the file it left), bounded by carriers, encoded bytes and estimated objects at once; a page the
 * daemon refuses as over budget comes back smaller (backpressure); no clock steps a wave's depth, so the same payload cuts
 * the same waves under any clock; and a gesture that stops names every wave it sent and every carrier it still owes. A stub gives every island answer: no engine runs.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { INGEST_WAVE_LIMITS, ingestWaveRefusal } from "@lararium/mesh/ingest-wave-budget";
import { VERB_RESULT_KEY } from "@lararium/mesh/verb-tiddler";
import { SyncedTree } from "../src/synced-tree.js";
import { candidatesOf, ingestVerdict, ingestWaveArgs, settleIngest, type IngestSubmitResult, type ScanEntry, type SubmitIngestOpts } from "../src/ingest-scan.js";

let root = "";
afterEach(() => { if (root) { rmSync(root, { recursive: true, force: true }); root = ""; } });
const freshTree = (): SyncedTree => { root = mkdtempSync(join(tmpdir(), "ingest-pages-")); return new SyncedTree(join(root, "tree")); };

const BAG = "lar:///ha.ka.ba/bags/lararium";
/** A carrier shaped like the lares holding's average: 18 KB and six ahu slots. */
const record = (i: number, extra: Partial<ScanEntry> = {}): ScanEntry => ({
  file: `/bags/lararium/c${i}.mem`, uri: `lar:///ha.ka.ba/lares/c${String(i).padStart(3, "0")}`,
  text: "<<~ ahu slot=`#/s`>>\n".repeat(6) + "x".repeat(18_000), diskHash: `sha256:${i}`, syncedHash: null, status: "new", ext: ".mem", ...extra,
});
const opts = (candidates: ScanEntry[], more: Partial<SubmitIngestOpts> = {}): SubmitIngestOpts => ({ source: "/bags/lararium", toBag: BAG, candidates, did: "did:key:test", ...more });

/** A stub island: lands every carrier it receives, unless `answer` says otherwise; records each wave. */
function island(answer?: (wave: SubmitIngestOpts, n: number) => IngestSubmitResult | Error | null) {
  const waves: SubmitIngestOpts[] = [];
  const submit = async (o: SubmitIngestOpts): Promise<IngestSubmitResult> => {
    waves.push(o);
    const requestId = `req-${waves.length}`;
    const told = answer?.(o, waves.length);
    if (told instanceof Error) throw told;
    if (told) return { ...told, requestId };
    const renames = (o.deletions ?? []).flatMap((d) => o.candidates.filter((c) => c.renameFrom === d.uri).map((c) => ({ fromUri: d.uri, toUri: c.uri })));
    return { status: "done", requestId, results: { [VERB_RESULT_KEY]: { ok: true, output: {
      carriers: o.candidates.map((c) => ({ uri: c.uri, decision: c.renameFrom ? "rename-target" : "ingest" })),
      ...(renames.length > 0 ? { deletions: { renames } } : {}),
    } } } };
  };
  return { waves, submit };
}

describe("settleIngest — the first pass crests in bounded waves", () => {
  test("a letter's file lands before the log entry that would write the letter afresh, and the rest keep their order", async () => {
    const at = (uri: string, status: ScanEntry["status"] = "new"): ScanEntry => record(1, { uri, file: `/daemon/${uri.slice(7)}.tid`, status, ext: ".tid" });
    const entry = "lar:///ha.ka.ba/shrine/spirit/a/ah/1f", letter = "lar:///ha.ka.ba/shrine/spirit/b/msg/hear/2e", kin = "lar:///ha.ka.ba/kina/z", still = "lar:///ha.ka.ba/shrine/spirit/c/msg/hear/3d";
    const ordered = candidatesOf([at(entry), at(kin), at(still, "unchanged"), at(letter, "changed")]);
    expect(ordered.map((c) => c.uri)).toEqual([letter, entry, kin]);
    const isl = island();
    await settleIngest(opts([...ordered]), freshTree(), isl.submit, { limits: { ...INGEST_WAVE_LIMITS, count: 1 } });
    expect(isl.waves.map((w) => w.candidates[0]!.uri)).toEqual([letter, entry, kin]);
  });

  test("the lares holding (533 carriers) crests in waves that each fit the daemon's budget, and every carrier lands", async () => {
    const candidates = Array.from({ length: 533 }, (_, i) => record(i));
    const isl = island();
    const s = await settleIngest(opts(candidates), freshTree(), isl.submit);
    expect(isl.waves.length).toBeGreaterThan(5);
    for (const w of isl.waves) expect(ingestWaveRefusal("INGEST", ingestWaveArgs(w))).toBeNull();
    expect(s.landed.size).toBe(533);
    expect(s.unanswered).toEqual([]);
    expect(s.waves?.map((w) => w.requestId)).toEqual(isl.waves.map((_, i) => `req-${i + 1}`));
    expect(s.waves?.reduce((n, w) => n + w.carriers, 0)).toBe(533);
    expect(ingestVerdict(s).failed).toBe(false);
  });

  test("a rename rides the same wave as the deletion of the file it left; kāpae ride the first wave alone", async () => {
    const candidates = Array.from({ length: 120 }, (_, i) => record(i));
    const moved = [7, 60, 110].map((i) => ({ ...candidates[i]!, status: "renamed" as const, renameFrom: `lar:///gone/${i}` }));
    for (const m of moved) candidates[candidates.findIndex((c) => c.uri === m.uri)] = m;
    const deletions = moved.map((m) => ({ uri: m.renameFrom!, syncedHash: m.diskHash }));
    const isl = island();
    const s = await settleIngest(opts(candidates, { deletions, kapae: ["lar:///shadowed"] }), freshTree(), isl.submit);
    expect(isl.waves.length).toBeGreaterThan(1);
    for (const m of moved) {
      const wave = isl.waves.find((w) => w.candidates.some((c) => c.uri === m.uri))!;
      expect(wave.deletions?.map((d) => d.uri)).toContain(m.renameFrom);
    }
    expect(isl.waves.filter((w) => (w.kapae ?? []).length > 0)).toHaveLength(1);
    expect(isl.waves[0]!.kapae).toEqual(["lar:///shadowed"]);
    expect(s.landed.size).toBe(120);
  });

  test("a wave that fails stops the gesture and names its request id, the waves that landed and the debt by address", async () => {
    const candidates = Array.from({ length: 200 }, (_, i) => record(i));
    const isl = island((_w, n) => (n === 3 ? { status: "error", requestId: "", errorMessage: "the island refused the wave" } : null));
    const s = await settleIngest(opts(candidates), freshTree(), isl.submit);
    expect(isl.waves).toHaveLength(3);
    const sentBefore = isl.waves[0]!.candidates.length + isl.waves[1]!.candidates.length;
    expect(s.landed.size).toBe(sentBefore);
    expect(s.pageError?.requestId).toBe("req-3");
    expect(s.pageError?.unread).toBe(200 - sentBefore);
    expect(s.debt?.carriers).toHaveLength(200 - sentBefore);
    expect(s.waves?.map((w) => w.status)).toEqual(["done", "done", "error"]);
    expect(ingestVerdict(s).failed).toBe(true);
    expect(ingestVerdict(s).message).toMatch(/req-3/);
  });

  test("BACKPRESSURE: a page the daemon refuses as over budget comes back smaller, and nothing goes missing", async () => {
    const candidates = Array.from({ length: 100 }, (_, i) => record(i));
    const isl = island((w) => (w.candidates.length > 10 ? { status: "error", requestId: "", errorMessage: "ingest-wave-over-budget: too heavy", refusal: { reason: "ingest-wave-over-budget" } } : null));
    const s = await settleIngest(opts(candidates), freshTree(), isl.submit);
    expect(s.landed.size).toBe(100);
    expect(s.pageError).toBeUndefined();
    const landedWaves = isl.waves.filter((w) => w.candidates.length <= 10);
    expect(landedWaves.flatMap((w) => w.candidates.map((c) => c.uri)).sort()).toEqual(candidates.map((c) => c.uri).sort());
  });

  test("NO SERVO: the same payload cuts the same waves under a frozen clock and a clock that leaps a minute per read", async () => {
    const candidates = Array.from({ length: 300 }, (_, i) => record(i));
    const cut = async (clock: () => number): Promise<number[]> => {
      const spy = vi.spyOn(performance, "now").mockImplementation(clock);
      const date = vi.spyOn(Date, "now").mockImplementation(clock);
      try {
        const isl = island();
        await settleIngest(opts(candidates), freshTree(), isl.submit);
        return isl.waves.map((w) => w.candidates.length);
      } finally {
        spy.mockRestore();
        date.mockRestore();
      }
    };
    let t = 0;
    const frozen = await cut(() => 0);
    const leaping = await cut(() => (t += 60_000));
    expect(leaping).toEqual(frozen);
    expect(frozen.every((n) => n <= INGEST_WAVE_LIMITS.count)).toBe(true);
    expect(frozen.reduce((a, b) => a + b, 0)).toBe(300);
  });

  test("a wave whose wait ended reads running, by its request id, never as failed", async () => {
    const candidates = Array.from({ length: 120 }, (_, i) => record(i));
    const waitEnded = Object.assign(new Error("stopped waiting; the vessel holds request req-w running"), { requestId: "req-w", receiptState: "running" });
    const isl = island((_w, n) => (n === 2 ? waitEnded : null));
    const s = await settleIngest(opts(candidates), freshTree(), isl.submit);
    expect(s.pageError?.outcome).toBe("running");
    expect(s.pageError?.requestId).toBe("req-w");
    expect(s.waves?.at(-1)?.status).toBe("running");
    expect(ingestVerdict(s).message).toMatch(/running/);
    expect(ingestVerdict(s).message).not.toMatch(/failed/);
  });

  test("HOLE: a mass delete and a mass kāpae spread across waves that each fit the budget", async () => {
    const candidates = Array.from({ length: 3 }, (_, i) => record(i));
    const deletions = Array.from({ length: 900 }, (_, i) => ({ uri: `lar:///gone/${i}`, syncedHash: "sha256:g" }));
    const kapae = Array.from({ length: 900 }, (_, i) => `lar:///shade/${i}`);
    const isl = island();
    await settleIngest(opts(candidates, { deletions, kapae }), freshTree(), isl.submit);
    expect(isl.waves.length).toBeGreaterThan(2);
    for (const w of isl.waves) expect(ingestWaveRefusal("INGEST", ingestWaveArgs(w))).toBeNull();
    expect(isl.waves.flatMap((w) => (w.deletions ?? []).map((d) => d.uri)).sort()).toEqual(deletions.map((d) => d.uri).sort());
    expect(isl.waves.flatMap((w) => w.kapae ?? []).sort()).toEqual([...kapae].sort());
  });

  test("WATCHER RENAMES: a deletion paired by content (no renameFrom) rides the same wave as its arrival", async () => {
    // The watchers pair by content (`pairedDeletions`) and leave the arrivals unmarked; 100 such moves cross several waves.
    const candidates = Array.from({ length: 100 }, (_, i) => record(i));
    const deletions = candidates.map((c, i) => ({ uri: `lar:///moved-from/${i}`, syncedHash: c.diskHash }));
    // CONTROL inside: two vanished files of one content pair with nothing (ambiguous), and ride apart.
    const twin = record(500);
    const ambiguous = [{ uri: "lar:///twin/a", syncedHash: twin.diskHash }, { uri: "lar:///twin/b", syncedHash: twin.diskHash }];
    const isl = island();
    await settleIngest(opts([...candidates, twin], { deletions: [...deletions, ...ambiguous] }), freshTree(), isl.submit);
    expect(isl.waves.length).toBeGreaterThan(1);
    for (const [i, d] of deletions.entries()) {
      const wave = isl.waves.find((w) => (w.deletions ?? []).some((x) => x.uri === d.uri))!;
      expect(wave.candidates.map((c) => c.uri), `deletion ${i} rides with its arrival`).toContain(candidates[i]!.uri);
    }
    const sentDeletions = isl.waves.flatMap((w) => (w.deletions ?? []).map((d) => d.uri));
    expect(sentDeletions.sort()).toEqual([...deletions, ...ambiguous].map((d) => d.uri).sort());
  });

  test("CONTROL: a light gesture still rides one wave, as before", async () => {
    const candidates = Array.from({ length: 8 }, (_, i) => record(i));
    const isl = island();
    const s = await settleIngest(opts(candidates), freshTree(), isl.submit);
    expect(isl.waves).toHaveLength(1);
    expect(s.landed.size).toBe(8);
  });
});
