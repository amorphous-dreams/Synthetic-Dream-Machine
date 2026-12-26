/**
 * ingest-settles-every-entry — an ingest past the outcome's audit cap still names every refused carrier and
 * pins every base.
 *
 * A durable outcome keeps every per-carrier record only under its audit cap; past it the outcome holds a
 * count, a tally, a hash, a sample, and every `refuse` and `conflict` entry up to the cap
 * (`boundOutcomeOutput`, `@lararium/tw5`). The CLI reads that same outcome. A refusal a person cannot find
 * stays unfixable, so the settling gesture asks again, in waves under the cap, for every carrier whose entry
 * the first answer left behind and that a person or the base still needs.
 *
 * The island here stands as a function over the wave's carriers; THE BOUND IS THE WRITER'S OWN, loaded
 * from the built module, never a hand-built twin.
 */

import { describe, test, expect, afterEach } from "vitest";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { VERB_RESULT_KEY } from "@lararium/mesh/verb-tiddler";
import { carrierHash } from "@lararium/mesh/crypto";
import { INGEST_WAVE_LIMITS } from "@lararium/mesh/ingest-wave-budget";
import { SyncedTree, syncedTreeKey, bagsFileToUri } from "@lararium/node";
import { canonicalizeCarrierText } from "@lararium/tw5/carrier-canonical";
import { INGEST_PAGE, scanFiles, candidatesOf, listCarriers, readCarrierAnswer, settleIngest, ingestVerdict, standingAfterWave, standingAfterFault, standsClean, NO_STANDING_ASKS, type StandingAsks, type ScanEntry, type SubmitIngestOpts, submitIngest, type IngestDoors } from "../src/ingest-core.js";
import type { SubmitResult } from "../src/verb-result.js";
import { OutcomeUnknown } from "../src/local-connector.js";

const { boundOutcomeOutput, AUDIT_ARRAY_CAP } = await import(new URL("../../lararium-tw5/dist/verb-vm.js", import.meta.url).href) as {
  boundOutcomeOutput: (result: Record<string, unknown>) => Record<string, unknown>;
  AUDIT_ARRAY_CAP: number;
};

let root = "";
afterEach(() => { if (root) { rmSync(root, { recursive: true, force: true }); root = ""; } });

const BAG = "lar:///ha.ka.ba/bags/x";
const uriOf = (i: number) => `lar:///ha.ka.ba/lares/api/note-${String(i).padStart(3, "0")}`;

/** A framed meme, standing as the house draws it: the one state a base may name. */
const framed = (i: number): string => canonicalizeCarrierText(uriOf(i),
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${uriOf(i)}\`>>\n<<^ code=\`&#x0002;\`>>\n\n` +
  "```toml meta\nzeta = \"last\"\nalpha = \"first\"\nuri-path = \"" + uriOf(i).slice("lar:///".length) + "\"\n```\n\n\n\n" +
  `body ${i}\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`)!;

/** `n` carriers: a framed meme each, but every `plainEvery`-th one a frameless note the pure door cannot read. */
function seed(n: number, plainEvery = 0): { tree: SyncedTree; candidates: ScanEntry[] } {
  root = mkdtempSync(join(tmpdir(), "settles-every-entry-"));
  const dir = join(root, "bags", "@x", "ha.ka.ba", "lares", "api");
  mkdirSync(dir, { recursive: true });
  for (let i = 0; i < n; i++) {
    const plain = plainEvery > 0 && i % plainEvery === 0;
    writeFileSync(join(dir, `note-${String(i).padStart(3, "0")}.mem`), plain ? `a frameless note ${i}\n` : framed(i));
  }
  const tree = new SyncedTree(join(root, "synced.json"));
  const { entries: entries } = scanFiles(root, listCarriers(join(root, "bags", "@x"))!, BAG, tree, bagsFileToUri);
  return { tree, candidates: candidatesOf(entries) };
}

/** The render the island's records hold for a carrier, as the fake island answers it. */
const islandRender = (c: ScanEntry): string => c.diskHash;

