/**
 * load-measure (node) — WHAT ONE STORED HISTORY RAISES A FRESH ENGINE BY, ROAD BY ROAD (lar:///ha.ka.ba/memory/finding/
 * oom-root-2026-12-17, #/load-road; stage.loads.the-live-bag).
 *
 * `load-road` (mesh tests) measured the roads on synthetic bags; this module measures them on the bytes a caller hands it,
 * the live bag's own rest among them (`bag-load-measure`). Each road runs in a FRESH node process, so no engine the vessel
 * holds carries a byte of the reading and no road inherits another's high water: the child stands the engine, finds its
 * wasm memory through its own inspector session (as `load-road` and `engine-meter` do), loads by the named road, and answers
 * the raise, the time, the process's peak resident size, and the document's ops, changes and heads.
 *
 * THE BYTES NEVER TOUCH A DISK. The rest opens through the sealed store into the vessel's memory; a clear copy in a temp file
 * would rest what the seal keeps sealed. So the bytes ride the child's stdin, and the fold's compressed document rides back on
 * its own pipe (fd 3) into the next child's stdin.
 *
 * The roads (`LOAD_ROADS`):
 *   one-call    `A.loadIncremental(A.init(), whole)`: the road stock automerge-repo's `loadDoc` takes (and `import`'s `A.load`)
 *   bundles     `bundle` framed chunks per `loadIncremental` call: the cure 795c9a002 proposes
 *   chunkwise   one framed chunk per call
 *   fold        the one-call load, then `A.save` of it: the save's own raise beside the load's (claim 6b), and the compressed
 *               document a fold would rest
 *   compressed  `A.load` of the fold's compressed document in a fresh engine: COMPACTION WITHOUT FORGETTING (every change
 *               kept, one document chunk)
 *
 * THE CHILD CARRIES ITS OWN CEILING (`capMb`, V8's `--wasm-max-mem-pages`). A road that would raise the engine past it falls
 * inside the child, with the engine's own fault for a reason, so the measure never presses the vessel past the cap: `fell`
 * under a cap reads as "more than the cap".
 *
 * A child the kernel ends (an OOM reaper, the wasm32 ceiling) answers its road as `fell` with its signal or code, never a
 * throw: the reading of the other roads stands. A child spends its road's memory in the vessel's own cgroup, so the heavy
 * roads run one at a time, lightest first.
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { splitChunkFrames, type ChunkFrame, type ChunkFrameKind } from "@lararium/mesh/store-integrity";

export const LOAD_ROADS = ["chunkwise", "bundles", "compressed", "one-call", "fold"] as const;
export type LoadRoad = typeof LOAD_ROADS[number];
/** The proposed patch's bundle: 64 framed chunks per call. */
export const LOAD_BUNDLE = 64;

/** The child's own ceiling on its engine, in MiB, where the caller names none. */
export const LOAD_CAP_MB = 1024;

/** One stored value of the rest, as the store keyed it: its role and its opened bytes. */
export interface RestPart {
  readonly role: "snapshot" | "incremental";
  readonly key: string;
  readonly data: Uint8Array;
}

/** What the rest holds, read off its keys and Automerge's own framing (claim 6c; the familiar's fold question). */
export interface RestShape {
  readonly snapshots: number;
  readonly incrementals: number;
  readonly snapshotBytes: number;
  readonly incrementalBytes: number;
  /** framed chunks by kind, across the whole rest: a `document` chunk names a fold that rested (a compressed snapshot) */
  readonly chunks: Readonly<Record<ChunkFrameKind, number>>;
  readonly chunkBytes: Readonly<Record<ChunkFrameKind, number>>;
  /** the largest single framed chunk: the floor under any bundled road */
  readonly largestChunkBytes: number;
  /** false where any value failed to frame (it then rides as one unsplit run) */
  readonly framed: boolean;
}

