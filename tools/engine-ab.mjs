#!/usr/bin/env node
// engine-ab — the house's standing A/B for an automerge engine upgrade: one saved document, two or more engines, each in
// a process of its own, one table.
//
//   node tools/engine-ab.mjs <doc> [name=<engine> ...]     read <doc> under each engine
//   node tools/engine-ab.mjs --dirty [name=<engine> ...]   make a dirty document in a scratch folder and read that
//   node tools/engine-ab.mjs --make <out> [knob=N ...]     only write the dirty document (knobs: DIRTY_DEFAULTS)
//
// <engine> names `vendored` (the workspace pin), `published@<version>` (fetched with `npm pack` into a scratch folder;
// package.json and the lockfile stay as they stand), a package folder, or an entry file. With no engine named, the three
// upgrade arms run: vendored, published@3.5.0, published@3.6.0.
//
// READ ON EACH: whether the document opens; its heads; a digest of its content; wasm memory's high water across the load;
// wasm memory after EDITS small overwrites; load time (one sample: read it as a coarse figure).
//
// The document stays where it lies. The table carries hashes and figures only, never content.
//
// Exit 0: every engine opened it and read the same heads and content. 1: a difference, or an engine failed. 2: usage.
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { importEngine, pinnedEntry, wasmInstanceCount, wasmMB } from "./engine-load.mjs";

const SELF = fileURLToPath(import.meta.url);
const EDITS = 300;
const UPGRADE_ARMS = ["vendored=vendored", "3.5.0=published@3.5.0", "3.6.0=published@3.6.0"];
// `span` ops of text land after an early head; `stale` changes then cut at that head, each under a short-lived actor of
// its own, so every one reads a gap of `span` ops (patch 0002 reads there). `records` x `bytes` then fill the value
// column (patch 0001 reads there). The records land last: changeAt forks the whole document, so they would slow each cut.
export const DIRTY_DEFAULTS = { span: 20000, stale: 300, records: 4000, bytes: 2000 };

class Usage extends Error {}

const text = (i, round, size) => `r${i}.${round} `.repeat(size).slice(0, size);
const actorId = (n) => createHash("sha256").update(`engine-ab:${n}`).digest("hex").slice(0, 32);

export async function makeDirty(out, knobs = {}) {
  const { span, stale, records, bytes } = { ...DIRTY_DEFAULTS, ...knobs };
  const A = await importEngine(pinnedEntry());
  let doc = A.change(A.init({ actor: actorId("seed") }), { time: 0 }, (x) => { x.span = ""; x.tail = {};
    // One collaborative text under a title that holds slashes, as the house names its pages.
    x.records = { "lar:///made.up.page/slashed": { text: "a text two hands may edit" } }; });
  const early = A.getHeads(doc);
  // One splice writes one op a character: the cheap way to a wide gap.
  doc = A.change(doc, { time: 0 }, (x) => { A.splice(x, ["span"], 0, 0, "s".repeat(span)); });
  for (let i = 0; i < stale; i++) doc = A.changeAt(doc, early, { time: 0 }, (x) => { x.tail[`t${i}`] = i; }).newDoc;
  for (let i = 0; i < records; i += 200) doc = A.change(doc, { time: 0 }, (x) => {
    for (let j = i; j < Math.min(records, i + 200); j++) x.records[`k${j}`] = { title: `k${j}`, text: new A.ImmutableString(text(j, 0, bytes)) };
  });
  const saved = A.save(doc);
  writeFileSync(out, saved);
  const changes = A.getAllChanges(doc);
  const actors = new Set(changes.map((c) => A.decodeChange(c).actor));
  return { bytes: saved.length, changes: changes.length, actors: actors.size, heads: A.getHeads(doc).length };
}