/** An island: decides each carrier of a wave, bounds its answer as the daemon's outcome does, and logs the wave. */
function island(decide: (c: ScanEntry, wave: number) => Record<string, unknown>) {
  const waves: SubmitIngestOpts[] = [];
  const submit = async (opts: SubmitIngestOpts): Promise<SubmitResult> => {
    const wave = waves.push(opts);
    const carriers = opts.candidates.map((c) => ({ uri: c.uri, ...decide(c, wave) }));
    const output = boundOutcomeOutput({ carriers, ...(opts.deletions?.length ? { deletions: { renames: [], absent: opts.deletions.map((d) => d.uri), declined: [] } } : {}) });
    return { status: "done", requestId: `req-${wave}`, results: { [VERB_RESULT_KEY]: { ok: true, output } } } as SubmitResult;
  };
  return { waves, submit };
}
const opts = (candidates: ScanEntry[]): SubmitIngestOpts => ({ source: "file:///scratch", toBag: BAG, candidates, did: "did:test" });
/**
 * ONE WAVE PAST THE AUDIT CAP. The settle crests its first pass under the per-document wave budget (`ingest-wave-pages`
 * proves that); these vectors prove what ONE wave's answer reads past the outcome's entry cap, so they lend the settle a
 * budget wide enough to keep every carrier in the one wave they name.
 */
const ONE_WAVE = { limits: { count: 100_000, bytes: 2 ** 40, ops: 2 ** 40 } } as const;
const refusal = (c: ScanEntry) => ({ decision: "refuse", grade: "error", warnings: [`${c.uri}: torn frame refused`] });
const landed = (c: ScanEntry) => ({ decision: "ingest", grade: "clean", landed: 1, canonicalHash: islandRender(c) });

describe("the weld: a page rides under the outcome's entry cap", () => {
  test("INGEST_PAGE never exceeds AUDIT_ARRAY_CAP, and a full page answers with every entry whole", () => {
    expect(INGEST_PAGE).toBeGreaterThan(0);
    expect(INGEST_PAGE).toBeLessThanOrEqual(AUDIT_ARRAY_CAP);
    const entries = Array.from({ length: INGEST_PAGE }, (_, i) => ({ uri: uriOf(i), decision: "refuse" }));
    expect(Array.isArray(boundOutcomeOutput({ carriers: entries })["carriers"])).toBe(true);
    // CONTROL: one entry past the cap rides as a summary.
    expect(Array.isArray(boundOutcomeOutput({ carriers: [...entries, ...Array.from({ length: AUDIT_ARRAY_CAP - INGEST_PAGE + 1 }, () => ({ uri: "x", decision: "ingest" }))] })["carriers"])).toBe(false);
  });
});

