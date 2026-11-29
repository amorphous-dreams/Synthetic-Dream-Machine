#!/usr/bin/env node
/**
 * floor-wave — THE LANDING WAVE: every queued head merged onto one branch off develop, the door run ONCE over the lot, then a
 * whole sweep at the crest. Commits and merges keep the Nalu engine's cadence: heads gather, a wave folds them, the crest sweeps.
 * A host-process tool beside floor-gate.mjs; it never re-implements the door, it spawns `tools/floor-gate.mjs <wave sha> land=true`.
 *
 *   node tools/floor-wave.mjs [wave=<path>] [cadence=<seconds>] [crest=<k>] [root=<checkout>]
 *
 *   wave      the queue file, one line per head: `<name> <ref> [owner]` (default `$LAR_ROOT/cache/bench/wave.queue`); siblings append
 *   cadence   seconds between ticks; absent runs ONE wave and exits
 *   crest     every k landed waves (default 5), or when the queue empties after a landing, the whole sweep runs:
 *             `node tools/floor-gate.mjs origin/develop whole=lararium-node,lararium-mesh,lararium-tw5`; a red is reported for
 *             fix-forward and never reverted
 *   root      the checkout the wave merges in (default: this file's checkout); it must stand clean
 *
 * ONE WAVE: fetch; `wave/<n>` off origin/develop; merge each head in order. A conflict only in build-written files (lane-pick's
 * GENERATED) resolves to develop's side; any other conflict aborts that head's merge and bounces it (`bounced: <name> <paths>`; the
 * owner re-merges and appends a new ref); the wave goes on. Push `wave/<n>`, run the door small-tier with land=true, write
 * `$LAR_ROOT/cache/bench/wave-<n>.json`, and drop the folded heads from the queue (bounced and newly appended lines stay).
 * HELD: the door refused; the folded heads stay queued unchanged and the next tick tries again only after the queue's eligible
 * heads differ from the held wave's (a changed ref or a new head); a bounced head waits for its own ref to change. A red never spins.
 * ONE WAVE AT A TIME: `$LAR_ROOT/cache/bench/wave.lock` holds a PID; a live one refuses, a dead one is taken over.
 * Prints per wave: `wave <n>: folded <k> · bounced <names> · LANDED <sha> | HELD <step>: <assertion>`.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { GENERATED } from "./lane-pick.mjs";

const SELF = fileURLToPath(import.meta.url);
const GATE = join(dirname(SELF), "floor-gate.mjs");
export const USAGE = "usage: node tools/floor-wave.mjs [wave=<queue file>] [cadence=<seconds>] [crest=<k>] [root=<checkout>]";
export const SWEEP_WHOLE = "lararium-node,lararium-mesh,lararium-tw5";
export const isGenerated = (path) => GENERATED.includes(path);

export function realSh(cmd, args, { cwd, env, capture = true } = {}) {
  const r = spawnSync(cmd, args, { cwd, env: env ?? process.env, encoding: "utf8", maxBuffer: 1 << 28, stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit" });
  return { status: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? (r.error ? String(r.error.message) : "") };
}

/** Reads the words: `{ wave, cadence, crest, root }`. Throws a usage fault by name. */
export function parseArgs(argv, env = process.env) {
  const out = { wave: "", cadence: 0, crest: 5, root: "" };
  for (const a of argv) {
    const m = /^([a-z]+)=(.*)$/.exec(a);
    if (!m) throw new Error(`unknown argument ${a}`);
    const [, k, v] = m;
    if (k === "wave" || k === "root") out[k] = v;
    else if (k === "cadence" || k === "crest") {
      const n = Number(v);
      if (!Number.isFinite(n) || n < (k === "crest" ? 1 : 0)) throw new Error(`${k}=${v}: name a ${k === "crest" ? "positive" : "non-negative"} number`);
      out[k] = n;
    } else throw new Error(`unknown key ${k}= (takes wave=, cadence=, crest=, root=)`);
  }
  if (!out.wave) {
    if (!env.LAR_ROOT) throw new Error("name wave=<queue file> or set LAR_ROOT (the house root)");
    out.wave = join(env.LAR_ROOT, "cache", "bench", "wave.queue");
  }
  return out;
}

