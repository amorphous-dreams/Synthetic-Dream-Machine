/**
 * load-road — WHAT THE HOUSE'S SEALED LOAD ROAD SPENDS, by road, on a scalar-version-heavy bag (stage.loads.meets-the-elders).
 *
 * The elders' reading (lar:///ha.ka.ba/memory/research/crdt-elders-on-woven-documents) carries Automerge's ~10x between a
 * history loaded change by change and one loaded compressed, and points at the house's sealed load. `load-peak` P4 measured
 * three roads alike, but each handed the engine the WHOLE history in ONE call (its snapshot held an empty document): it never
 * measured a road that applies the history a chunk at a time. This suite rests one history through the sealed store
 * (`SealedDocumentStore` over the fixture holder: every chunk seals at rest and opens on load), reads it back as the Repo
 * does (`loadRange` snapshot, then incremental), and loads the opened bytes in a FRESH node process per road, reading the
 * engine's own linear memory before and after (its high water: wasm pages never return).
 *
 *   R1  the sealed store hands the engine the very chunks the engine rested: it decrypts chunk-whole and splits nothing, so
 *       the road the bytes take into the engine decides the load, never the seal
 *   R2  THE ROAD DECIDES: the same opened bytes in ONE call (`loadIncremental(init(), …)`, the road automerge-repo's
 *       `loadDoc` and `import` took) raise the engine several times what they raise a chunk at a time; one compressed
 *       document (a compacted rest) lands between
 *   R3  THE CURE (patches/@automerge__automerge-repo@2.6.0-alpha.5.patch): the installed Repo's own `storageSubsystem.loadDoc`
 *       and `import` apply a stored run in bundles of 64 chunks, and raise the engine a fraction of the one call, within
 *       reach of the chunk-at-a-time road (measured on 4,845 changes: one call 448 MB in 2.9 s, a chunk at a time 16 MB in
 *       20 s, bundles of 64 27 MB in 7.5 s)
 */
import { describe, expect, test } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import * as A from "@automerge/automerge";
import type { Chunk, StorageAdapterInterface, StorageKey } from "@automerge/automerge-repo";
import { sha256 } from "@noble/hashes/sha2.js";
import { faceProofSubjectRef } from "../src/face-proof-subjects.js";
import { hex } from "../src/crypto.js";
import { SealedDocumentStore } from "../src/sealed-doc-store.js";
import { vessel, world, type Vessel } from "./content-key-fixture.js";

const resolve = createRequire(import.meta.url).resolve;
const ENGINE = pathToFileURL(resolve("@automerge/automerge")).href;
const REPO = pathToFileURL(resolve("@automerge/automerge-repo")).href;
const BAG = "lar:///ha.ka.ba/@test/bags/daemon-working";
const DOC = "load-road-doc";
const MB = 1024 * 1024;

type Road = "one-call" | "chunkwise" | "compressed" | "repo-loadDoc" | "repo-import";

/**
 * The child: it stands the engine (and, for the Repo's roads, a store-less Repo over an in-memory adapter holding the opened
 * chunks), finds the engine's wasm memory through its own inspector session (as `load-peak` does), loads by the named road,
 * and prints the raise with the doc's ops and changes.
 *   one-call      A.loadIncremental(A.init(), concat): the road the stock Repo's loadDoc takes
 *   chunkwise     each opened chunk applied alone, in order
 *   compressed    A.load of one compressed document (part 0 alone)
 *   repo-loadDoc  the installed Repo's storageSubsystem.loadDoc over the opened chunks, as the vessel's Repo loads
 *   repo-import   the installed Repo's import of the concatenation, as the island's seed loads
 */