describe("past the wave budget the first pass pages, and every page settles whole", () => {
  test("a landed receipt read once lets the remaining waves land without resubmission", async () => {
    const { tree, candidates } = seed(120);
    let sent = 0;
    let reads = 0;
    let late: Record<string, unknown> = {};
    const doors: IngestDoors = {
      run: async (verb, args, _did, options = {}) => {
        sent++;
        const carriers = (args["carriers"] as Array<{ uri: string }>).map((c) => ({ uri: c.uri, decision: "ingest", grade: "clean", landed: 1 }));
        const results = { [VERB_RESULT_KEY]: { ok: true, output: boundOutcomeOutput({ carriers }) } };
        if (sent === 1) { late = results; throw new OutcomeUnknown(verb, options.requestId ?? ""); }
        return { status: "done", requestId: options.requestId ?? "", results };
      },
      receipt: async (requestId) => { reads++; return { requestId, state: "done", results: late }; },
    };
    const result = await settleIngest(opts(candidates), tree, (wave) => submitIngest(wave, doors));
    expect(result.landed.size).toBe(120);
    expect(result.pageError).toBeUndefined();
    expect(result.waves?.length).toBe(sent);
    expect(sent).toBeGreaterThan(1);
    expect(reads).toBe(1);
  });

  test("an unanswered later wave stops and keeps its carriers owed", async () => {
    const { tree, candidates } = seed(120);
    let sent = 0;
    let reads = 0;
    const doors: IngestDoors = {
      run: async (verb, args, _did, options = {}) => {
        sent++;
        if (sent === 2) throw new OutcomeUnknown(verb, options.requestId ?? "");
        const carriers = (args["carriers"] as Array<{ uri: string }>).map((c) => ({ uri: c.uri, decision: "ingest", grade: "clean", landed: 1 }));
        return { status: "done", requestId: options.requestId ?? "", results: { [VERB_RESULT_KEY]: { ok: true, output: boundOutcomeOutput({ carriers }) } } };
      },
      receipt: async (requestId) => { reads++; return { requestId, state: "unknown" }; },
    };
    const result = await settleIngest(opts(candidates), tree, (wave) => submitIngest(wave, doors));
    expect(sent).toBe(2);
    expect(reads).toBe(1);
    expect(result.pageError?.outcome).toBe("unknown");
    expect(result.pageError!.unread).toBeGreaterThan(0);
    expect(result.landed.size).toBeLessThan(120);
  });

  test("120 carriers with the settle's own budget ride several waves under the count limit, and every one lands and pins", async () => {
    const { tree, candidates } = seed(120);
    const isl = island(landed);
    const s = await settleIngest(opts(candidates), tree, isl.submit);
    expect(isl.waves.length).toBeGreaterThan(1);
    for (const wave of isl.waves) expect(wave.candidates.length).toBeLessThanOrEqual(INGEST_WAVE_LIMITS.count);
    expect(s.landed.size).toBe(120);
    expect(s.waves?.length).toBe(isl.waves.length);
    for (const c of candidates) expect(tree.base(syncedTreeKey(BAG, c.uri))).not.toBeNull();
  });
});

