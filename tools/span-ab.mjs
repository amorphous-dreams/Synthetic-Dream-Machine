#!/usr/bin/env node
// span-ab — the engine x repo-build A/B grid: each cell loads one stored doc through one engine and one automerge-repo build,
// in a FRESH node process with a fresh wasm instance, and reads what the load spends.
//
// ── WHY A GRID ───────────────────────────────────────────────────────────────────────────────────
// The vendored engine carries two patches (third-party/automerge/README.md): 0001 releases a split slab's capacity, 0002
// reserves each loaded change's true op span. The house cures its OOM at its own layers too (compaction at rest, plain
// appends, the 64-chunk repo load). This tool answers which layer carries which load, cell by cell, from one harness:
// engines (a package dir or an `npm pack` tarball) x repo builds (the stock automerge-repo, or it with a patch applied in a
// scratch copy, never in the workspace) x fixtures (a `<doc>/{snapshot,incremental}/` dir, the Repo's own storage layout).
//
// Everything lands under $LAR_ROOT/cache/span-ab (a scratch house root; the tool refuses an unset one):
//   node tools/span-ab.mjs tree <name> <engine dir|tgz> <automerge-repo dir> [patch]   stand trees/<name>/node_modules
//   node tools/span-ab.mjs synth <fixtureDir>                                           write F3, the append-heavy shape
//   node tools/span-ab.mjs cell <treeDir> <fixtureDir> [edits=1000]                     (child) one load, one JSON line
//   node tools/span-ab.mjs grid trees=<a,b> fixtures=<dir,dir> [runs=3] [edits=1000]    every cell, runs fresh, medians
//
// A cell loads the way the Repo loads: `repo.storageSubsystem.loadDoc` over an in-memory adapter holding the fixture's
// chunks (snapshot keys, then incremental keys). It reads the engine's wasm linear memory (pages never return, so the
// reading after load holds the load's high water), the load time, then 1,000 edits (one field put per change into an
// existing record, round-robin over 50), wasm memory again, the process's peak RSS, and last a round trip:
// save(load(save(doc))) reads byte-identical to save(doc). A wasm allocation failure reads as a measure ("OOM at N MB"),
// never a crash; the grid runs each child under --max-old-space-size=16384 so the JS heap never cuts first.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SELF = fileURLToPath(import.meta.url);
const MiB = (n) => +(n / 1048576).toFixed(1);

/** The scratch home every tree and fixture rests under. */
export function home() {
  const root = process.env.LAR_ROOT;
  if (!root || !root.trim()) throw new Error("span-ab: LAR_ROOT names no house root; point it at a scratch root");
  return join(root, "cache", "span-ab");
}

/** Stand trees/<name>/node_modules: the engine as @automerge/automerge, a real copy of the repo package (patched when a
 * patch is named), and the repo's other dependencies linked from its own install. */
export function standTree(name, engine, repoDir, patch) {
  const at = join(home(), "trees", name), nm = join(at, "node_modules");
  rmSync(at, { recursive: true, force: true });
  mkdirSync(join(nm, "@automerge"), { recursive: true });
  const engineAt = join(nm, "@automerge", "automerge");
  if (engine.endsWith(".tgz")) {
    mkdirSync(join(at, "unpack"), { recursive: true });
    const r = spawnSync("tar", ["-xzf", engine, "-C", join(at, "unpack")], { stdio: "inherit" });
    if (r.status !== 0) throw new Error(`span-ab: tar refused ${engine}`);
    cpSync(join(at, "unpack", "package"), engineAt, { recursive: true });
    rmSync(join(at, "unpack"), { recursive: true, force: true });
  } else cpSync(realpathSync(engine), engineAt, { recursive: true, dereference: true });
  const repoReal = realpathSync(repoDir);
  cpSync(repoReal, join(nm, "@automerge", "automerge-repo"), { recursive: true, dereference: true });
  // pnpm seats a package's dependencies beside it: <store>/<pkg>/node_modules/{<dep>, @scope/<dep>}
  const siblings = dirname(dirname(repoReal));
  for (const e of readdirSync(siblings)) {
    if (e === "@automerge") {
      for (const s of readdirSync(join(siblings, e))) if (s !== "automerge" && s !== "automerge-repo") symlinkSync(realpathSync(join(siblings, e, s)), join(nm, e, s));
    } else if (!existsSync(join(nm, e))) symlinkSync(realpathSync(join(siblings, e)), join(nm, e));
  }
  if (patch) {
    const r = spawnSync("patch", ["-p1", "-s", "-d", join(nm, "@automerge", "automerge-repo"), "-i", resolve(patch)], { stdio: "inherit" });
    if (r.status !== 0) throw new Error(`span-ab: the patch did not apply: ${patch}`);
  }
  writeFileSync(join(at, "probe.mjs"), 'export * as A from "@automerge/automerge";\nexport * as R from "@automerge/automerge-repo";\n');
  const wasm = join(engineAt, "dist", "cjs", "automerge_wasm_bg.wasm");
  const sum = existsSync(wasm) ? createHash("sha256").update(readFileSync(wasm)).digest("hex") : "absent";
  writeFileSync(join(at, "tree.json"), JSON.stringify({ name, engine, repo: repoReal, patch: patch ?? null, wasmSha256: sum }, null, 1));
  return at;
}