// Type-tagged, key-sorted bytes of a materialized value, so two engines' readings hash alike only when the values match.
function feed(h, v) {
  if (v === null || typeof v !== "object") h.update(`${typeof v}:${JSON.stringify(v) ?? String(v)};`);
  else if (v instanceof Uint8Array) { h.update(`bytes:${v.length}:`); h.update(v); }
  else if (v instanceof Date) h.update(`date:${v.getTime()};`);
  else if (Array.isArray(v)) { h.update("["); for (const x of v) feed(h, x); h.update("]"); }
  else {
    // Counter and ImmutableString ride as objects; their class name keeps them apart from a plain map.
    h.update(`${v.constructor?.name ?? "map"}{`);
    for (const k of Object.keys(v).sort()) { h.update(`${JSON.stringify(k)}=`); feed(h, v[k]); }
    h.update("}");
  }
}

const isImmutable = (v) => v !== null && typeof v === "object" && v.constructor?.name === "ImmutableString";

// Up to `want` string-valued places, taken in sorted key order, spread across the whole document.
function stringPaths(doc, want) {
  const found = [];
  const walk = (v, path) => {
    if (typeof v === "string" || isImmutable(v)) { if (path.length) found.push(path); return; }
    if (v === null || typeof v !== "object" || v instanceof Uint8Array || v instanceof Date) return;
    if (Array.isArray(v)) v.forEach((x, i) => walk(x, [...path, i]));
    else for (const k of Object.keys(v).sort()) walk(v[k], [...path, k]);
  };
  walk(doc, []);
  const stride = Math.max(1, Math.floor(found.length / want));
  return found.filter((_, i) => i % stride === 0).slice(0, want);
}

function smallEdits(A, doc, edits) {
  const paths = stringPaths(doc, edits);
  for (let n = 0; n < edits; n++) doc = A.change(doc, { time: 0 }, (x) => {
    if (paths.length === 0) { x[`engine-ab-${n % 16}`] = n; return; }
    const path = paths[n % paths.length];
    let at = x;
    for (const step of path.slice(0, -1)) at = at[step];
    const key = path.at(-1);
    // Same type, same length: an overwrite, never growth. A collaborative text takes a one-mark splice.
    if (isImmutable(at[key])) {
      const size = String(at[key]).length;
      at[key] = new A.ImmutableString(text(n, 1, size));
    } else A.splice(at, [key], 0, Math.min(1, at[key].length), "~"); // the parent carries the place: the engine joins a path on "/", and our titles hold one
  });
  return doc;
}

async function readOne(entry, file) {
  const A = await importEngine(entry);
  const bytes = new Uint8Array(readFileSync(file));
  const start = performance.now();
  // The repo's load road; it reads a document chunk first when one leads.
  let doc = A.loadIncremental(A.init({ actor: actorId("reader") }), bytes);
  const ms = performance.now() - start;
  const peakMiB = wasmMB();
  if (wasmInstanceCount() === 0) throw new Error("the engine stood no wasm instance to read");
  const heads = [...A.getHeads(doc)].sort();
  if (heads.length === 0) throw new Error("the load read no heads");
  doc = smallEdits(A, doc, EDITS);
  const editedMiB = wasmMB();
  // Materialized after both memory readings, at the loaded heads, so the digest weighs on neither.
  const h = createHash("sha256");
  feed(h, A.toJS(A.view(doc, heads)));
  return { opens: true, heads, digest: h.digest("hex"), peakMiB, editedMiB, ms };
}