export interface RoadReading {
  readonly road: LoadRoad;
  readonly ok: boolean;
  /** how far the fresh engine's linear memory rose across the road (its high water; pages never return) */
  readonly raisedBytes?: number;
  /** the fold alone: the save's own raise past the load's */
  readonly saveRaisedBytes?: number;
  /** a whole-document road alone: `A.getAllChanges` past the load, the read the storage shore makes of every document chunk */
  readonly changesRaisedBytes?: number;
  /** the fold alone: the compressed document's bytes */
  readonly compressedBytes?: number;
  readonly ms?: number;
  /** the fold alone: the save's time */
  readonly saveMs?: number;
  /** the child's peak resident size (`resourceUsage().maxRSS`) */
  readonly maxRssBytes?: number;
  readonly calls?: number;
  readonly ops?: number;
  readonly changes?: number;
  readonly heads?: readonly string[];
  /** a road that did not answer: its signal or exit, or the reason it could not run */
  readonly fell?: string;
}

export interface LoadMeasure {
  readonly bytes: number;
  readonly shape: RestShape;
  readonly bundle: number;
  /** the ceiling each child's engine carried, in MiB */
  readonly capMb: number;
  readonly roads: readonly RoadReading[];
  /** whether every road that answered reached the same heads */
  readonly sameHeads: boolean;
}

const KINDS: readonly ChunkFrameKind[] = ["document", "change", "compressed-change", "unknown"];

/** Read the rest's shape and its framed chunks, in rest order (snapshots, then incrementals, as `loadDocData` reads them). */
export function restFrames(parts: readonly RestPart[]): { shape: RestShape; whole: Uint8Array; frames: ReadonlyArray<{ start: number; end: number }> } {
  const ordered = [...parts.filter((p) => p.role === "snapshot"), ...parts.filter((p) => p.role === "incremental")];
  const total = ordered.reduce((n, p) => n + p.data.length, 0);
  const whole = new Uint8Array(total);
  const frames: Array<{ start: number; end: number }> = [];
  const chunks = Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<ChunkFrameKind, number>;
  const chunkBytes = Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<ChunkFrameKind, number>;
  let at = 0, framed = true, largest = 0;
  for (const p of ordered) {
    whole.set(p.data, at);
    const split: ChunkFrame[] | null = splitChunkFrames(p.data);
    if (split === null) {
      framed = false;
      frames.push({ start: at, end: at + p.data.length });
      chunks.unknown++; chunkBytes.unknown += p.data.length; largest = Math.max(largest, p.data.length);
    } else {
      for (const f of split) {
        frames.push({ start: at + f.start, end: at + f.end });
        chunks[f.kind]++; chunkBytes[f.kind] += f.end - f.start; largest = Math.max(largest, f.end - f.start);
      }
    }
    at += p.data.length;
  }
  const sum = (role: RestPart["role"]): number => parts.filter((p) => p.role === role).reduce((n, p) => n + p.data.length, 0);
  return {
    whole, frames,
    shape: {
      snapshots: parts.filter((p) => p.role === "snapshot").length, incrementals: parts.filter((p) => p.role === "incremental").length,
      snapshotBytes: sum("snapshot"), incrementalBytes: sum("incremental"), chunks, chunkBytes, largestChunkBytes: largest, framed,
    },
  };
}

/**
 * The child. Its stdin carries a 4-byte header length, a JSON header (`{ road, bundle, frames }`), then the bytes. It answers
 * one JSON line on stdout; the fold also writes its compressed document to fd 3.
 */