/** A deterministic span of `n` letters, so no two appends compress alike (load-road's own span). */
function span(seed, n) {
  let r = seed * 2654435761 >>> 0, s = "";
  for (let i = 0; i < n; i++) { r = (Math.imul(r, 1103515245) + 12345) >>> 0; s += String.fromCharCode(97 + (r >>> 16) % 26); }
  return s;
}

/** F3, the shape the first OOM wore at the live census's scale (load-road's history, scaled up): 2,400 records written
 * once with scalar bodies, 300 text bodies grown by 4,000 splices, six append-only ledgers grown by 440 whole-scalar
 * rewrites (every version whole, ~8.1M scalar chars). One actor, plain changes. It rests as the live doc rests: one
 * snapshot (a document chunk) of all but the last `tail` changes, then each later change as its own incremental. */
export async function synth(out, A, scale = { records: 2400, textBodies: 300, textAppends: 4000, ledgers: 6, ledgerAppends: 440, tail: 88 }) {
  let doc = A.from({ t: {} });
  const steps = [];
  const step = (fn) => { const heads = A.getHeads(doc); doc = A.change(doc, fn); steps.push({ heads, doc }); };
  for (let i = 0; i < scale.records; i += 6) step((d) => { for (let j = i; j < Math.min(scale.records, i + 6); j++) d.t[`r-${j}`] = { title: `r-${j}`, text: new A.ImmutableString(span(j, 400)), modified: `m${j}` }; });
  for (let i = 0; i < scale.textAppends; i++) step((d) => {
    const k = `x-${i % scale.textBodies}`;
    if (d.t[k] === undefined) d.t[k] = { title: k, body: "", modified: "" };
    A.splice(d, ["t", k, "body"], d.t[k].body.length, 0, span(90_000 + i, 200));
    d.t[k].modified = `x${i}`;
  });
  const ledgers = Array.from({ length: scale.ledgers }, () => "");
  for (let i = 0; i < scale.ledgerAppends; i++) {
    const b = i % scale.ledgers;
    ledgers[b] += span(70_000 + i, 500);
    step((d) => { d.t[`led-${b}`] = { title: `led-${b}`, text: new A.ImmutableString(ledgers[b]), modified: `l${i}` }; });
  }
  const all = A.getAllChanges(doc);
  const cut = Math.max(0, all.length - scale.tail);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, "snapshot"), { recursive: true }); mkdirSync(join(out, "incremental"), { recursive: true });
  const name = (b) => createHash("sha256").update(b).digest("hex");
  const base = A.loadIncremental(A.init(), concat(all.slice(0, cut)));
  const snap = A.save(base); writeFileSync(join(out, "snapshot", name(snap)), snap);
  all.slice(cut).forEach((c, i) => writeFileSync(join(out, "incremental", `${String(i).padStart(4, "0")}-${name(c)}`), c));
  const st = A.stats(doc);
  return { changes: st.numChanges, ops: st.numOps, snapshotBytes: snap.length, incrementals: all.length - cut };
}

function concat(chunks) {
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0)); let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}