function runChild(entry, file) {
  const run = spawnSync(process.execPath, [SELF, "--child", entry, file], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (run.status === 0) return JSON.parse(run.stdout);
  const why = run.stderr.split("\n").find((l) => /Error|error|panic/.test(l)) ?? run.stderr.trim().split("\n")[0];
  return { opens: false, why: why || `exit ${run.status ?? run.signal}` };
}

function packageEntry(dir) {
  const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  return join(dir, pkg.main);
}

function fetchPublished(version, scratch) {
  const dir = join(scratch, `published-${version}`);
  mkdirSync(dir);
  const sh = (cmd, args) => {
    const run = spawnSync(cmd, args, { cwd: dir, encoding: "utf8" });
    if (run.status !== 0) throw new Error(`${cmd} ${args.join(" ")} failed: ${run.stderr || run.error?.message}`);
    return run.stdout;
  };
  const tarball = sh("npm", ["pack", `@automerge/automerge@${version}`, "--silent"]).trim().split("\n").at(-1);
  sh("tar", ["-xzf", tarball]);
  return packageEntry(join(dir, "package"));
}

function engineEntry(spec, scratch) {
  if (spec === "vendored") return pinnedEntry();
  const published = /^published@(\d+\.\d+\.\d+[\w.-]*)$/.exec(spec);
  if (published) return fetchPublished(published[1], scratch);
  const path = resolve(spec);
  if (!existsSync(path)) throw new Usage(`no engine stands at ${spec}`);
  return statSync(path).isDirectory() ? packageEntry(path) : path;
}

function table(readings) {
  const head = ["engine", "opens", "heads", "content", "load peak MiB", `after ${EDITS} edits MiB`, "load ms"];
  const body = readings.map(([name, r]) => r.opens
    ? [name, "yes", `${r.heads.length}:${createHash("sha256").update(r.heads.join()).digest("hex").slice(0, 12)}`,
      r.digest.slice(0, 12), r.peakMiB.toFixed(1), r.editedMiB.toFixed(1), String(Math.round(r.ms))]
    : [name, "NO", "-", "-", "-", "-", "-"]);
  const widths = head.map((h, i) => Math.max(h.length, ...body.map((line) => line[i].length)));
  return [head, ...body].map((line) => line.map((c, i) => c.padEnd(widths[i])).join("  ").trimEnd()).join("\n");
}

function compare(file, specs, scratch) {
  if (!existsSync(file)) throw new Usage(`no document at ${file}`);
  const arms = (specs.length ? specs : UPGRADE_ARMS).map((s) => {
    const eq = s.indexOf("=");
    if (eq <= 0) throw new Usage(`name an engine as name=<engine>, not ${s}`);
    return [s.slice(0, eq), s.slice(eq + 1)];
  });
  if (arms.length < 2) throw new Usage("an A/B takes two engines or more");
  const entries = arms.map(([name, spec]) => [name, engineEntry(spec, scratch)]);
  const readings = entries.map(([name, entry]) => [name, runChild(entry, resolve(file))]);
  process.stdout.write(`${table(readings)}\n`);

  const faults = readings.filter(([, r]) => !r.opens).map(([name, r]) => `${name} failed to open it: ${r.why}`);
  const opened = readings.filter(([, r]) => r.opens);
  for (const [name, r] of opened.slice(1)) {
    const [first, want] = opened[0];
    if (r.heads.join() !== want.heads.join()) faults.push(`${name} reads other heads than ${first}`);
    if (r.digest !== want.digest) faults.push(`${name} reads other content than ${first}`);
  }
  for (const f of faults) process.stdout.write(`  ✗ ${f}\n`);
  if (faults.length === 0) process.stdout.write("every engine reads the same heads and content\n");
  return faults.length === 0 ? 0 : 1;
}

function parseKnobs(args) {
  return Object.fromEntries(args.map((a) => {
    const m = /^(\w+)=(\d+)$/.exec(a);
    if (!m || !(m[1] in DIRTY_DEFAULTS)) throw new Usage(`no dirty-document knob ${a}`);
    return [m[1], Number(m[2])];
  }));
}

async function main(argv) {
  const [first, ...rest] = argv;
  if (first === "--child") {
    process.stdout.write(JSON.stringify(await readOne(rest[0], rest[1])));
    return 0;
  }
  if (!first) throw new Usage("usage: engine-ab.mjs <doc>|--dirty [name=<engine> ...] | --make <out> [knob=N ...]");
  if (first === "--make") {
    if (!rest[0]) throw new Usage("--make takes an output file");
    process.stdout.write(`${JSON.stringify(await makeDirty(rest[0], parseKnobs(rest.slice(1))))}\n`);
    return 0;
  }
  const scratch = mkdtempSync(join(tmpdir(), "engine-ab-"));
  try {
    let file = first;
    if (first === "--dirty") {
      file = join(scratch, "dirty.automerge");
      process.stdout.write(`dirty document: ${JSON.stringify(await makeDirty(file))}\n`);
    }
    return compare(file, rest, scratch);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === SELF) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (err) {
    if (!(err instanceof Usage)) throw err;
    process.stderr.write(`[engine-ab] ${err.message}\n`);
    process.exitCode = 2;
  }
}
