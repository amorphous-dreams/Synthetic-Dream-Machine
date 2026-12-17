/**
 * load-measure-roads — the measure `bag-load-measure` runs on the live bag, run here on a synthetic one (stage.loads.the-live-bag).
 *
 *   M1  the rest's shape reads off its keys and Automerge's framing: a folded rest names its `document` chunk, a run of
 *       incrementals its `change` chunks, and every framed chunk lands in rest order
 *   M2  every road loads the same document in a fresh child (same heads, same changes), and the one call raises the engine
 *       several times what a chunk at a time raises
 *   M3  the fold answers its save's own raise and a compressed document; the compressed road loads it, keeping every change
 *       (COMPACTION WITHOUT FORGETTING), and raises less than the one call
 *   M4  a road the asker did not name never runs; the compressed road asked alone runs the fold it needs first
 *   M5  THROUGH THE SEAL: the rest rests sealed (`SealedDocumentStore` over the fixture holder), reads back by role as the verb
 *       reads it (`loadRange` of snapshot, then incremental), opens chunk-whole, and measures as the clear rest does
 *   M6  the child carries its own ceiling: a road past the cap falls inside the child and names a reason, the asker stands,
 *       and the same road under a wide cap answers with the raise of reading every change
 */
import { describe, expect, test } from "vitest";
import * as A from "@automerge/automerge";
import type { Chunk, StorageAdapterInterface, StorageKey } from "@automerge/automerge-repo";
import { measureLoadRoads, restFrames, loadRoadsOf, type RestPart } from "../src/load-measure.js";
import { faceProofSubjectRef } from "../../lararium-mesh/src/face-proof-subjects.js";
import { SealedDocumentStore } from "../../lararium-mesh/src/sealed-doc-store.js";
import { vessel, world } from "../../lararium-mesh/tests/content-key-fixture.js";

function memoryAdapter(): StorageAdapterInterface {
  const bytes = new Map<string, Uint8Array>();
  const name = (key: StorageKey): string => key.join("\u0000");
  const starts = (key: string, prefix: StorageKey): boolean => key.split("\u0000").slice(0, prefix.length).join("\u0000") === name(prefix);
  return {
    async load(key) { const got = bytes.get(name(key)); return got ? Uint8Array.from(got) : undefined; },
    async save(key, data) { bytes.set(name(key), Uint8Array.from(data)); },
    async remove(key) { bytes.delete(name(key)); },
    async loadRange(prefix): Promise<Chunk[]> {
      return [...bytes].filter(([key]) => starts(key, prefix)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, data]) => ({ key: key.split("\u0000"), data: Uint8Array.from(data) }));
    },
    async removeRange(prefix) { for (const key of [...bytes.keys()]) if (starts(key, prefix)) bytes.delete(key); },
  };
}

type Bag = { t: Record<string, { text?: A.ImmutableString; body?: string; m: string }> };

function span(seed: number, n: number): string {
  let r = seed * 2654435761 >>> 0, s = "";
  for (let i = 0; i < n; i++) { r = (Math.imul(r, 1103515245) + 12345) >>> 0; s += String.fromCharCode(97 + (r >>> 16) % 26); }
  return s;
}

/** A small census-shaped history: records written once, text bodies grown by splices, a few ledgers rewritten whole. */
function history(): { doc: A.Doc<Bag>; perChange: Uint8Array[] } {
  let doc = A.from<Bag>({ t: {} });
  const perChange: Uint8Array[] = [A.save(doc)];
  let heads = A.getHeads(doc);
  const step = (fn: (d: Bag) => void): void => { doc = A.change(doc, fn); perChange.push(A.saveSince(doc, heads)); heads = A.getHeads(doc); };
  for (let i = 0; i < 120; i += 6) step((d) => { for (let j = i; j < i + 6; j++) d.t[`r-${j}`] = { text: new A.ImmutableString(span(j, 300)), m: `m${j}` }; });
  for (let i = 0; i < 300; i++) step((d) => {
    const k = `x-${i % 30}`;
    if (d.t[k] === undefined) d.t[k] = { body: "", m: "" };
    A.splice(d, ["t", k, "body"], d.t[k]!.body!.length, 0, span(90_000 + i, 150));
  });
  const ledgers = ["", "", ""];
  for (let i = 0; i < 120; i++) { const b = i % 3; ledgers[b] += span(70_000 + i, 400); step((d) => { d.t[`led-${b}`] = { text: new A.ImmutableString(ledgers[b]!), m: `l${i}` }; }); }
  return { doc, perChange };
}