/** The queue's heads in file order: `{ name, ref, owner, line }`. Blank and `#` lines are skipped. */
export function readQueue(file, fs = { existsSync, readFileSync }) {
  if (!fs.existsSync(file)) return [];
  const heads = [];
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const [name, ref, owner = ""] = t.split(/\s+/);
    if (name && ref) heads.push({ name, ref, owner, line });
  }
  return heads;
}

/** Rewrites the queue in place, dropping the folded lines by exact text and keeping everything else (newly appended lines included). */
export function dropFolded(file, folded, fs = { readFileSync, writeFileSync }) {
  const drop = new Set(folded.map((h) => h.line));
  const kept = fs.readFileSync(file, "utf8").split("\n").filter((l) => !drop.has(l));
  fs.writeFileSync(file, kept.join("\n"));
}

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };

/** Takes the wave lock (a PID file); answers a release function, or null where a live PID holds it. */
export function takeLock(file, pid = process.pid) {
  mkdirSync(dirname(file), { recursive: true });
  if (existsSync(file)) {
    const held = Number(readFileSync(file, "utf8").trim());
    if (held && held !== pid && alive(held)) return null;
  }
  writeFileSync(file, `${pid}\n`);
  return () => { try { if (Number(readFileSync(file, "utf8").trim()) === pid) unlinkSync(file); } catch { /* gone already */ } };
}

const benchDir = (house) => join(house, "cache", "bench");
const readJson = (file, dflt) => { try { return JSON.parse(readFileSync(file, "utf8")); } catch { return dflt; } };
const sig = (heads) => heads.map((h) => `${h.name}@${h.ref}`).join(" ");

/** The heads a wave may fold now: a head bounced at the same ref waits for its ref to change. */
export function eligible(heads, state) {
  return heads.filter((h) => state.bounced?.[h.name] !== h.ref);
}
/** True where a wave should start: eligible heads stand and they differ from the held wave's (a red never spins). */
export function due(heads, state) {
  const e = eligible(heads, state);
  return e.length > 0 && (!state.heldSig || state.heldSig !== sig(e));
}

/** Reads the door's output: the held step (the red steps its HOLDS line names) and the first assertion line. */
export function readHeld(stdout, stderr = "") {
  const text = `${stdout}\n${stderr}`;
  const lines = text.split("\n");
  const last = [...lines].reverse().find((l) => /FLOOR GATE (HOLDS|NOT LANDED|REFUSES)|BENCH GATE REFUSES/.test(l)) ?? "";
  const paren = /\(([^)]*)\)\s*$/.exec(last);
  const step = (paren ? paren[1] : last.replace(/^.*?(HOLDS|NOT LANDED|REFUSES):?\s*/, "")).trim() || "door";
  const hit = lines.find((l) => /AssertionError|^\s*not ok|\bFAIL\b|✗|×/.test(l));
  return { step, assertion: (hit ?? last).trim().slice(0, 300) || "no assertion read" };
}

/**
 * ONE WAVE over `root`. Every git read and the door ride `sh`, so a test hands it a fake. Answers
 * `{ n, line, folded, bounced, landed, held, empty }`; the verdict lands at `<house>/cache/bench/wave-<n>.json`.
 */
