/**
 * seed-fixed-point-corpus — the seed finds its fixed point over the WHOLE house corpus.
 *
 * A fixture pins the grammar; only the corpus pins the reader. This vector copies every tracked file
 * of the house bags into a scratch workspace, walks the seed's own gesture over it (the scan, the
 * INGEST reactor through a booted wiki behind the daemon's own outcome bound, the settling gesture
 * that asks again under the entry cap and pins what landed), mounts the records in
 * that wiki, and runs the disk projector over the scratch mirrors with the congruences the island
 * wires. Then it reads the scratch tree back.
 *
 * The law it holds: disk and records co-project, and a projection of an unchanged carrier writes
 * nothing. So after the seed every file reads byte for byte as it arrived, no file arrived or left,
 * no file went to capture, a second scan reads every carrier `unchanged`, and a second projection pass
 * writes nothing. A carrier whose render differs from its bytes on disk says the same thing in another
 * framing: the projector pins the base and leaves the file, and the vector names which framing class
 * each such carrier falls in. A carrier outside every named class fails the vector.
 *
 * The run never writes into the tracked tree: every path it writes sits under one scratch directory.
 */

import { houseSkins, vendoredCore } from "../../lararium-tw5/tests/test-wiki.js";
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { BAG_MANIFEST_FILE } from "@lararium/mesh/bag-manifest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { VERB_RESULT_KEY } from "@lararium/mesh/verb-tiddler";
import { bagUri } from "@lararium/mesh/lar-uris";
import type { CapabilityAccess, CapabilityVerifyResult } from "@lararium/mesh/capability";
import type { Verb } from "@lararium/mesh/verb-tiddler";
import type { VerbContext } from "@lararium/tw5";
import { MemoryTiddlerStore } from "../../lararium-tw5/src/memory-store.js";
import { VerbTable } from "../../lararium-tw5/src/verb-dispatcher.js";
import { registerActionReactors, makeTw5Deserializer } from "../../lararium-tw5/src/action-handler.js";
import { kahuHand } from "../../lararium-mesh/tests/kahu-reach-fixture.js";
import { TW5Engine } from "../../lararium-tw5/src/tw5-vm.js";
import { exportCarrierFile } from "../../lararium-tw5/src/meme-write.js";
import { canonicalizeCarrierText } from "../../lararium-tw5/src/carrier-canonical.js";
import { canonicalizeNativeCarrierText } from "../../lararium-tw5/src/native-canonical.js";
import { parseTaploFields } from "../../lararium-tw5/src/toml-ast.js";
import { TW5_CORE_DIR, TW5_CORE_SCRIPT_FILENAME } from "../../lararium-tw5/src/generated-tw5-version.js";
import { candidatesOf, scanSource, settleIngest, type ScanEntry, type SubmitIngestOpts } from "../../lares-cli/src/ingest-core.js";
import type { SubmitResult } from "../../lares-cli/src/verb-result.js";
import { boundOutcomeOutput } from "../../lararium-tw5/src/verb-vm.js";
import { LarDiskProjector } from "./view-projector.js";
import { SyncedTree } from "../src/synced-tree.js";

import { cliTree } from "./fixtures/cli-tree.js";

/** `bags/lararium` is system canon: the suite stands as a Kahu hand (a counted admission AND a sentinel membership). */
const KAHU = await kahuHand();

const REPO = new URL("../../..", import.meta.url).pathname;
const CORE = path.join(TW5_CORE_DIR, TW5_CORE_SCRIPT_FILENAME);
const coreBlobSkip = existsSync(CORE)
  ? false
  : `TW5 core blob absent at ${CORE} — run: pnpm --filter @lararium/tw5 build:tw5-vendor`;

/** The house bags the seed carries: the two large ones and the leaf bags whose non-`.mem` carriers (a csv table, a stylesheet) stand beside them. */
const HOUSE_BAGS = ["lararium", "elyncia", "sdm"] as const;
/** The bag each corpus lands in. The house canon serves from git and takes no INGEST, so its files land in a bag of the test's own:
 *  this suite reads the bytes' round trip, which no bag name moves. */