describe("every refused carrier gets named, however many entries the wave holds", () => {
  test("a few refusals past the cap: the first answer names each with its refusal", async () => {
    const { tree, candidates } = seed(40);
    const bad = new Set([candidates[3]!.uri, candidates[17]!.uri, candidates[39]!.uri]);
    const isl = island((c) => (bad.has(c.uri) ? refusal(c) : landed(c)));
    const s = await settleIngest(opts(candidates), tree, isl.submit, ONE_WAVE);
    // The setup took: the first answer crossed the cap and holds no entry array.
    expect(readCarrierAnswer(boundOutcomeOutput({ carriers: candidates.map((c) => ({ uri: c.uri, decision: "ingest" })) })["carriers"]).bounded).not.toBeNull();
    expect(s.refused.map((r) => r.uri).sort()).toEqual([...bad].sort());
    for (const r of s.refused) {
      expect(r.why).toBe(`${r.uri}: torn frame refused`);
      expect(r.file).toMatch(/note-\d{3}\.mem$/);
    }
    expect(s.tallies).toEqual({ ingest: 37, refuse: 3 });
    // Every refusal rode the first answer, and each framed carrier's render reads through the pure door: one wave.
    expect(isl.waves.length).toBe(1);
  });

  test("more refusals than the cap: the gesture asks again in pages and names every one", async () => {
    const { tree, candidates } = seed(120);
    const bad = new Set(candidates.filter((_, i) => i % 2 === 0).map((c) => c.uri));   // 60 refusals
    const isl = island((c) => (bad.has(c.uri) ? refusal(c) : landed(c)));
    const s = await settleIngest(opts(candidates), tree, isl.submit, ONE_WAVE);
    expect(s.refused.length).toBe(60);
    expect(s.refused.map((r) => r.uri).sort()).toEqual([...bad].sort());
    expect(new Set(s.refused.map((r) => r.why)).size).toBe(60);
    expect(s.tallies).toEqual({ ingest: 60, refuse: 60 });
    // The first wave named AUDIT_ARRAY_CAP refusals; the other 88 carriers went again in pages under the cap.
    expect(isl.waves.length).toBe(1 + Math.ceil((120 - AUDIT_ARRAY_CAP) / INGEST_PAGE));
    for (const wave of isl.waves.slice(1)) expect(wave.candidates.length).toBeLessThanOrEqual(INGEST_PAGE);
    const asked = isl.waves.slice(1).flatMap((w) => w.candidates.map((c) => c.uri));
    expect(new Set(asked).size).toBe(asked.length);
    expect(asked.length).toBe(120 - AUDIT_ARRAY_CAP);
    expect(s.pages.map((p) => p.requestId)).toEqual(isl.waves.slice(1).map((_, i) => `req-${i + 2}`));
    // Nothing refused got pinned; every landed carrier did.
    for (const c of candidates) expect(tree.base(syncedTreeKey(BAG, c.uri)) === null).toBe(bad.has(c.uri));
  });

  test("a conflict gets named beside the refusals and keeps its own count", async () => {
    const { tree, candidates } = seed(40);
    const isl = island((c) => (c.uri === candidates[5]!.uri ? { decision: "conflict", grade: "clean" } : c.uri === candidates[6]!.uri ? refusal(c) : landed(c)));
    const s = await settleIngest(opts(candidates), tree, isl.submit, ONE_WAVE);
    expect(s.conflicts.map((r) => r.uri)).toEqual([candidates[5]!.uri]);
    expect(s.conflicts[0]!.why).toContain("both moved");
    expect(s.refused.map((r) => r.uri)).toEqual([candidates[6]!.uri]);
    expect(tree.base(syncedTreeKey(BAG, candidates[5]!.uri))).toBeNull();
  });

  test("CONTROL: under the cap one wave names every entry, landed ones too", async () => {
    const { tree, candidates } = seed(8);
    const isl = island((c) => (c.uri === candidates[2]!.uri ? refusal(c) : landed(c)));
    const s = await settleIngest(opts(candidates), tree, isl.submit, ONE_WAVE);
    expect(isl.waves.length).toBe(1);
    expect(s.named.size).toBe(8);
    expect(s.refused.map((r) => r.uri)).toEqual([candidates[2]!.uri]);
    expect(s.tallies).toEqual({ ingest: 7, refuse: 1 });
    expect(s.recorded).toBe(7);
  });

  test("CONTROL: a wave with nothing refused names no refusal and asks once", async () => {
    const { tree, candidates } = seed(40);
    const isl = island(landed);
    const s = await settleIngest(opts(candidates), tree, isl.submit, ONE_WAVE);
    expect(s.refused).toEqual([]);
    expect(s.conflicts).toEqual([]);
    expect(isl.waves.length).toBe(1);
    expect(s.recorded).toBe(40);
  });

  test("a later wave that fails stops the gesture and says how many carriers stay unread", async () => {
    const { tree, candidates } = seed(120);
    const waves: SubmitIngestOpts[] = [];
    const inner = island((c) => refusal(c));
    const submit = async (o: SubmitIngestOpts): Promise<SubmitResult> => {
      waves.push(o);
      if (waves.length === 3) return { status: "error", requestId: "req-3", errorMessage: "the vessel recomposes — run again" } as SubmitResult;
      return inner.submit(o);
    };
    const s = await settleIngest(opts(candidates), tree, submit, ONE_WAVE);
    expect(s.pageError).toEqual({ message: "the vessel recomposes — run again", unread: 120 - AUDIT_ARRAY_CAP - INGEST_PAGE });
    expect(s.refused.length).toBe(AUDIT_ARRAY_CAP + INGEST_PAGE);
    expect(waves.length).toBe(3);
  });

  test("a first wave that fails ends the gesture with nothing named and nothing pinned", async () => {
    const { tree, candidates } = seed(40);
    const s = await settleIngest(opts(candidates), tree, async () => ({ status: "error", requestId: "req-1", errorMessage: "cap-denied: admin" }) as SubmitResult, ONE_WAVE);
    expect(s.first.status).toBe("error");
    expect(s.named.size).toBe(0);
    expect(s.recorded).toBe(0);
    expect(tree.size).toBe(0);
  });
});