const CHILD = String.raw`
import { readFileSync } from "node:fs";
import { Session } from "node:inspector";
const [engineUrl, repoUrl, road, ...files] = process.argv.slice(1);
const A = await import(engineUrl);
const { Repo, generateAutomergeUrl, interpretAsDocumentId } = await import(repoUrl);
const parts = files.map((f) => new Uint8Array(readFileSync(f)));
const bytes = new Map(parts.map((p, i) => [["load-road-doc", i === 0 && road === "compressed" ? "snapshot" : "incremental", String(i).padStart(6, "0")].join("\u0000"), p]));
const adapter = {
  async load(key) { return bytes.get(key.join("\u0000")); },
  async save() {}, async remove() {}, async removeRange() {},
  async loadRange(prefix) {
    const at = prefix.join("\u0000");
    return [...bytes].filter(([k]) => k.startsWith(at)).sort(([a], [b]) => a < b ? -1 : 1).map(([k, data]) => ({ key: k.split("\u0000"), data }));
  },
};
const repo = new Repo({ storage: adapter, network: [] });
const s = new Session(); s.connect();
const post = (m, p) => { let a, f; s.post(m, p, (e, r) => { f = e; a = r; }); if (f) throw f; return a; };
const proto = post("Runtime.evaluate", { expression: "WebAssembly.Instance.prototype", objectGroup: "g" });
const found = post("Runtime.queryObjects", { prototypeObjectId: proto.result.objectId, objectGroup: "g" });
post("Runtime.callFunctionOn", { objectId: found.objects.objectId, objectGroup: "g", returnByValue: true,
  functionDeclaration: "function(){ globalThis.__m = this.filter(i => typeof i.exports.wasmReleaseInfo === 'function').map(i => Object.values(i.exports).find(x => x instanceof WebAssembly.Memory)).filter(Boolean); }" });
s.disconnect();
const mems = globalThis.__m;
const engine = () => mems.reduce((n, m) => n + m.buffer.byteLength, 0);
const before = engine();
let doc;
if (road === "one-call") doc = A.loadIncremental(A.init(), Buffer.concat(parts));
else if (road === "chunkwise") { doc = A.init(); for (const p of parts) doc = A.loadIncremental(doc, p); }
else if (road === "compressed") doc = A.load(parts[0]);
else if (road === "repo-loadDoc") doc = await repo.storageSubsystem.loadDoc("load-road-doc");
else if (road === "repo-import") doc = repo.import(Buffer.concat(parts), { docId: interpretAsDocumentId(generateAutomergeUrl()) }).doc();
const st = A.stats(doc);
process.stdout.write(JSON.stringify({ raised: engine() - before, ops: st.numOps, changes: st.numChanges, heads: A.getHeads(doc).sort() }));
process.exit(0);
`;

interface Reading { readonly raised: number; readonly ops: number; readonly changes: number; readonly heads: string[] }