const landsIn = (bag: (typeof HOUSE_BAGS)[number]): string => bagUri(bag === "lararium" ? "corpus" : bag);

/** Every tracked file under one bag, repo-relative. */
function trackedFiles(bag: string): string[] {
  return execFileSync("git", ["ls-files", "-z", "--", `bags/${bag}`], { cwd: REPO, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
    .split("\0").filter((f) => f !== "");
}

/** Every file under a directory, relative to it, sorted. */
function walk(dir: string): string[] {
  return (readdirSync(dir, { recursive: true }) as string[])
    .filter((f) => statSync(path.join(dir, f)).isFile())
    .map((f) => f.split(path.sep).join("/"))
    .sort();
}

const allowCap = async (_a: CapabilityAccess, _b: string): Promise<CapabilityVerifyResult> => ({ ok: true });
function ctx(composite: CompositeStore, args: Record<string, unknown>, requestId: string): VerbContext {
  const invocation: Verb = {
    requestId, title: `lar:///lararium.local.vm/verbs/${requestId}`,
    action: "INGEST", args, targets: [], batchMode: "best-effort",
    status: "pending", requestedBy: "operator-test", requestedAt: "2026-10-13T00:00:00Z",
  };
  return { daemon: composite, invocation, cap: allowCap };
}

/** The INGEST carriers as the gesture packs them (`submitIngest`), bodies inline. */
function wireCarriers(candidates: readonly ScanEntry[]): Array<Record<string, unknown>> {
  return candidates.map((r) => ({
    uri: r.uri, file: r.file, size: Buffer.byteLength(r.text, "utf8"), diskHash: r.diskHash, syncedHash: r.syncedHash,
    ...(r.syncedRecordsHash !== undefined ? { syncedRecordsHash: r.syncedRecordsHash } : {}),
    ext: r.ext, text: r.text, ...(r.meta !== undefined ? { meta: r.meta } : {}),
  }));
}

// ── The framing classes a canonical render may move, each backed by the writer's law ───────────────
// (`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext-framing#/canonical-form`). A class names what a later
// REAL change would normalize as it writes; an unchanged carrier keeps its bytes.
const META_FENCE_RE = /```toml meta\n[\s\S]*?\n```\n/g;
const CHECK_RE = /ni:\/\/\/sha-256;[A-Za-z0-9_-]+/g;
const noCheck = (t: string) => t.replace(CHECK_RE, "ni:///sha-256;<CHECK>");
const noMeta = (t: string) => noCheck(t).replace(META_FENCE_RE, "```toml meta\n<META>\n```\n");
const noMargins = (t: string) => noMeta(t).replace(/\n{2,}/g, "\n");
const sidecarSet = (t: string) => t.split("\n").filter((l) => l !== "").sort().join("\n");

/** One meta fence read as data: sorted key and value pairs, whatever order, column or table spelling the fence wears. */
function metaData(fence: string): string {
  const fields = parseTaploFields(fence.replace(/^```toml meta\n/, "").replace(/\n```\n$/, ""));
  return JSON.stringify(Object.keys(fields).sort().map((k) => [k, fields[k]]));
}

type FramingClass = "check-restamp" | "meta-layout" | "blank-margin" | "sidecar-layout";

/** The named classes that together account for the distance between a carrier's bytes and its render, or null. */
function framingClassesOf(disk: { body: string; meta?: string }, render: { body: string; meta?: string }): FramingClass[] | null {
  const out = new Set<FramingClass>();
  if (disk.body !== render.body) {
    if (noCheck(disk.body) !== noCheck(render.body)) {
      if (noMeta(disk.body) !== noMeta(render.body)) {
        if (noMargins(disk.body) !== noMargins(render.body)) return null;
        out.add("blank-margin");
      }
      const diskMeta = disk.body.match(META_FENCE_RE) ?? [], renderMeta = render.body.match(META_FENCE_RE) ?? [];
      if (diskMeta.join("") !== renderMeta.join("")) {
        // LAYOUT ALONE: each fence, read as data by the grammar's own TOML reader, states the same
        // keys and values on both sides. A key or a value the render would move names no layout.
        if (diskMeta.length !== renderMeta.length) return null;
        for (let i = 0; i < diskMeta.length; i++) if (metaData(diskMeta[i]!) !== metaData(renderMeta[i]!)) return null;
        out.add("meta-layout");
      }
    }
    out.add("check-restamp");
  }
  if (disk.meta !== render.meta) {
    if (disk.meta === undefined || render.meta === undefined) return null;
    if (sidecarSet(disk.meta) !== sidecarSet(render.meta)) return null;
    out.add("sidecar-layout");
  }
  return [...out];
}

/** The tree's agreements as they rest on disk, read by a fresh instance: each entry under its carrier's key and its path. An entry's
 *  `observed` (what the projector last read of the file) stands apart from its agreement, so the fixed point reads without it. */
function restingEntries(dir: string): Record<string, unknown> {
  return Object.fromEntries(new SyncedTree(dir).entries().map((r) => {
    const { observed: _observed, ...agreement } = r.base;
    return [`${r.bagId}\0${r.uri}\0${r.base.path}`, agreement];
  }));
}

describe.skipIf(coreBlobSkip)(
  `the seed's fixed point over the house bags${coreBlobSkip ? ` [SKIPPED: ${coreBlobSkip}]` : ""}`,
() => {
  let scratch = "";
  let engine: TW5Engine;
  let tree: SyncedTree;
  let projector: LarDiskProjector;
  const tracked = new Map<string, string[]>();
  const firstWaveEntries = new Map<string, Array<Record<string, unknown>>>();
  const settlements = new Map<string, { waves: number; refused: number; conflicts: number; recorded: number; submitted: number }>();
  let pinnedByGesture: Record<string, unknown> = {};
  const captured: string[] = [];
  const refusals: string[] = [];
  const stores = new Map<string, MemoryTiddlerStore>();

  beforeAll(async () => {
    scratch = mkdtempSync(path.join(tmpdir(), "lar-seed-fixed-point-"));
    for (const bag of HOUSE_BAGS) {
      const files = trackedFiles(bag);
      tracked.set(bag, files);
      for (const f of files) {
        mkdirSync(path.dirname(path.join(scratch, f)), { recursive: true });
        cpSync(path.join(REPO, f), path.join(scratch, f));
      }
    }
    engine = new TW5Engine();
    await engine.boot(vendoredCore(), houseSkins());
    tree = new SyncedTree(path.join(scratch, "state", "synced-tree"));

    // THE SEED'S GESTURE, one bag at a time: scan, INGEST, record what landed.
    const composite = new CompositeStore();
    for (const bag of HOUSE_BAGS) {
      const store = new MemoryTiddlerStore(landsIn(bag));
      stores.set(bag, store);
      composite.addLayer({ bagId: landsIn(bag), store, writable: true, defaultWritable: false });
    }
    const table = new VerbTable();
    registerActionReactors(table, { kahuReach: KAHU, composite, tw5: makeTw5Deserializer(engine) });
    for (const bag of HOUSE_BAGS) {
      const scan = scanSource(scratch, path.join(scratch, "bags", bag), landsIn(bag), cliTree(tree))!;
      const candidates = candidatesOf(scan.entries);
      // The island answers through the daemon's own outcome bound, so a whole-bag wave crosses the entry cap
      // and the gesture settles it as it does against a standing vessel: asking again under the cap.
      let wave = 0;
      const submit = async (o: SubmitIngestOpts): Promise<SubmitResult> => {
        const requestId = `req-seed-${bag}-${++wave}`;
        const args = { "source-uri": `file://${scratch}/bags/${bag}`, "to-bag": o.toBag, "change-id": `seed-${bag}-${wave}`, carriers: wireCarriers(o.candidates) };
        const result = await table.get("INGEST")!(args, ctx(composite, args, requestId)) as Record<string, unknown>;
        const entries = result["carriers"] as Array<Record<string, unknown>>;
        // THE FIRST PASS CRESTS IN WAVES (`settleIngest`): each carrier's first entry names its landing; a later re-ask
        // under the entry cap reads `noop` over a carrier the first pass already landed, so the first entry seen stands.
        const seen = new Map((firstWaveEntries.get(bag) ?? []).map((r) => [String(r["uri"]), r] as const));
        for (const r of entries) if (!seen.has(String(r["uri"]))) seen.set(String(r["uri"]), r);
        firstWaveEntries.set(bag, [...seen.values()]);
        return { status: "done", requestId, results: { [VERB_RESULT_KEY]: { ok: true, output: boundOutcomeOutput(result) } } } as SubmitResult;
      };
      const settled = await settleIngest({ source: path.join(scratch, "bags", bag), toBag: landsIn(bag), candidates, did: "did:test" }, cliTree(tree), submit);
      settlements.set(bag, { waves: wave, refused: settled.refused.length, conflicts: settled.conflicts.length, recorded: settled.recorded, submitted: candidates.length });
    }
    pinnedByGesture = restingEntries(path.join(scratch, "state", "synced-tree"));

    // THE RECORDS REACH THE WIKI as a wave lands them: each under its title, stamped with the bag it came from.
    const $tw = engine.$tw as unknown as { Tiddler: new (...f: Array<Record<string, unknown>>) => unknown; wiki: { addTiddler(t: unknown): void } };
    for (const bag of HOUSE_BAGS) {
      const store = stores.get(bag)!;
      for (const title of await store.listVisible()) {
        const rec = await store.get(title);
        if (rec && !rec.meta?.deleted) $tw.wiki.addTiddler(new $tw.Tiddler(rec.tiddler as Record<string, unknown>));
      }
    }

    // THE PROJECTING LEG, wired as the island wires it (`mountDiskProjection`).
    const deserializer = makeTw5Deserializer(engine);
    projector = new LarDiskProjector({
      mirrors: HOUSE_BAGS.map((bag) => ({ bagId: landsIn(bag), mirrorRoot: path.join(scratch, "bags", bag) })),
      stores: new Map([...stores].map(([bag, store]) => [landsIn(bag as (typeof HOUSE_BAGS)[number]), store] as const)),
      carrierFileFn: (uri) => { try { return Promise.resolve(exportCarrierFile(engine, uri)); } catch { return Promise.resolve(null); } },
      canonicalizeFn: canonicalizeCarrierText,
      canonicalizeNativeFn: (uri, ext, body, meta) => canonicalizeNativeCarrierText(deserializer, uri, ext, body, meta),
      syncedTree: tree,
      capture: async (moved) => { captured.push(`${moved.uri}: ${moved.path}`); return { kind: "refused", why: "the corpus vector captures nothing" }; },
      onRefusal: (info) => { refusals.push(`${info.uri}: ${info.reason}`); },
    });
    const stop = projector.start(engine);
    await projector.idle();
    await stop();
  });

  afterAll(() => { if (scratch) rmSync(scratch, { recursive: true, force: true }); });

  test("the corpus presents every house bag, and the seed lands every carrier", () => {
    for (const bag of HOUSE_BAGS) {
      const carriers = tracked.get(bag)!.filter((f) => !f.endsWith(".meta"));
      expect(carriers.length, `bags/${bag} presents carriers`).toBeGreaterThan(10);
      const entries = firstWaveEntries.get(bag)!;
      const notLanded = entries.filter((r) => r["decision"] !== "ingest").map((r) => `${String(r["uri"])}: ${String(r["decision"])} ${JSON.stringify(r["warnings"] ?? r["reason"] ?? "")}`);
      expect(notLanded, `bags/${bag}: every carrier lands`).toEqual([]);
      expect(entries.length).toBeGreaterThan(10);
      // The wave crossed the outcome's entry cap, and the gesture still pinned a base for every carrier.
      const settled = settlements.get(bag)!;
      expect(settled.submitted).toBe(entries.length);
      expect(settled.recorded).toBe(entries.length);
      expect(settled.refused + settled.conflicts).toBe(0);
    }
  });

  test("the gesture and the projector pin the same base: the projection pass moves no entry of the tree", () => {
    const after = restingEntries(path.join(scratch, "state", "synced-tree"));
    expect(Object.keys(pinnedByGesture).length).toBeGreaterThan(300);
    expect(after).toEqual(pinnedByGesture);
  });

  test("the projection wrote nothing: every tracked file reads byte for byte as it arrived", () => {
    const moved: string[] = [];
    for (const bag of HOUSE_BAGS) {
      for (const f of tracked.get(bag)!) {
        const at = path.join(scratch, f);
        if (!existsSync(at)) { moved.push(`${f}: LEFT`); continue; }
        if (!readFileSync(at).equals(readFileSync(path.join(REPO, f)))) moved.push(`${f}: bytes moved`);
      }
    }
    expect(moved, `${moved.length} tracked file(s) the seed rewrote or removed`).toEqual([]);
  });

  test("no file arrived: the scratch bags hold the tracked paths and nothing else", () => {
    for (const bag of HOUSE_BAGS) {
      const here = walk(path.join(scratch, "bags", bag)).map((f) => `bags/${bag}/${f}`);
      expect(here).toEqual([...tracked.get(bag)!].sort());
    }
  });

  test("no file went to capture and no ward refusal surfaced", () => {
    expect(captured).toEqual([]);
    expect(refusals).toEqual([]);
  });

  test("a second scan reads every carrier unchanged, and a second projection pass writes nothing", async () => {
    const reopened = new SyncedTree(path.join(scratch, "state", "synced-tree"));
    for (const bag of HOUSE_BAGS) {
      const scan = scanSource(scratch, path.join(scratch, "bags", bag), landsIn(bag), cliTree(reopened))!;
      const unsettled = scan.entries.filter((r) => r.status !== "unchanged").map((r) => `${r.uri}: ${r.status}`);
      expect(unsettled, `bags/${bag}: the second seed submits nothing`).toEqual([]);
      expect(scan.entries.length).toBeGreaterThan(10);
    }
    const before = new Map<string, number>();
    for (const bag of HOUSE_BAGS) for (const f of tracked.get(bag)!) before.set(f, statSync(path.join(scratch, f)).mtimeMs);
    const stop = projector.start(engine);
    await projector.idle();
    await stop();
    const touched = [...before].filter(([f, at]) => statSync(path.join(scratch, f)).mtimeMs !== at).map(([f]) => f);
    expect(touched).toEqual([]);
  });

  test("a vessel that lost its tree meets the whole corpus with no base: no file moves, none goes to capture, and every base pins anew", async () => {
    // The projector first meets every file on disk with the records standing and NO base at all. With no
    // base a real difference goes to capture, so this pass measures every carrier class the congruences read
    // (framed memes, native text, sidecar pairs, binary bodies) for a false capture over an unchanged corpus.
    const lost = new SyncedTree(path.join(scratch, "state", "synced-tree-lost"));
    const deserializer = makeTw5Deserializer(engine);
    const raised: string[] = [];
    const pending: string[] = [];
    const fresh = new LarDiskProjector({
      mirrors: HOUSE_BAGS.map((bag) => ({ bagId: landsIn(bag), mirrorRoot: path.join(scratch, "bags", bag) })),
      stores: new Map([...stores].map(([bag, store]) => [landsIn(bag as (typeof HOUSE_BAGS)[number]), store] as const)),
      carrierFileFn: (uri) => { try { return Promise.resolve(exportCarrierFile(engine, uri)); } catch { return Promise.resolve(null); } },
      canonicalizeFn: canonicalizeCarrierText,
      canonicalizeNativeFn: (uri, ext, body, meta) => canonicalizeNativeCarrierText(deserializer, uri, ext, body, meta),
      syncedTree: lost,
      capture: async (moved) => { raised.push(`capture ${moved.uri}: ${moved.path}`); return { kind: "refused", why: "the corpus vector captures nothing" }; },
      onRefusal: (info) => { raised.push(`${info.uri}: ${info.reason}`); },
      onPendingRemoval: (info) => { pending.push(`${info.bagId}: ${info.count}`); },
    });
    const before = new Map<string, number>();
    for (const bag of HOUSE_BAGS) for (const f of tracked.get(bag)!) before.set(f, statSync(path.join(scratch, f)).mtimeMs);
    const stop = fresh.start(engine);
    await fresh.idle();
    await stop();
    expect(raised).toEqual([]);
    expect(pending).toEqual([]);
    expect([...before].filter(([f, at]) => statSync(path.join(scratch, f)).mtimeMs !== at).map(([f]) => f)).toEqual([]);
    // Every base the gesture pinned stands again, at the same path, under the same two hashes.
    const repinned = restingEntries(path.join(scratch, "state", "synced-tree-lost"));
    expect(repinned).toEqual(pinnedByGesture);
  });

  test("every carrier whose render differs from its bytes falls in a named framing class", () => {
    const unnamed: string[] = [];
    const byClass = new Map<string, number>();
    let differing = 0;
    for (const bag of HOUSE_BAGS) {
      for (const f of tracked.get(bag)!) {
        if (f.endsWith(".meta")) continue;
        const rel = f.slice(`bags/${bag}/`.length);
        // A bag's own declaration stays on disk and never becomes a record (`listCarriers`).
        if (rel === BAG_MANIFEST_FILE) continue;
        const uri = `lar:///${rel.replace(/\.[^/.]+$/, "")}`;
        const file = exportCarrierFile(engine, uri);
        if (file === null) { unnamed.push(`${f}: the wiki holds no record under ${uri}`); continue; }
        if (!f.endsWith(file.ext)) { unnamed.push(`${f}: arrived as ${path.extname(f)} and would leave as ${file.ext}`); continue; }
        if (file.encoding === "base64" || file.pointerCid !== undefined) continue;
        const metaAt = path.join(REPO, `${f}.meta`);
        const disk = { body: readFileSync(path.join(REPO, f), "utf8"), ...(existsSync(metaAt) ? { meta: readFileSync(metaAt, "utf8") } : {}) };
        const render = { body: file.body, ...(file.metaBody !== undefined ? { meta: file.metaBody } : {}) };
        const classes = framingClassesOf(disk, render);
        if (classes === null) { unnamed.push(`${f}: the render moves bytes no framing class names`); continue; }
        if (classes.length === 0) continue;
        differing++;
        for (const c of classes) byClass.set(c, (byClass.get(c) ?? 0) + 1);
      }
    }
    expect(unnamed).toEqual([]);
    // The reading a person takes from a run: how many carriers stand in another framing, by class.
    console.info(`[seed-fixed-point] ${differing} carrier(s) stand in a framing their render would normalize: ${JSON.stringify(Object.fromEntries(byClass))}`);
  });

  test("every native carrier and its .meta render byte for byte: a non-memetic file stands in no framing class", () => {
    // A framing class licenses a memetic carrier to rest in a layout its render would normalize. A native
    // carrier (a table, a stylesheet, a markdown or text file) and its sidecar carry no fence, check or margin
    // to normalize, so its render equals its bytes, the sidecar's field order included: a seed over a
    // fresh state, which pins no base first, writes the render and so rewrites any carrier that differs.
    const moved: string[] = [];
    let native = 0;
    for (const bag of HOUSE_BAGS) {
      for (const f of tracked.get(bag)!) {
        if (f.endsWith(".meta") || f.endsWith(".mem")) continue;
        const rel = f.slice(`bags/${bag}/`.length);
        if (rel === BAG_MANIFEST_FILE) continue;
        const file = exportCarrierFile(engine, `lar:///${rel.replace(/\.[^/.]+$/, "")}`);
        if (file === null || file.encoding === "base64" || file.pointerCid !== undefined) continue;
        native++;
        const metaAt = path.join(REPO, `${f}.meta`);
        const diskMeta = existsSync(metaAt) ? readFileSync(metaAt, "utf8") : undefined;
        if (!f.endsWith(file.ext)) moved.push(`${f}: leaves as ${file.ext}`);
        if (file.body !== readFileSync(path.join(REPO, f), "utf8")) moved.push(`${f}: body`);
        if (file.metaBody !== diskMeta) moved.push(`${f}.meta: ${JSON.stringify(diskMeta)} renders ${JSON.stringify(file.metaBody)}`);
      }
    }
    expect(native, "the corpus presents native carriers").toBeGreaterThan(5);
    expect(moved).toEqual([]);
  });

  test("CONTROL: the classifier refuses a moved body, a lost sidecar field and a changed meta value", () => {
    const body = "<<^ code=`&#x0002;`>>\n\n```toml meta\na = 1\n```\n\nprose\n\n<<^ code=`&#x0003;` bcc=`ni:///sha-256;AAAA`>>\n";
    expect(framingClassesOf({ body }, { body })).toEqual([]);
    expect(framingClassesOf({ body }, { body: body.replace("prose", "other prose") })).toBeNull();
    expect(framingClassesOf({ body, meta: "title: x\ntype: text/markdown\nsource: y\n" }, { body, meta: "title: x\ntype: text/plain" })).toBeNull();
    expect(framingClassesOf({ body, meta: "title: x\ntype: text/markdown\n" }, { body, meta: "type: text/markdown\ntitle: x" })).toEqual(["sidecar-layout"]);
    expect(framingClassesOf({ body }, { body: body.replace("prose\n\n", "prose\n\n\n").replace("AAAA", "BBBB") })).toEqual(["blank-margin", "check-restamp"]);
    expect(framingClassesOf({ body }, { body: body.replace("a = 1", "a = 2").replace("AAAA", "BBBB") })).toBeNull();
    const table = body.replace("a = 1", "a = 1\n\n[ref]\nkey = \"v\"");
    expect(framingClassesOf({ body: table }, { body: body.replace("a = 1", "a       = 1\nref-key = \"v\"").replace("AAAA", "BBBB") })).toEqual(["meta-layout", "check-restamp"]);
  });

  test("CONTROL: a real change to one record writes that carrier and no other", async () => {
    const victim = "lar:///ha.ka.ba/wsl2/setup";
    const at = path.join(scratch, "bags/lararium/ha.ka.ba/wsl2/setup.mem");
    const neighbour = path.join(scratch, "bags/lararium/ha.ka.ba/lares/ref/RFC-2119.mem");
    const neighbourBefore = readFileSync(neighbour);
    const before = readFileSync(at, "utf8");
    const $tw = engine.$tw as unknown as {
      Tiddler: new (...f: Array<unknown>) => unknown;
      wiki: { addTiddler(t: unknown): void; getTiddler(t: string): { fields: Record<string, unknown> } | undefined; addEventListener(type: string, fn: (changes: Record<string, unknown>) => void): void };
    };
    const stop = projector.start(engine);
    await projector.idle();
    const standing = $tw.wiki.getTiddler(victim)!;
    // The wiki dispatches a change on a later turn; the vector waits on that dispatch, then on the gate.
    const dispatched = new Promise<void>((resolve) => { $tw.wiki.addEventListener("change", (changes) => { if (victim in changes) resolve(); }); });
    $tw.wiki.addTiddler(new $tw.Tiddler(standing, { role: "a role a hand changed in the wiki" }));
    await dispatched;
    await projector.idle();
    await stop();
    const after = readFileSync(at, "utf8");
    expect(after).not.toBe(before);
    expect(after).toContain("a role a hand changed in the wiki");
    expect(readFileSync(neighbour).equals(neighbourBefore)).toBe(true);
  });
});