const CHILD = String.raw`
import { createWriteStream } from "node:fs";
import { Session } from "node:inspector";
const A = await import(process.argv[1]);
const input = await new Promise((resolve, reject) => { const parts = []; process.stdin.on("data", (c) => parts.push(c)); process.stdin.on("end", () => resolve(Buffer.concat(parts))); process.stdin.on("error", reject); });
const headLen = input.readUInt32BE(0);
const head = JSON.parse(input.subarray(4, 4 + headLen).toString("utf8"));
const bytes = new Uint8Array(input.buffer, input.byteOffset + 4 + headLen, input.length - 4 - headLen);
const s = new Session(); s.connect();
const post = (m, p) => { let a, f; s.post(m, p, (e, r) => { f = e; a = r; }); if (f) throw f; return a; };
const proto = post("Runtime.evaluate", { expression: "WebAssembly.Instance.prototype", objectGroup: "g" });
const found = post("Runtime.queryObjects", { prototypeObjectId: proto.result.objectId, objectGroup: "g" });
post("Runtime.callFunctionOn", { objectId: found.objects.objectId, objectGroup: "g", returnByValue: true,
  functionDeclaration: "function(){ globalThis.__m = this.filter(i => typeof i.exports.wasmReleaseInfo === 'function').map(i => Object.values(i.exports).find(x => x instanceof WebAssembly.Memory)).filter(Boolean); }" });
s.disconnect();
const mems = globalThis.__m;
if (!mems || mems.length === 0) { process.stdout.write(JSON.stringify({ ok: false, fell: "no engine memory found through the inspector" })); process.exit(0); }
const engine = () => mems.reduce((n, m) => n + m.buffer.byteLength, 0);
const frames = head.frames;
const before = engine();
const t0 = performance.now();
let doc, calls = 0, out = {};
if (head.road === "one-call" || head.road === "fold") { doc = A.loadIncremental(A.init(), bytes); calls = 1; }
else if (head.road === "compressed") { doc = A.load(bytes); calls = 1; }
else {
  const per = head.road === "chunkwise" ? 1 : Math.max(1, head.bundle);
  doc = A.init();
  for (let i = 0; i < frames.length; i += per) {
    const group = frames.slice(i, i + per);
    doc = A.loadIncremental(doc, bytes.subarray(group[0].start, group[group.length - 1].end));
    calls++;
  }
}
const ms = performance.now() - t0;
const loaded = engine();
if (head.road === "fold") {
  const s0 = performance.now();
  const saved = A.save(doc);
  out = { saveRaisedBytes: engine() - loaded, saveMs: Math.round(performance.now() - s0), compressedBytes: saved.length };
  await new Promise((resolve, reject) => { const w = createWriteStream(null, { fd: 3 }); w.on("error", reject); w.end(Buffer.from(saved.buffer, saved.byteOffset, saved.length), resolve); });
}
if (head.road === "one-call" || head.road === "compressed") { const at = engine(); A.getAllChanges(doc); out = { changesRaisedBytes: engine() - at }; }
const st = A.stats(doc);
process.stdout.write(JSON.stringify({ ok: true, raisedBytes: loaded - before, ms: Math.round(ms), calls, ops: st.numOps, changes: st.numChanges,
  heads: A.getHeads(doc).sort(), maxRssBytes: process.resourceUsage().maxRSS * 1024, ...out }));
process.exit(0);
`;

/** The engine the vessel itself loads, as a URL a bare child imports. */
export function engineUrl(): string {
  return pathToFileURL(createRequire(import.meta.url).resolve("@automerge/automerge")).href;
}

interface ChildRun { readonly reading: RoadReading; readonly folded: Uint8Array | null }