export function runWave({ root, queue, house, sh = realSh, say = console.log, env = process.env, fs = { readFileSync, writeFileSync, mkdirSync }, gatePath = GATE, node = process.execPath } = {}) {
  const dir = benchDir(house);
  fs.mkdirSync(dir, { recursive: true });
  const stateFile = join(dir, "wave.state.json");
  const state = readJson(stateFile, { n: 0, landed: 0, bounced: {}, heldSig: "" });
  state.bounced ??= {};
  const git = (args, extra = {}) => sh("git", args, { cwd: root, capture: true, env, ...extra });
  const out1 = (args) => git(args).stdout.trim();
  const heads = eligible(readQueue(queue), state);
  const save = () => fs.writeFileSync(stateFile, JSON.stringify(state));
  if (!heads.length) return { n: state.n, line: "", folded: [], bounced: [], landed: null, held: null, empty: true };
  const n = ++state.n;
  const verdict = { n, base: "", folded: [], bounced: [], landed: null, held: null };
  const finish = (line) => {
    fs.writeFileSync(join(dir, `wave-${n}.json`), JSON.stringify(verdict));
    save();
    say(line);
    return { n, line, ...verdict, empty: false };
  };
  const fetched = git(["fetch", "-q", "origin"]);
  if (fetched.status !== 0) { verdict.held = { step: "fetch", assertion: fetched.stderr.trim() }; return finish(`wave ${n}: folded 0 · bounced none · HELD fetch: ${verdict.held.assertion}`); }
  const base = out1(["rev-parse", "origin/develop"]);
  verdict.base = base;
  const branch = `wave/${n}`;
  const co = git(["checkout", "-q", "-B", branch, base]);
  if (co.status !== 0) { verdict.held = { step: "checkout", assertion: co.stderr.trim() }; return finish(`wave ${n}: folded 0 · bounced none · HELD checkout: ${verdict.held.assertion}`); }
  const folded = [];
  for (const h of heads) {
    const m = git(["merge", "--no-ff", "--no-edit", "-m", `lar:///floor.wave.folds/${h.name} — wave ${n} folds ${h.ref}`, h.ref]);
    if (m.status === 0) { folded.push(h); continue; }
    const conflicted = out1(["diff", "--name-only", "--diff-filter=U"]).split("\n").filter(Boolean);
    if (conflicted.length && conflicted.every(isGenerated)) {
      const take = git(["checkout", "--ours", "--", ...conflicted]);
      const add = take.status === 0 ? git(["add", "--", ...conflicted]) : take;
      const fin = add.status === 0 ? git(["commit", "--no-edit", "-q"]) : add;
      if (fin.status === 0) { folded.push(h); continue; }
    }
    git(["merge", "--abort"]);
    const why = conflicted.length ? conflicted.join(",") : `no merge (${(m.stderr || m.stdout).trim().split("\n")[0]})`;
    verdict.bounced.push({ name: h.name, ref: h.ref, owner: h.owner, paths: conflicted, why });
    state.bounced[h.name] = h.ref;
  }
  verdict.folded = folded.map((h) => h.name);
  const bouncedNames = verdict.bounced.length ? verdict.bounced.map((b) => `${b.name} ${b.paths.length ? b.paths.join(",") : b.why}`).join("; ") : "none";
  for (const b of verdict.bounced) say(`bounced: ${b.name} ${b.paths.join(" ") || b.why}`);
  const head = `wave ${n}: folded ${folded.length} · bounced ${bouncedNames}`;
  if (!folded.length) { state.heldSig = ""; return finish(`${head} · HELD merge: no head folded`); }
  const sha = out1(["rev-parse", "HEAD"]);
  const held = (step, assertion) => {
    verdict.held = { step, assertion };
    state.heldSig = sig(eligible(readQueue(queue), state)); // the folded heads stay queued, unchanged
    return finish(`${head} · HELD ${step}: ${assertion}`);
  };
  const pushed = git(["push", "-q", "origin", `${branch}:refs/heads/${branch}`, "--force"]);
  if (pushed.status !== 0) return held("push", `git push origin ${branch} exited ${pushed.status}`);
  const door = sh(node, [gatePath, sha, "land=true"], { cwd: root, env, capture: true });
  fs.writeFileSync(join(dir, `wave-${n}.log`), `${door.stdout}\n${door.stderr}`);
  const landed = /FLOOR GATE LANDED (\w+)/.exec(door.stdout);
  if (door.status !== 0 || !landed) { const r = readHeld(door.stdout, door.stderr); return held(r.step, r.assertion); }
  verdict.landed = out1(["rev-parse", "HEAD"]) || landed[1];
  state.landed++;
  state.heldSig = "";
  dropFolded(queue, folded, fs);
  for (const b of Object.keys(state.bounced)) if (!readQueue(queue).some((h) => h.name === b)) delete state.bounced[b];
  return finish(`${head} · LANDED ${verdict.landed.slice(0, 9)}`);
}

