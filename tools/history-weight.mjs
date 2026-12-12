#!/usr/bin/env node
// history-weight — does a document's weight come from its STATE or its HISTORY? Reads a COPY of a vessel's storage,
// writes nothing into it (island-hunt#18).
//
//   node tools/history-weight.mjs <copy-of-hearth/vessel> [json=true]
//
// Each document loads in its own process (a wasm memory never shrinks, so one process per reading). Per document:
// change count, op count, A.save bytes, loaded engine bytes, and the same two sizes for a fresh document built from the
// current state alone. Then the 20 titles holding the most value bytes across history, and the deleted titles' share.
// A chunk that does not open as an Automerge chunk (sealed, or damaged) counts as unread, never as zero.
//
// READ "fresh loaded" WITH CARE: the fresh document holds its whole state in ONE change, and the engine takes more room
// to load one large change than many small ones (2,000 titles written once read 33 MiB standing, 63 MiB fresh). Where
// "fresh saved" nears "saved", the document holds state, whatever the two loaded figures say.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const SELF = fileURLToPath(import.meta.url);
const MiB = 1024 * 1024;

/** The engine, with its wasm memory caught at instantiation. */
function engine() {
  const memories = [];
  const Instance = WebAssembly.Instance;
  WebAssembly.Instance = new Proxy(Instance, {
    construct(target, args) {
      const made = new target(...args);
      for (const x of Object.values(made.exports)) if (x instanceof WebAssembly.Memory) memories.push(x);
      return made;
    },
  });
  const require = createRequire(join(SELF, "../../packages/lararium-mesh/package.json"));
  const A = require("@automerge/automerge");
  WebAssembly.Instance = Instance;
  if (memories.length === 0) throw new Error("history-weight: caught no engine memory");
  return { A, wasm: () => memories.reduce((s, m) => s + m.buffer.byteLength, 0) };
}

const isChunk = (b) => b.length > 4 && b[0] === 0x85 && b[1] === 0x6f && b[2] === 0x4a && b[3] === 0x83;

function filesUnder(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesUnder(join(dir, e.name)) : [join(dir, e.name)]));
}

/** Every directory holding a `snapshot` or `incremental` home: one document each. */
function documentsUnder(dir) {
  const entries = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory());
  if (entries.some((e) => e.name === "snapshot" || e.name === "incremental")) return [dir];
  return entries.flatMap((e) => documentsUnder(join(dir, e.name)));
}

/** The current value rebuilt as fresh scalars, so a new document takes the state and none of the history. */
function fresh(A, v) {
  if (A.isImmutableString(v)) return new A.ImmutableString(v.val);
  if (v instanceof Date) return new Date(v.getTime());
  if (v instanceof Uint8Array) return new Uint8Array(v);
  if (v instanceof A.Counter) return new A.Counter(v.value);
  if (Array.isArray(v)) return v.map((x) => fresh(A, x));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fresh(A, x)]));
  return v;
}

const bytesOf = (v) => (typeof v === "string" ? Buffer.byteLength(v) : v instanceof Uint8Array ? v.length : v === null || v === undefined ? 0 : 8);

/** Value bytes the current state holds under one value. */
function liveBytes(A, v) {
  if (A.isImmutableString(v)) return Buffer.byteLength(v.val);
  if (v instanceof Date || v instanceof Uint8Array || v instanceof A.Counter) return bytesOf(v);
  if (v && typeof v === "object") return Object.values(v).reduce((s, x) => s + liveBytes(A, x), 0);
  return bytesOf(v);
}

/** Value bytes each title's ops carried across the whole history: an op belongs to the title its object descends from. */
function historyByTitle(A, changes) {
  const maps = new Set();            // object ids that stand as a root `tiddlers` map
  const owner = new Map();           // object id -> title
  const titles = new Map();
  let ops = 0, outside = 0;
  for (const binary of changes) {
    const change = A.decodeChange(binary);
    let counter = change.startOp;
    for (const op of change.ops) {
      const span = op.values?.length ?? op.multiOp ?? 1;
      const id = `${counter}@${change.actor}`;
      counter += span;
      if (op.action !== "del") ops += span;   // the engine counts a delete as a successor mark, never as an op of its own
      let title = owner.get(op.obj);
      if (title === undefined && maps.has(op.obj)) title = op.key;
      if (op.action.startsWith("make")) {
        if (op.obj === "_root" && op.key === "tiddlers") maps.add(id);
        else if (title !== undefined) owner.set(id, title);
      }
      const bytes = op.values ? op.values.reduce((s, v) => s + bytesOf(v), 0) : bytesOf(op.value);
      if (title === undefined) outside += bytes;
      else titles.set(title, (titles.get(title) ?? 0) + bytes);
    }
  }
  return { titles, ops, outside };
}

function loadDocument(A, dir) {
  const chunks = [...filesUnder(join(dir, "snapshot")), ...filesUnder(join(dir, "incremental"))].map((f) => readFileSync(f));
  const clear = chunks.filter(isChunk);
  const unread = chunks.length - clear.length;
  return { bytes: Buffer.concat(clear), unread, chunks: chunks.length };
}