function runRoad(road: LoadRoad, bytes: Uint8Array, frames: ReadonlyArray<{ start: number; end: number }>, bundle: number, capMb: number): Promise<ChildRun> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [`--wasm-max-mem-pages=${Math.max(1, Math.min(4096, capMb)) * 16}`, "--input-type=module", "-e", CHILD, engineUrl()], { stdio: ["pipe", "pipe", "pipe", "pipe"] });
    const out: Buffer[] = [], err: Buffer[] = [], fold: Buffer[] = [];
    child.stdout!.on("data", (c: Buffer) => out.push(c));
    child.stderr!.on("data", (c: Buffer) => { if (err.reduce((n, b) => n + b.length, 0) < 8192) err.push(c); });
    (child.stdio[3] as NodeJS.ReadableStream | null)?.on("data", (c: Buffer) => fold.push(c));
    const fell = (why: string): void => { resolve({ reading: { road, ok: false, fell: why }, folded: null }); };
    child.on("error", (e) => fell(`the child did not start: ${e.message}`));
    child.on("close", (code, signal) => {
      const text = Buffer.concat(out).toString("utf8").trim();
      if (code === 0 && text.length > 0) {
        try {
          const r = JSON.parse(text) as Omit<RoadReading, "road">;
          resolve({ reading: { ...r, road }, folded: road === "fold" && fold.length > 0 ? new Uint8Array(Buffer.concat(fold)) : null });
          return;
        } catch { /* falls below */ }
      }
      const tail = Buffer.concat(err).toString("utf8").trim().split("\n").slice(-2).join(" | ");
      fell(`the child ended ${signal ? `on ${signal}` : `with code ${code}`}${tail ? `: ${tail}` : ""}`);
    });
    const head = Buffer.from(JSON.stringify({ road, bundle, frames: road === "bundles" || road === "chunkwise" ? frames : [] }), "utf8");
    const len = Buffer.alloc(4);
    len.writeUInt32BE(head.length, 0);
    child.stdin!.on("error", () => { /* a child that fell before reading its input answers through close */ });
    child.stdin!.write(len);
    child.stdin!.write(head);
    child.stdin!.end(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length));
  });
}

/** Parse `roads=`: absent or `all` reads every road; a comma list names a subset, in `LOAD_ROADS` order. */
export function loadRoadsOf(raw: unknown): LoadRoad[] {
  if (raw === undefined || raw === null || raw === "" || raw === "all") return [...LOAD_ROADS];
  const asked = new Set(String(raw).split(",").map((s) => s.trim()).filter(Boolean));
  const unknown = [...asked].filter((r) => !(LOAD_ROADS as readonly string[]).includes(r));
  if (unknown.length > 0) throw new Error(`load-measure-road-unknown: ${unknown.join(", ")} (roads: ${LOAD_ROADS.join(", ")})`);
  return LOAD_ROADS.filter((r) => asked.has(r));
}

/**
 * Measure `parts` (one document's opened rest) on each road in a fresh child, in `LOAD_ROADS` order. The compressed road loads
 * the fold's output where the fold ran first; asked alone, it runs the fold quietly to make its document (the fold's own
 * reading then rides along).
 */
export async function measureLoadRoads(parts: readonly RestPart[], opts: { roads?: readonly LoadRoad[]; bundle?: number; capMb?: number; onRoad?: (r: RoadReading) => void } = {}): Promise<LoadMeasure> {
  const { shape, whole, frames } = restFrames(parts);
  const bundle = opts.bundle ?? LOAD_BUNDLE;
  const capMb = opts.capMb ?? LOAD_CAP_MB;
  const asked = new Set(opts.roads ?? LOAD_ROADS);
  // The fold makes the compressed road's document, so it runs before it.
  const order: LoadRoad[] = ["chunkwise", "bundles", "one-call", "fold", "compressed"].filter((r) => asked.has(r as LoadRoad) || (r === "fold" && asked.has("compressed"))) as LoadRoad[];
  const roads: RoadReading[] = [];
  let folded: Uint8Array | null = null;
  for (const road of order) {
    let run: ChildRun;
    if (road === "compressed") {
      run = folded === null
        ? { reading: { road, ok: false, fell: "no compressed document: the fold did not answer" }, folded: null }
        : await runRoad(road, folded, [], bundle, capMb);
    } else {
      run = await runRoad(road, whole, frames, bundle, capMb);
    }
    if (road === "fold") folded = run.folded;
    roads.push(run.reading);
    try { opts.onRoad?.(run.reading); } catch { /* a display never breaks the measure */ }
  }
  const heads = roads.filter((r) => r.ok && r.heads).map((r) => JSON.stringify(r.heads));
  return { bytes: whole.length, shape, bundle, capMb, roads, sameHeads: new Set(heads).size <= 1 };
}