/** The whole sweep over develop; its verdict lands beside the waves, a red reported for fix-forward and never reverted. */
export function runSweep({ root, house, n, sh = realSh, say = console.log, env = process.env, fs = { writeFileSync, mkdirSync }, gatePath = GATE, node = process.execPath } = {}) {
  const dir = benchDir(house);
  fs.mkdirSync(dir, { recursive: true });
  const r = sh(node, [gatePath, "origin/develop", `whole=${SWEEP_WHOLE}`], { cwd: root, env, capture: true });
  fs.writeFileSync(join(dir, `wave-sweep-${n}.log`), `${r.stdout}\n${r.stderr}`);
  const green = r.status === 0;
  const held = green ? null : readHeld(r.stdout, r.stderr);
  fs.writeFileSync(join(dir, `wave-sweep-${n}.json`), JSON.stringify({ after: n, green, ...(held ? { held } : {}) }));
  const line = green ? `sweep after wave ${n}: GREEN` : `sweep after wave ${n}: RED ${held.step}: ${held.assertion} (fix forward; develop stands)`;
  say(line);
  return { green, line };
}

/** One tick: a wave where the queue is due, then the crest sweep where the landings or an emptied queue call for it. */
export function tick(ctx) {
  const { queue, house, crest = 5, say = console.log } = ctx;
  const state = readJson(join(benchDir(house), "wave.state.json"), { bounced: {} });
  if (!due(readQueue(queue), state)) return { ran: false };
  const release = takeLock(join(benchDir(house), "wave.lock"));
  if (!release) { say("floor-wave: a wave runs (wave.lock names a live PID); this tick waits"); return { ran: false, locked: true }; }
  try {
    const w = runWave(ctx);
    if (w.empty) return { ran: false };
    let sweep = null;
    if (w.landed) {
      const s = readJson(join(benchDir(house), "wave.state.json"), {});
      const emptied = readQueue(queue).length === 0;
      if (s.landed - (s.swept ?? 0) >= crest || emptied) {
        sweep = runSweep({ ...ctx, n: w.n });
        s.swept = s.landed;
        (ctx.fs?.writeFileSync ?? writeFileSync)(join(benchDir(house), "wave.state.json"), JSON.stringify(s));
      }
    }
    return { ran: true, wave: w, sweep };
  } finally { release(); }
}

if (process.argv[1] === SELF) {
  let opts;
  try { opts = parseArgs(process.argv.slice(2)); } catch (e) { console.error(`floor-wave: ${e.message}\n${USAGE}`); process.exit(2); }
  const top = realSh("git", ["rev-parse", "--show-toplevel"], { cwd: opts.root || dirname(SELF) });
  if (top.status !== 0) { console.error("floor-wave: no checkout to merge in"); process.exit(2); }
  const root = top.stdout.trim();
  const dirty = realSh("git", ["status", "--porcelain", "--untracked-files=no"], { cwd: root }).stdout.trim();
  if (dirty) { console.error(`floor-wave: ${root} stands dirty; commit or stash first`); process.exit(2); }
  const ctx = { root, queue: opts.wave, house: process.env.LAR_ROOT || join(opts.wave, "..", "..", ".."), crest: opts.crest };
  if (!opts.cadence) { const t = tick(ctx); process.exit(t.wave?.held ? 1 : 0); }
  let stop = false;
  process.on("SIGINT", () => { stop = true; });
  process.on("SIGTERM", () => { stop = true; });
  while (!stop) { tick(ctx); await new Promise((r) => setTimeout(r, opts.cadence * 1000)); }
}