function measure(road: Road, parts: readonly Uint8Array[]): Reading {
  const dir = mkdtempSync(join(tmpdir(), "load-road-"));
  try {
    const files = parts.map((p, i) => { const f = join(dir, `part-${i}`); writeFileSync(f, p); return f; });
    const out = execFileSync(process.execPath, ["--input-type=module", "-e", CHILD, ENGINE, REPO, road, ...files], { encoding: "utf8", maxBuffer: 1 << 22 });
    return JSON.parse(out) as Reading;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** A plain in-memory adapter. */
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

function sealedStore(v: Vessel): SealedDocumentStore {
  const own = faceProofSubjectRef(v.chain.scope);
  return new SealedDocumentStore({
    inner: memoryAdapter(),
    bagOf: () => ({ bagId: BAG, face: own }),
    sessionFace: () => own,
    sessionOf: () => ({ id: "the-writing-session", subject: own }),
    seal: ({ bagId, values }) => v.holder.sealValues({ bagId, values, signer: v.signer }),
    open: (args) => v.holder.openValue(args),
  });
}

/** automerge-repo's StorageSubsystem.loadDocData: snapshots first, then incrementals, each as the adapter hands it. */
async function opened(store: StorageAdapterInterface): Promise<Uint8Array[]> {
  const snapshots = await store.loadRange([DOC, "snapshot"]);
  const incrementals = await store.loadRange([DOC, "incremental"]);
  return [...snapshots, ...incrementals].flatMap((c) => (c.data === undefined ? [] : [c.data]));
}

const keyOf = (role: "snapshot" | "incremental", data: Uint8Array, n: number): StorageKey =>
  [DOC, role, `${String(n).padStart(6, "0")}-${hex(sha256(data)).slice(0, 16)}`];

/** A deterministic span of `n` letters, so no two appends compress alike. */
function span(seed: number, n: number): string {
  let r = seed * 2654435761 >>> 0, s = "";
  for (let i = 0; i < n; i++) { r = (Math.imul(r, 1103515245) + 12345) >>> 0; s += String.fromCharCode(97 + (r >>> 16) % 26); }
  return s;
}

/**
 * THE LIVE CENSUS'S SHAPE, scaled down (the daemon bag: 2,842 titles, 5,211 changes, ~922k ops, 854k text characters,
 * 9.07M scalar characters of history): many records written once with scalar bodies; text bodies grown by splices; a few
 * append-only ledgers grown by whole-scalar rewrites, which carry the history's scalar weight (every version whole).
 * Each change rests as its own incremental, as the Repo writes one per save between compactions.
 */
type Rec = { title: string; text?: A.ImmutableString; body?: string; modified: string };
type Bag = { t: Record<string, Rec> };
const RECORDS = 600, RECORDS_PER_CHANGE = 6;
const TEXT_BODIES = 100, TEXT_APPENDS = 1_200, TEXT_SPAN = 200;
const LEDGERS = 6, LEDGER_APPENDS = 240, LEDGER_SPAN = 500;

function history(): { doc: A.Doc<Bag>; perChange: Uint8Array[] } {
  let doc = A.from<Bag>({ t: {} });
  const perChange: Uint8Array[] = [A.save(doc)];
  let heads = A.getHeads(doc);
  const step = (fn: (d: Bag) => void): void => {
    doc = A.change(doc, fn);
    perChange.push(A.saveSince(doc, heads));
    heads = A.getHeads(doc);
  };
  for (let i = 0; i < RECORDS; i += RECORDS_PER_CHANGE) {
    step((d) => { for (let j = i; j < i + RECORDS_PER_CHANGE; j++) d.t[`r-${j}`] = { title: `r-${j}`, text: new A.ImmutableString(span(j, 400)), modified: `m${j}` }; });
  }
  for (let i = 0; i < TEXT_APPENDS; i++) {
    step((d) => {
      const k = `x-${i % TEXT_BODIES}`;
      if (d.t[k] === undefined) d.t[k] = { title: k, body: "", modified: "" };
      A.splice(d, ["t", k, "body"], d.t[k]!.body!.length, 0, span(90_000 + i, TEXT_SPAN));
      d.t[k]!.modified = `x${i}`;
    });
  }
  const ledgers = Array.from({ length: LEDGERS }, () => "");
  for (let i = 0; i < LEDGER_APPENDS; i++) {
    const b = i % LEDGERS;
    ledgers[b] += span(70_000 + i, LEDGER_SPAN);
    step((d) => { d.t[`led-${b}`] = { title: `led-${b}`, text: new A.ImmutableString(ledgers[b]!), modified: `l${i}` }; });
  }
  return { doc, perChange };
}

const same = (a: readonly Uint8Array[], b: readonly Uint8Array[]): boolean =>
  a.length === b.length && a.every((p, i) => p.length === b[i]!.length && p.every((x, j) => x === b[i]![j]));
const mb = (n: number): string => `${(n / MB).toFixed(1)} MB`;

describe("the house's sealed load road, measured by road on a census-shaped bag", () => {
  test("R1–R3 — the sealed rest opens chunk-whole; one call pays several times a chunk at a time; the Repo's own load now takes the bundled road", async () => {
    const w = world();
    const v = await vessel(w, "a");
    const { doc, perChange } = history();
    const whole = A.save(doc);
    const heads = A.getHeads(doc).sort();
    A.free(doc);

    // Two rests, each through the sealed store: every change its own incremental (an uncompacted rest); one compressed snapshot.
    const uncompacted = sealedStore(v);
    for (const [n, chunk] of perChange.entries()) await uncompacted.save(keyOf("incremental", chunk, n), chunk);
    const compacted = sealedStore(v);
    await compacted.save(keyOf("snapshot", whole, 0), whole);

    // R1: the sealed road hands the engine the very chunks the engine rested, chunk-whole.
    const chunks = await opened(uncompacted);
    const snapshot = await opened(compacted);
    expect(same(chunks, perChange)).toBe(true);
    expect(same(snapshot, [whole])).toBe(true);

    const roads: Record<Road, Reading> = {
      "one-call": measure("one-call", chunks),
      "chunkwise": measure("chunkwise", chunks),
      "compressed": measure("compressed", snapshot),
      "repo-loadDoc": measure("repo-loadDoc", chunks),
      "repo-import": measure("repo-import", chunks),
    };
    console.log([
      `load-road: ${perChange.length} changes, ${roads["one-call"].ops} ops; rest ${mb(perChange.reduce((n, p) => n + p.length, 0))} as chunks, ${mb(whole.length)} compressed`,
      ...Object.entries(roads).map(([road, r]) => `  ${road.padEnd(14)} ${mb(r.raised).padStart(10)}`),
    ].join("\n"));

    // Every road reads the same document.
    for (const r of Object.values(roads)) { expect(r.changes).toBe(perChange.length); expect(r.heads).toEqual(heads); }
    const light = roads["chunkwise"].raised;
    // R2: one call over the history raises the engine several times a chunk at a time; one compressed document lands between.
    expect(roads["one-call"].raised).toBeGreaterThan(light * 4);
    expect(roads["compressed"].raised).toBeGreaterThan(light * 2);
    expect(roads["compressed"].raised).toBeLessThan(roads["one-call"].raised);
    // R3: THE CURE — the installed Repo's own loadDoc and import take the bundled road: a fraction of the one call, near
    // the chunk-at-a-time road. The stock Repo reads red here (its loadDoc and import ARE the one call).
    for (const road of ["repo-loadDoc", "repo-import"] as const) {
      expect(roads[road].raised * 4).toBeLessThan(roads["one-call"].raised);
      expect(roads[road].raised).toBeLessThan(light * 3 + 2 * MB);
    }
  }, 300_000);
});