describe("past the cap every landed carrier still pins its base", () => {
  test("a framed meme with no sidecar pins the render the pure door reads, with no second wave", async () => {
    const { tree, candidates } = seed(40);
    const isl = island(landed);
    await settleIngest(opts(candidates), tree, isl.submit, ONE_WAVE);
    expect(isl.waves.length).toBe(1);
    for (const c of candidates) {
      const own = carrierHash(canonicalizeCarrierText(c.uri, c.text)!);
      expect(own).toBe(c.diskHash);   // the setup took: the file stands as its drawing
      expect(tree.base(syncedTreeKey(BAG, c.uri))).toEqual({ path: c.file, disk: c.diskHash });
    }
  });

  test("a carrier the pure door cannot read goes again under the cap, and pins the render the island names", async () => {
    const { tree, candidates } = seed(80, 4);   // 20 frameless notes among 80
    const plain = candidates.filter((c) => canonicalizeCarrierText(c.uri, c.text) === null);
    expect(plain.length).toBe(20);
    const isl = island((c, wave) => (wave === 1 ? landed(c) : { decision: "noop", reason: "canonical-equivalent", canonicalHash: islandRender(c) }));
    const s = await settleIngest(opts(candidates), tree, isl.submit, ONE_WAVE);
    expect(isl.waves.length).toBe(2);
    expect(isl.waves[1]!.candidates.map((c) => c.uri).sort()).toEqual(plain.map((c) => c.uri).sort());
    for (const c of plain) expect(tree.base(syncedTreeKey(BAG, c.uri))).toEqual({ path: c.file, disk: c.diskHash });
    expect(s.recorded).toBe(80);
    expect(s.refused).toEqual([]);
  });

  test("a carrier beside a sidecar goes again even where the pure door could read its body: the island names its render", async () => {
    const { tree, candidates: memes } = seed(40);
    // One more carrier: a body the pure door reads as a framed meme, beside a sidecar that declares its own type.
    const dir = join(root, "bags", "@x", "ha.ka.ba", "lares", "api");
    writeFileSync(join(dir, "note-900.md"), framed(900));
    writeFileSync(join(dir, "note-900.md.meta"), `title: ${uriOf(900)}\ntype: text/markdown\n`);
    const { entries: entries } = scanFiles(root, listCarriers(join(root, "bags", "@x"))!, BAG, tree, bagsFileToUri);
    const candidates = candidatesOf(entries);
    expect(candidates.length).toBe(memes.length + 1);
    const beside = candidates.find((c) => c.uri === uriOf(900))!;
    expect(beside.meta).toBeDefined();
    expect(canonicalizeCarrierText(beside.uri, beside.text)).not.toBeNull();   // the door COULD read it
    const isl = island((c, wave) => (wave === 1 ? landed(c) : { decision: "noop", reason: "canonical-equivalent", canonicalHash: islandRender(c) }));
    await settleIngest(opts(candidates), tree, isl.submit, ONE_WAVE);
    expect(isl.waves.length).toBe(2);
    expect(isl.waves[1]!.candidates.map((c) => c.uri)).toEqual([uriOf(900)]);
    expect(tree.base(syncedTreeKey(BAG, uriOf(900)))).toEqual({ path: beside.file, disk: beside.diskHash, meta: carrierHash("", beside.meta) });
  });

  test("a carrier the island re-homed from a vanished source rides the deletion summary: asked once, through the base door, never as a landed entry", async () => {
    const { tree, candidates } = seed(40);
    const moved = candidates[11]!;
    // The source left its base behind: that agreement vouches for the bytes that arrived.
    tree.set(syncedTreeKey(BAG, "lar:///ha.ka.ba/lares/api/gone"), join(root, "bags", "@x", "ha.ka.ba", "lares", "api", "gone.mem"), moved.diskHash);
    const waves: SubmitIngestOpts[] = [];
    const submit = async (o: SubmitIngestOpts): Promise<SubmitResult> => {
      waves.push(o);
      const carriers = o.candidates.map((c) => (c.uri === moved.uri ? { uri: c.uri, decision: "rename-target" } : { uri: c.uri, ...landed(c) }));
      carriers.push({ uri: moved.uri, decision: "rename" });
      const output = boundOutcomeOutput({ carriers, deletions: { renames: [{ fromUri: "lar:///ha.ka.ba/lares/api/gone", toUri: moved.uri }], absent: [], declined: [] } });
      return { status: "done", requestId: `req-${waves.length}`, results: { [VERB_RESULT_KEY]: { ok: true, output } } } as SubmitResult;
    };
    const s = await settleIngest({ ...opts(candidates), deletions: [{ uri: "lar:///ha.ka.ba/lares/api/gone", syncedHash: moved.diskHash }] }, tree, submit, ONE_WAVE);
    expect(waves.length).toBe(1);
    // The 39 landed entries pin through their entries; the re-homed carrier asks once more, through the base door, as the rename's
    // own ask (`renameBaseAsksOf`: the island confirmed the pair, so its base stands at the new path). Its `rename-target` entry
    // is no landed entry and the unnamed-carrier ask skips it, so no carrier asks twice: 39 landed + 1 re-homed.
    expect(s.recorded).toBe(40);
    expect(tree.base(syncedTreeKey(BAG, moved.uri))).toMatchObject({ path: moved.file, disk: moved.diskHash });
    expect(s.deletions?.["renames"]).toHaveLength(1);
  });

  test("a tally that proves less than every unnamed carrier landed sends them all again: each entry decides", async () => {
    const { tree, candidates } = seed(40);
    // The island answers one carrier short on the first wave (an entry this reader cannot place).
    const waves: SubmitIngestOpts[] = [];
    const submit = async (o: SubmitIngestOpts): Promise<SubmitResult> => {
      const wave = waves.push(o);
      const entries = o.candidates.map((c) => ({ uri: c.uri, ...landed(c) }));
      const carriers = wave === 1 ? [...entries.slice(1), { uri: "lar:///elsewhere", decision: "tombstone" }] : entries;
      return { status: "done", requestId: `req-${wave}`, results: { [VERB_RESULT_KEY]: { ok: true, output: boundOutcomeOutput({ carriers }) } } } as SubmitResult;
    };
    const s = await settleIngest(opts(candidates), tree, submit, ONE_WAVE);
    expect(waves.length).toBe(1 + Math.ceil(40 / INGEST_PAGE));
    expect(s.named.size).toBe(40);
    for (const c of candidates) expect(tree.base(syncedTreeKey(BAG, c.uri))).toEqual({ path: c.file, disk: c.diskHash });
  });

  test("deletions and the change id ride the first wave alone", async () => {
    const { tree, candidates } = seed(120);
    const isl = island((c) => refusal(c));
    await settleIngest({ ...opts(candidates), deletions: [{ uri: "lar:///gone", syncedHash: "sha256:aa" }], changeId: "chg-first" }, tree, isl.submit, ONE_WAVE);
    expect(isl.waves[0]!.deletions).toEqual([{ uri: "lar:///gone", syncedHash: "sha256:aa" }]);
    expect(isl.waves[0]!.changeId).toBe("chg-first");
    expect(isl.waves.length).toBeGreaterThan(1);
    for (const wave of isl.waves.slice(1)) {
      expect(wave.deletions).toBeUndefined();
      expect(wave.changeId).toBeUndefined();
    }
  });
});