/** The child: one load through one tree, one JSON line. */
async function cell(treeDir, fixtureDir, edits) {
  const { A, R } = await import(pathToFileURL(join(treeDir, "probe.mjs")).href);
  const DOC = "span-ab-doc";
  const bytes = new Map();
  for (const kind of ["snapshot", "incremental"]) {
    const dir = join(fixtureDir, kind);
    if (existsSync(dir)) for (const f of readdirSync(dir).sort()) bytes.set([DOC, kind, f].join("\0"), new Uint8Array(readFileSync(join(dir, f))));
  }
  const adapter = {
    async load(key) { return bytes.get(key.join("\0")); },
    async save() {}, async remove() {}, async removeRange() {},
    async loadRange(prefix) {
      const at = prefix.join("\0");
      return [...bytes].filter(([k]) => k.startsWith(at)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, data]) => ({ key: k.split("\0"), data }));
    },
  };
  const repo = new R.Repo({ storage: adapter, network: [] });
  const engine = await wasmMeter();
  const out = { tree: basename(treeDir), fixture: basename(fixtureDir), chunks: bytes.size, startMB: MiB(engine()) };
  let phase = "load", doc;
  try {
    const t0 = performance.now();
    doc = await repo.storageSubsystem.loadDoc(DOC);
    out.loadMs = Math.round(performance.now() - t0);
    out.wasmAfterLoadMB = MiB(engine());
    const st = A.stats(doc); out.changes = st.numChanges; out.ops = st.numOps; out.heads = A.getHeads(doc).sort().join(",").slice(0, 64);
    phase = "edits";
    const recs = editTargets(doc);
    for (let i = 0; i < edits; i++) doc = A.change(doc, (d) => { const [path, key] = recs[i % recs.length]; let o = d; for (const p of path) o = o[p]; o[key]["span-ab"] = `e${i}`; });
    out.wasmAfterEditsMB = MiB(engine());
    out.peakRssMB = MiB(process.resourceUsage().maxRSS * 1024);
    phase = "round-trip";
    const s1 = A.save(doc), s2 = A.save(A.load(s1));
    out.roundTrip = s1.length === s2.length && Buffer.compare(Buffer.from(s1), Buffer.from(s2)) === 0;
  } catch (e) {
    out.oom = { phase, atMB: MiB(engine()), error: String(e?.message ?? e).slice(0, 160) };
    out.peakRssMB = MiB(process.resourceUsage().maxRSS * 1024);
  }
  process.stdout.write(JSON.stringify(out) + "\n");
  process.exit(0);
}

/** Up to 50 [path, key] pairs naming existing map records: the root's widest map, its first map-valued entries. */
function editTargets(doc) {
  let best = null;
  for (const [k, v] of Object.entries(doc)) if (v && typeof v === "object" && !Array.isArray(v) && (!best || Object.keys(v).length > Object.keys(doc[best]).length)) best = k;
  const picks = [];
  if (best) for (const [k, v] of Object.entries(doc[best])) { if (v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Uint8Array)) picks.push([[best], k]); if (picks.length === 50) break; }
  if (picks.length === 0) throw new Error("span-ab: the doc holds no map of records to edit");
  return picks;
}

/** The engine's wasm memories, found through an inspector session (load-road's road): a reader of their byte length. */
async function wasmMeter() {
  const { Session } = await import("node:inspector");
  const s = new Session(); s.connect();
  const post = (m, p) => { let a, f; s.post(m, p, (e, r) => { f = e; a = r; }); if (f) throw f; return a; };
  const proto = post("Runtime.evaluate", { expression: "WebAssembly.Instance.prototype", objectGroup: "g" });
  const found = post("Runtime.queryObjects", { prototypeObjectId: proto.result.objectId, objectGroup: "g" });
  post("Runtime.callFunctionOn", { objectId: found.objects.objectId, objectGroup: "g", returnByValue: true,
    functionDeclaration: "function(){ globalThis.__spanAb = this.filter(i => typeof i.exports.wasmReleaseInfo === 'function').map(i => Object.values(i.exports).find(x => x instanceof WebAssembly.Memory)).filter(Boolean); }" });
  s.disconnect();
  const mems = globalThis.__spanAb;
  if (!mems?.length) throw new Error("span-ab: no automerge wasm instance found");
  return () => mems.reduce((n, m) => n + m.buffer.byteLength, 0);
}