function measure(dir, freshOut) {
  const { A, wasm } = engine();
  const { bytes, unread, chunks } = loadDocument(A, dir);
  if (bytes.length === 0) return { chunks, unread };
  const before = wasm();
  const doc = A.loadIncremental(A.init(), bytes);
  const loaded = wasm() - before;
  const changes = A.getAllChanges(doc);
  const { titles, ops, outside } = historyByTitle(A, changes);
  const state = doc.tiddlers ?? {};
  const vectors = [...titles].map(([title, history]) => {
    const record = Object.hasOwn(state, title) ? state[title] : undefined;
    const deleted = record === undefined || record?.meta?.deleted === true;
    return { title, history, live: deleted ? 0 : liveBytes(A, record), deleted };
  });
  const sum = (xs, f) => xs.reduce((s, x) => s + f(x), 0);
  const saved = A.save(doc).length;
  const rebuilt = A.save(A.from(fresh(A, { ...doc })));
  writeFileSync(freshOut, rebuilt);
  return {
    chunks, unread, loaded, saved, freshSaved: rebuilt.length,
    changes: changes.length, ops, opsEngine: A.stats(doc).numOps,
    titles: Object.keys(state).length,
    sample: Object.keys(state).sort().slice(0, 3),
    historyBytes: sum(vectors, (r) => r.history) + outside,
    liveBytes: liveBytes(A, doc),
    deletedTitles: vectors.filter((r) => r.deleted).length,
    deletedBytes: sum(vectors.filter((r) => r.deleted), (r) => r.history),
    top: vectors.sort((a, b) => b.history - a.history).slice(0, 20),
  };
}

/** The engine bytes a saved document takes to load, in a fresh process. */
function weigh(file) {
  const { A, wasm } = engine();
  const bytes = readFileSync(file);
  const before = wasm();
  A.loadIncremental(A.init(), bytes);   // the same call the standing document's reading takes
  return { loaded: wasm() - before };
}

function child(...args) {
  const run = spawnSync(process.execPath, [SELF, ...args], { encoding: "utf8", maxBuffer: 64 * MiB });
  if (run.status !== 0) return { fault: (run.stderr || `exit ${run.status ?? run.signal}`).trim().split("\n").slice(-3).join(" | ") };
  return JSON.parse(run.stdout);
}

function main(argv) {
  const json = argv.includes("json=true");
  const target = argv.find((a) => a !== "json=true");
  if (!target) throw new Error("usage: node tools/history-weight.mjs <copy-of-hearth/vessel> [json=true]");
  const root = realpathSync(resolve(target));
  // A live store takes writes mid-read; this reads copies alone.
  const live = [process.env.LAR_ROOT, "/lar"].filter(Boolean).map((r) => join(resolve(r), "hearth"));
  if (live.some((h) => root === h || root.startsWith(h + sep))) throw new Error(`history-weight: ${root} names a live hearth; copy it first`);
  const scratch = mkdtempSync(join(tmpdir(), "history-weight-"));
  try {
    const found = documentsUnder(root);
    if (found.length === 0) throw new Error(`history-weight: no document stands under ${root} (a document holds snapshot/ or incremental/)`);
    const docs = found.map((dir, i) => {
      const out = join(scratch, `${i}.am`);
      const m = child("--measure", dir, out);
      if (m.saved !== undefined) m.freshLoaded = child("--weigh", out).loaded;
      rmSync(out, { force: true });
      return { doc: relative(root, dir), ...m };
    }).sort((a, b) => (b.loaded ?? 0) - (a.loaded ?? 0));
    if (json) return void process.stdout.write(JSON.stringify(docs, null, 1) + "\n");
    const mib = (n) => (n === undefined ? "-" : (n / MiB).toFixed(1));
    console.log("MiB. doc | changes | ops | saved | fresh saved | loaded | fresh loaded | value history | value live | deleted share | unread chunks");
    for (const d of docs) {
      if (d.fault) { console.log(`${d.doc} | FAULT ${d.fault}`); continue; }
      const share = d.historyBytes ? `${Math.round((100 * d.deletedBytes) / d.historyBytes)}% (${d.deletedTitles})` : "-";
      console.log([d.doc, d.changes ?? "-", d.ops ?? "-", mib(d.saved), mib(d.freshSaved), mib(d.loaded), mib(d.freshLoaded), mib(d.historyBytes), mib(d.liveBytes), share, `${d.unread}/${d.chunks}`].join(" | "));
      if (d.ops !== d.opsEngine) console.log(`  op count ${d.ops} differs from the engine's ${d.opsEngine}: per-title bytes read suspect`);
    }
    const total = (k) => docs.reduce((s, d) => s + (d[k] ?? 0), 0);
    console.log(`total: loaded ${mib(total("loaded"))}, fresh loaded ${mib(total("freshLoaded"))}, saved ${mib(total("saved"))}, fresh saved ${mib(total("freshSaved"))}`);
    for (const d of docs.slice(0, 5)) {
      if (!d.top) continue;
      console.log(`\n${d.doc} (${d.titles} titles; first: ${d.sample.join(", ")})`);
      const kib = (n) => (n / 1024).toFixed(1);
      for (const t of d.top) console.log(`  ${kib(t.history)} KiB history, ${kib(t.live)} KiB live${t.deleted ? ", deleted" : ""}  ${t.title}`);
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

const [mode, ...rest] = process.argv.slice(2);
if (mode === "--measure") process.stdout.write(JSON.stringify(measure(...rest)));
else if (mode === "--weigh") process.stdout.write(JSON.stringify(weigh(...rest)));
else main(process.argv.slice(2));