describe("a refusal never reads as applied", () => {
  test("a refused carrier fails the run and the sentence names each one", async () => {
    const { tree, candidates } = seed(40);
    const isl = island((c) => (c.uri === candidates[9]!.uri ? refusal(c) : landed(c)));
    const verdict = ingestVerdict(await settleIngest(opts(candidates), tree, isl.submit, ONE_WAVE));
    expect(verdict.failed).toBe(true);
    expect(verdict.message).toBe(`INGEST refused 1 of 40 carrier(s): ${candidates[9]!.uri}`);
  });

  test("a later wave that failed fails the run and counts what stays unread", async () => {
    const { tree, candidates } = seed(120);
    let n = 0;
    const inner = island((c) => refusal(c));
    const verdict = ingestVerdict(await settleIngest(opts(candidates), tree, async (o) => (++n === 2
      ? ({ status: "error", requestId: "req-2", errorMessage: "the vessel recomposes" } as SubmitResult)
      : inner.submit(o)), ONE_WAVE));
    expect(verdict.failed).toBe(true);
    expect(verdict.message).toContain(`${120 - AUDIT_ARRAY_CAP} carrier(s) stay unread`);
  });

  test("CONTROL: a clean run and a run holding a conflict alone both pass, and the conflict stays named", async () => {
    const { tree, candidates } = seed(40);
    expect(ingestVerdict(await settleIngest(opts(candidates), tree, island(landed).submit, ONE_WAVE))).toEqual({ failed: false, message: null });
    const s = await settleIngest(opts(candidates), tree, island((c) => (c.uri === candidates[4]!.uri ? { decision: "conflict" } : { decision: "noop", canonicalHash: islandRender(c) })).submit, ONE_WAVE);
    expect(ingestVerdict(s).failed).toBe(false);
    expect(s.conflicts.map((c) => c.uri)).toEqual([candidates[4]!.uri]);
  });
});