/** One cell in a fresh process. */
export function runCell(treeDir, fixtureDir, edits = 1000) {
  const r = spawnSync(process.execPath, ["--max-old-space-size=16384", SELF, "cell", treeDir, fixtureDir, String(edits)], { encoding: "utf8", maxBuffer: 1 << 24 });
  const line = r.stdout.trim().split("\n").filter((l) => l.startsWith("{")).pop();
  if (r.status !== 0 || !line) return { tree: basename(treeDir), fixture: basename(fixtureDir), crash: { code: r.status, signal: r.signal, stderr: r.stderr.slice(-300) } };
  return JSON.parse(line);
}

const median = (xs) => { const s = xs.filter((x) => typeof x === "number").sort((a, b) => a - b); return s.length ? s[(s.length - 1) >> 1] : null; };

/** Each cell `runs` times; the median of each number. */
export function grid(trees, fixtures, runs = 3, edits = 1000, log = () => {}) {
  const readings = [];
  for (const f of fixtures) for (const t of trees) {
    const reads = [];
    for (let i = 0; i < runs; i++) { const r = runCell(t, f, edits); reads.push(r); log(r); }
    const pick = (k) => median(reads.map((r) => r[k]));
    const ooms = reads.filter((r) => r.oom || r.crash);
    readings.push({ tree: basename(t), fixture: basename(f), runs, loadMs: pick("loadMs"), wasmAfterLoadMB: pick("wasmAfterLoadMB"),
      wasmAfterEditsMB: pick("wasmAfterEditsMB"), peakRssMB: pick("peakRssMB"), roundTrip: reads.every((r) => r.roundTrip === true),
      heads: [...new Set(reads.map((r) => r.heads))].join("|"), ops: reads[0].ops, changes: reads[0].changes,
      oom: ooms.length ? `${ooms.length}/${runs} OOM at ${median(ooms.map((r) => r.oom?.atMB))} MB (${ooms[0].oom?.phase ?? "crash"})` : null });
  }
  return readings;
}

export function table(readings) {
  const head = "| fixture | cell | load s | wasm after load MB | wasm after 1,000 edits MB | peak RSS MB | round trip |";
  return [head, "|---|---|---|---|---|---|---|", ...readings.map((r) => `| ${r.fixture} | ${r.tree} | ${r.loadMs == null ? "-" : (r.loadMs / 1000).toFixed(2)} | ${r.oom ?? r.wasmAfterLoadMB} | ${r.wasmAfterEditsMB ?? "-"} | ${r.peakRssMB ?? "-"} | ${r.roundTrip ? "identical" : "NO"} |`)].join("\n");
}

const kv = (args) => Object.fromEntries(args.filter((a) => a.includes("=")).map((a) => [a.slice(0, a.indexOf("=")), a.slice(a.indexOf("=") + 1)]));

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(SELF)) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === "cell") await cell(rest[0], rest[1], Number(rest[2] ?? 1000));
  else if (cmd === "tree") console.log(standTree(rest[0], rest[1], rest[2], rest[3]));
  else if (cmd === "synth") {
    const at = join(home(), "trees", rest[1] ?? "");
    const { A } = await import(pathToFileURL(join(rest[1] ? at : process.cwd(), "probe.mjs")).href);
    console.log(JSON.stringify(await synth(resolve(rest[0]), A)));
  } else if (cmd === "grid") {
    const o = kv(rest);
    const trees = o.trees.split(",").map((t) => (t.includes("/") ? t : join(home(), "trees", t)));
    const fixtures = o.fixtures.split(",").map((f) => resolve(f));
    const readings = grid(trees, fixtures, Number(o.runs ?? 3), Number(o.edits ?? 1000), (r) => process.stderr.write(JSON.stringify(r) + "\n"));
    console.log(JSON.stringify(readings));
    console.log(table(readings));
  } else {
    console.error("usage: span-ab.mjs tree|synth|cell|grid … (header names each)");
    process.exit(2);
  }
}