describe("bag-load-measure's road runner, on a synthetic rest", () => {
  const { doc, perChange } = history();
  const heads = A.getHeads(doc).sort();
  const changes = perChange.length;
  // A rest as the house keeps it between folds: one folded snapshot of the first half, the rest as incrementals.
  const half = Math.floor(perChange.length / 2);
  let early = A.init<Bag>();
  for (const p of perChange.slice(0, half)) early = A.loadIncremental(early, p);
  const parts: RestPart[] = [
    { role: "snapshot", key: "s-0", data: A.save(early) },
    ...perChange.slice(half).map((data, i) => ({ role: "incremental" as const, key: `i-${i}`, data })),
  ];

  test("M1 — the rest's shape names its folded snapshot and its change chunks, framed in rest order", () => {
    const { shape, frames, whole } = restFrames(parts);
    expect(shape.snapshots).toBe(1);
    expect(shape.incrementals).toBe(perChange.length - half);
    expect(shape.chunks.document).toBe(1);
    expect(shape.chunks.change + shape.chunks["compressed-change"]).toBe(perChange.length - half);
    expect(shape.framed).toBe(true);
    expect(frames[0]!.start).toBe(0);
    expect(frames[frames.length - 1]!.end).toBe(whole.length);
    for (let i = 1; i < frames.length; i++) expect(frames[i]!.start).toBe(frames[i - 1]!.end);
  });

  test("M2–M3 — every road reads one document; the one call outweighs a chunk at a time; the fold keeps every change", async () => {
    const m = await measureLoadRoads(parts, { bundle: 16 });
    const by = Object.fromEntries(m.roads.map((r) => [r.road, r]));
    for (const r of m.roads) {
      expect(r.ok, `${r.road}: ${r.fell ?? ""}`).toBe(true);
      expect(r.changes).toBe(changes);
      expect(r.heads).toEqual(heads);
    }
    expect(m.sameHeads).toBe(true);
    expect(by["one-call"]!.raisedBytes!).toBeGreaterThan(by["chunkwise"]!.raisedBytes! * 2);
    expect(by["chunkwise"]!.calls).toBe(restFrames(parts).frames.length);
    expect(by["fold"]!.compressedBytes!).toBeGreaterThan(0);
    expect(by["fold"]!.saveRaisedBytes).toBeGreaterThanOrEqual(0);
    expect(by["compressed"]!.raisedBytes!).toBeLessThan(by["one-call"]!.raisedBytes!);
  }, 120_000);

  test("M4 — an unnamed road never runs; the compressed road alone runs its fold first", async () => {
    expect(loadRoadsOf(undefined)).toEqual(["chunkwise", "bundles", "compressed", "one-call", "fold"]);
    expect(() => loadRoadsOf("one-call,sideways")).toThrow(/load-measure-road-unknown/);
    const m = await measureLoadRoads(parts, { roads: loadRoadsOf("compressed") });
    expect(m.roads.map((r) => r.road)).toEqual(["fold", "compressed"]);
    expect(m.roads.every((r) => r.ok)).toBe(true);
  }, 120_000);

  test("M6 — a road past the cap falls inside its child; under a wide cap it answers, every change read", async () => {
    const tight = await measureLoadRoads(parts, { roads: loadRoadsOf("one-call"), capMb: 3 });
    expect(tight.capMb).toBe(3);
    expect(tight.roads[0]!.ok).toBe(false);
    expect(tight.roads[0]!.fell).toBeTruthy();
    const wide = await measureLoadRoads(parts, { roads: loadRoadsOf("one-call"), capMb: 512 });
    expect(wide.roads[0]!.ok, wide.roads[0]!.fell ?? "").toBe(true);
    expect(wide.roads[0]!.changes).toBe(changes);
    expect(wide.roads[0]!.changesRaisedBytes).toBeGreaterThanOrEqual(0);
  }, 120_000);

  test("M5 — through the seal: the rest reads back by role, opens chunk-whole, and measures as the clear rest does", async () => {
    const w = world();
    const v = await vessel(w, "a");
    const own = faceProofSubjectRef(v.chain.scope);
    const inner = memoryAdapter();
    const store = new SealedDocumentStore({
      inner,
      bagOf: () => ({ bagId: "lar:///ha.ka.ba/@test/bags/daemon-working", face: own }),
      sessionFace: () => own,
      sessionOf: () => ({ id: "the-writing-session", subject: own }),
      seal: ({ bagId, values }) => v.holder.sealValues({ bagId, values, signer: v.signer }),
      open: (args) => v.holder.openValue(args),
    });
    const DOC = "load-measure-doc";
    for (const [n, p] of parts.entries()) await store.save([DOC, p.role, String(n).padStart(6, "0")], p.data);
    // No clear byte rests: every value at rest differs from the bytes the engine wrote.
    for (const c of await inner.loadRange([DOC])) expect(parts.some((p) => p.data.length === c.data!.length && p.data.every((x, i) => x === c.data![i]))).toBe(false);
    // The verb's read: snapshot, then incremental, each through the sealed store.
    const read: RestPart[] = [];
    for (const role of ["snapshot", "incremental"] as const) for (const c of await store.loadRange([DOC, role])) read.push({ role, key: c.key.join("/"), data: c.data! });
    expect(read.map((p) => p.data.length)).toEqual(parts.map((p) => p.data.length));
    expect(restFrames(read).shape).toEqual(restFrames(parts).shape);
    const m = await measureLoadRoads(read, { roads: loadRoadsOf("one-call,chunkwise") });
    expect(m.roads.map((r) => [r.road, r.ok, r.changes])).toEqual([["chunkwise", true, changes], ["one-call", true, changes]]);
    expect(m.sameHeads).toBe(true);
  }, 120_000);
});