describe("a watcher reads what it still owes at its stop, by address", () => {
  const gone = (uri: string) => ({ uri, syncedHash: "sha256:aa" });
  /** An island that applies the wave's deletions and names each as a tombstone. */
  const applying = (decide: (c: ScanEntry, wave: number) => Record<string, unknown>) => island(decide);

  test("a refused carrier stays owed until a wave lands THAT carrier", async () => {
    const { tree, candidates } = seed(8);
    const bad = candidates[2]!;
    let standing = NO_STANDING_ASKS;
    standing = standingAfterWave(standing, await settleIngest(opts(candidates), tree, island((c) => (c.uri === bad.uri ? refusal(c) : landed(c))).submit, ONE_WAVE));
    expect([...standing.owed]).toEqual([[bad.uri, `${bad.uri}: torn frame refused`]]);
    // A wave over OTHER carriers lands whole and clears nothing.
    standing = standingAfterWave(standing, await settleIngest(opts(candidates.slice(4)), tree, island(landed).submit, ONE_WAVE));
    expect(standing.owed.has(bad.uri)).toBe(true);
    expect(standsClean(standing)).toBe(false);
    // A hand cures the file: the wave that lands it clears the debt.
    standing = standingAfterWave(standing, await settleIngest(opts([bad]), tree, island(landed).submit, ONE_WAVE));
    expect(standsClean(standing)).toBe(true);
  });

  test("a wave the island answers with an error leaves every carrier and deletion it carried owed", async () => {
    const { tree, candidates } = seed(6);
    const errored = async (): Promise<SubmitResult> => ({ status: "error", requestId: "r", errorMessage: "cap-denied: admin" }) as SubmitResult;
    let standing = standingAfterWave(NO_STANDING_ASKS, await settleIngest({ ...opts(candidates), deletions: [gone("lar:///gone")] }, tree, errored, ONE_WAVE));
    expect([...standing.owed.keys()].sort()).toEqual(candidates.map((c) => c.uri).sort());
    expect([...standing.owed.values()].every((why) => why === "cap-denied: admin")).toBe(true);
    expect([...standing.owedDeletions]).toEqual([["lar:///gone", "cap-denied: admin"]]);
    // A later wave over half of them clears that half alone, and the deletion stays owed.
    standing = standingAfterWave(standing, await settleIngest(opts(candidates.slice(0, 3)), tree, island(landed).submit, ONE_WAVE));
    expect([...standing.owed.keys()].sort()).toEqual(candidates.slice(3).map((c) => c.uri).sort());
    expect(standing.owedDeletions.has("lar:///gone")).toBe(true);
  });

  test("a later page that fails leaves the unread carriers owed by address", async () => {
    const { tree, candidates } = seed(120);
    let n = 0;
    const inner = island((c) => refusal(c));
    const s = await settleIngest(opts(candidates), tree, async (o) => (++n === 2 ? ({ status: "error", requestId: "r2", errorMessage: "the vessel recomposes" } as SubmitResult) : inner.submit(o)), ONE_WAVE);
    const standing = standingAfterWave(NO_STANDING_ASKS, s);
    expect(standing.owed.size).toBe(120);
    expect([...standing.owed.values()].filter((why) => why === "a later wave failed (the vessel recomposes)").length).toBe(120 - AUDIT_ARRAY_CAP);
  });

  test("a fault in flight leaves the whole wave owed, and keeps what already stood", () => {
    const before: StandingAsks = { owed: new Map([["lar:///x", "why"]]), owedDeletions: new Map() };
    const after = standingAfterFault(before, { asked: ["lar:///a", "lar:///b"], askedDeletions: ["lar:///gone"] }, "socket closed");
    expect([...after.owed]).toEqual([["lar:///x", "why"], ["lar:///a", "socket closed"], ["lar:///b", "socket closed"]]);
    expect([...after.owedDeletions]).toEqual([["lar:///gone", "socket closed"]]);
  });

  test("a vanished address the island declined stays owed; a later wave over OTHER addresses clears nothing; its own re-link clears it", async () => {
    const { tree, candidates } = seed(8);
    const declining = async (o: SubmitIngestOpts): Promise<SubmitResult> => ({ status: "done", requestId: "req-d", results: { [VERB_RESULT_KEY]: { ok: true, output: { carriers: o.candidates.map((c) => ({ uri: c.uri, ...landed(c) })), deletions: { renames: [], absent: [], declined: (o.deletions ?? []).map((d) => d.uri) } } } } }) as SubmitResult;
    let standing = standingAfterWave(NO_STANDING_ASKS, await settleIngest({ ...opts(candidates.slice(0, 2)), deletions: [gone("lar:///gone-1"), gone("lar:///gone-2")] }, tree, declining, ONE_WAVE));
    expect([...standing.owedDeletions.keys()]).toEqual(["lar:///gone-1", "lar:///gone-2"]);
    expect([...standing.owedDeletions.values()][0]).toContain("pending at the vessel's shore");
    // The carriers of that wave landed: a declined address holds no carrier back.
    expect(standing.owed.size).toBe(0);
    // Another address settles in a later wave: the declined ones stay owed.
    standing = standingAfterWave(standing, await settleIngest({ ...opts(candidates.slice(0, 2)), deletions: [gone("lar:///gone-3")] }, tree, applying(landed).submit, ONE_WAVE));
    expect([...standing.owedDeletions.keys()]).toEqual(["lar:///gone-1", "lar:///gone-2"]);
    // The declined addresses ride again and settle: nothing stays owed.
    standing = standingAfterWave(standing, await settleIngest({ ...opts([]), deletions: [gone("lar:///gone-1"), gone("lar:///gone-2")] }, tree, applying(landed).submit, ONE_WAVE));
    expect(standsClean(standing)).toBe(true);
  });

  test("a done answer that names no entry for a carrier leaves that carrier owed, and the run fails", async () => {
    const { tree, candidates } = seed(6);
    // The island answers `done` and omits the entries (no `carriers` field at all).
    const hollow = async (): Promise<SubmitResult> => ({ status: "done", requestId: "r", results: { [VERB_RESULT_KEY]: { ok: true, output: {} } } }) as SubmitResult;
    const s = await settleIngest(opts(candidates), tree, hollow, ONE_WAVE);
    expect([...s.unanswered].sort()).toEqual(candidates.map((c) => c.uri).sort());
    expect(s.recorded).toBe(0);
    const verdict = ingestVerdict(s);
    expect(verdict.failed).toBe(true);
    expect(verdict.message).toContain("drew no answer for 6 of 6 carrier(s)");
    expect(standingAfterWave(NO_STANDING_ASKS, s).owed.size).toBe(6);
    // CONTROL: the same wave answered whole leaves nothing unanswered.
    const whole = await settleIngest(opts(candidates), tree, island(landed).submit, ONE_WAVE);
    expect(whole.unanswered).toEqual([]);
    expect([...whole.landed].sort()).toEqual(candidates.map((c) => c.uri).sort());
  });

  test("a conflict stays out of the debts: the island surfaced it for a hand", async () => {
    const { tree, candidates } = seed(4);
    const s = await settleIngest(opts(candidates), tree, island((c) => (c.uri === candidates[1]!.uri ? { decision: "conflict" } : landed(c))).submit, ONE_WAVE);
    expect(s.unanswered).toEqual([]);
    expect(standsClean(standingAfterWave(NO_STANDING_ASKS, s))).toBe(true);
  });
});
