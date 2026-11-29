#!/usr/bin/env node
/**
 * floor-gate — THE LANDING DOOR: one ref proved on the floor over develop, its verdict written where the rite reads it, and
 * develop moved to it only when every step reads clean. It replaces the hand-rebuilt landing script (the night one printed
 * LANDED over a failed push, its pipe hiding the exit): every exit here reads as a spawn status, in code, never shell plumbing.
 *
 *   node tools/floor-gate.mjs <ref> [tier=small|whole] [whole=<pkg,...>] [land=true] [ticket=<id>]
 *
 *   <ref>     the branch or commit to prove (resolved in the floor's checkout: `spirit/x`, `origin/spirit/x`, a sha)
 *   tier      small (the default): the lane's touched test files per package, the door tool suites, the holder's pytest pair;
 *             whole: the bench gate's full floor plus what the ticket rule owes. Both share ONE plan (tools/bench-gate.mjs `plan`)
 *   whole     packages run whole beside the tier (a slug, `lares-cli`, or its dir, `packages/lares-cli`), comma-joined
 *   land      true pushes HEAD:develop once every step reads clean and develop still stands where the bench merged it
 *   ticket    the floor ticket the run receipts under (floor-run's `--ticket`: its sha dedupe and ledger lines)
 *
 * HOW IT RUNS: the door never re-implements the floor. It hands itself to `tools/floor-run.mjs --ref <ref>`, which admits the run
 * by measured headroom, adds an ephemeral worktree at the ref, provisions it, and runs THIS file (the floor's own copy, never the
 * lane's) inside it with `--inside`; the bench goes away after, green, red or stopped. Inside, in order:
 *   fetch       `git fetch origin develop`; develop's sha now names the base every later read compares against
 *   the plan    tools/bench-gate.mjs `plan({ door: true, tier, changed, whole })`: merge-develop, build, cli-verbs, heleuma,
 *               affordance-pack, redeclare-unbaked, commit-build (each stops the gate when red), witnesses-fast (it carries the
 *               typecheck and the tests ratchet), then the tier's tests
 *   a test red  a TEST step (touched-/whole-/swift-/heavy-<pkg> vitest, tool-tests, pytest) that reads red reruns ONLY its failing
 *               files or cases alone, once (`rerunAlone`): green alone, the step reads green and the line records
 *               `reran-alone: <files>` (floor load timed it out, never the code); red alone, a real red, the line names its
 *               first assertion. Build, typecheck, re-bake and witness steps never rerun: their red stands as read
 *   the verdict ONE document, the keeper's shape (`verdictOf`), at `$LARES_HOUSE/cache/bench/<rev>.json` over the committed HEAD;
 *               a step that moved the tracked tree voids it (red). LARES_HOUSE comes from the environment, else
 *               ~/.lares/lares-surface.env; none named leaves the verdict unwritten, said aloud (the rite annotates, never gates)
 *   the land    with land=true and a green verdict: fetch develop again; a develop that moved off the base REFUSES (cure: rerun
 *               the door, which merges the new develop); else `git push origin HEAD:develop`, then `git ls-remote` must read
 *               HEAD on develop, or the door says NOT LANDED and exits 1
 *
 * Last lines: `BENCH GATE GREEN …` / `BENCH GATE REFUSES: …` (the shared gate line), then one of
 *   FLOOR GATE LANDED <sha> on develop (was <sha>)  ·  FLOOR GATE HOLDS: … (no land asked, or the gate refused)  ·  FLOOR GATE NOT LANDED: …
 * Exit: 0 green (and landed, where asked) · 1 a red step, a moved develop, a failed push · 2 usage · 64/65 the floor's own.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { PACKAGES, TIERS, checkOwes, plan, runGate, scratchEnv, touchedPackages, verdictOf } from "./bench-gate.mjs";
import { requireFloor } from "./floor-lock.mjs";
import { owes as floorOwes } from "./floor-owes.mjs";
import { surfaceValue } from "./house-canon.mjs";
import { readWeights } from "./unit-weights.mjs";

const SELF = fileURLToPath(import.meta.url);
const FLOOR_RUN = fileURLToPath(new URL("./floor-run.mjs", import.meta.url));
export const USAGE = "usage: node tools/floor-gate.mjs <ref> [tier=small|whole] [whole=<pkg,...>] [land=true] [ticket=<id>]";
const KEYS = new Set(["tier", "whole", "land", "ticket"]);

/** Reads the door's words: `{ ref, tier, whole: [pkg dirs], land, ticket, inside }`. Throws a usage fault by name. */
export function parseArgs(argv, packages = PACKAGES) {
  const out = { ref: "", tier: "small", whole: [], land: false, ticket: "", inside: false };
  for (const a of argv) {
    if (a === "--inside") { out.inside = true; continue; }
    const m = /^([a-z]+)=(.*)$/.exec(a);
    if (!m) { if (out.ref || a.startsWith("-")) throw new Error(`unknown argument ${a}`); out.ref = a; continue; }
    const [, k, v] = m;
    if (!KEYS.has(k)) throw new Error(`unknown key ${k}= (the door takes ${[...KEYS].join("=, ")}=)`);
    if (k === "tier") { if (!TIERS.includes(v)) throw new Error(`tier=${v}: name one of ${TIERS.join(", ")}`); out.tier = v; }
    if (k === "land") { if (v !== "true" && v !== "false") throw new Error(`land=${v}: name true or false`); out.land = v === "true"; }
    if (k === "ticket") out.ticket = v;
    if (k === "whole") {
      for (const w of v.split(",").map((x) => x.trim()).filter(Boolean)) {
        const dir = packages.find((d) => d === w || d.split("/").pop() === w);
        if (!dir) throw new Error(`whole=${w}: no vitest package by that name (the roster: ${packages.map((d) => d.split("/").pop()).join(", ")})`);
        if (!out.whole.includes(dir)) out.whole.push(dir);
      }
    }
  }
  if (!out.inside && !out.ref) throw new Error("name the ref to prove");
  return out;
}

/** The words the floor runs: floor-run's `--ref` bench around this file's own `--inside` run. */
export function floorCommand(opts, { node = process.execPath, self = SELF, floorRun = FLOOR_RUN } = {}) {
  const inner = [`tier=${opts.tier}`, ...(opts.whole.length ? [`whole=${opts.whole.join(",")}`] : []), ...(opts.land ? ["land=true"] : [])];
  return [floorRun, ...(opts.ticket ? ["--ticket", opts.ticket] : []), "--ref", opts.ref, "--", node, self, "--inside", ...inner];
}

/** The one spawn every step and every git read rides: `{ status, stdout, stderr }`, a signal or a spawn fault reading status 1.
 *  A captured run holds up to 512 MiB (a whole package's vitest log outgrows spawnSync's 1 MiB default and would read red). */
export function realSh(cmd, args, { cwd, env, capture = false } = {}) {
  const r = spawnSync(cmd, args, { cwd, env: env ?? process.env, encoding: "utf8", maxBuffer: 512 * 1024 * 1024, stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit" });
  return { status: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? (r.error ? String(r.error.message) : "") };
}

/** The house root the rite reads verdicts under: LARES_HOUSE, the environment first, else the surface env file; "" where none. */
export function houseRoot(env = process.env) {
  const h = surfaceValue("LARES_HOUSE", env);
  return h && isAbsolute(h) ? h : "";
}
export const verdictPath = (house, rev) => join(house, "cache", "bench", `${rev}.json`);

/**
 * Re-declares every genesis/unbaked.json row whose source bytes moved: the row's sha256 takes the tree's, byte-for-byte in place
 * (the file's own layout stands). A row naming a source the tree does not hold reads red (the parity witness owns that cure).
 */
export function redeclareUnbaked(root, say = console.log, fs = { existsSync, readFileSync, writeFileSync }) {
  const file = join(root, "genesis", "unbaked.json");
  if (!fs.existsSync(file)) { say("redeclare-unbaked: no genesis/unbaked.json stands; nothing to re-declare"); return 0; }
  let text = fs.readFileSync(file, "utf8");
  let rows;
  try { rows = JSON.parse(text).unbaked; } catch (e) { say(`redeclare-unbaked: genesis/unbaked.json reads as no JSON (${e.message})`); return 1; }
  let moved = 0, red = 0;
  for (const r of rows ?? []) {
    const src = join(root, r.source);
    if (!fs.existsSync(src)) { say(`redeclare-unbaked: ${r.source} stands no longer; drop its row (tools/genesis-parity-witness.sh names the cure)`); red++; continue; }
    const now = createHash("sha256").update(fs.readFileSync(src)).digest("hex");
    if (now === r.sha256) continue;
    text = text.replace(`"sha256": "${r.sha256}"`, `"sha256": "${now}"`);
    say(`redeclare-unbaked: ${r.source} ${r.sha256.slice(0, 12)} -> ${now.slice(0, 12)}`);
    moved++;
  }
  if (moved) fs.writeFileSync(file, text);
  else if (!red) say("redeclare-unbaked: every row names its source's bytes");
  return red ? 1 : 0;
}

/** The paths the build itself writes (every landing re-bakes them, so every later head conflicts on them): the only conflicts the merge may resolve. */
export const GENERATED = [
  /^genesis\/unbaked\.json$/,
  /^packages\/lararium-tw5\/affordance-pack\.json$/,
  /^packages\/lararium-tw5\/plugins\/lares-lararium\.json$/,
  /^packages\/lararium-tw5\/plugins\/lares-memetic-wikitext\.json$/,
  /^packages\/lararium-tw5\/plugins\/standalone\/[^/]+\.attestation\.json$/,
  /^packages\/lararium-tw5\/plugins\/standalone\/[^/]+\.tid$/,
  /^packages\/lararium-tw5\/src\/plugin-tiddler\.generated\.ts$/,
];
export const isGenerated = (p) => GENERATED.some((re) => re.test(p));

// ── THE RERUN-ALONE RULE: a test red that passes alone reads as floor load, never as a break ──────────────────────────────

const ANSI = /\x1b\[[0-9;]*[A-Za-z]/g;
const TEST_FILE = /\.(?:test|spec)\.[cm]?[jt]sx?$/;
const SCRIPT = /\.[cm]?[jt]sx?$/;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Which runner a step's red reruns under: "vitest" · "node" · "pytest", or "" for a step that never reruns (build, typecheck,
 *  re-bake, witness, every check). Only the plan's test steps qualify, by name and by the runner its words call. */
export function rerunKind(step) {
  if (step.check || !Array.isArray(step.args)) return "";
  if (/^(?:touched|whole|swift|heavy)-/.test(step.name) && step.args.includes("vitest")) return "vitest";
  if (step.name === "tool-tests" && step.args[0] === "--test") return "node";
  if (step.name === "pytest" && step.args.includes("pytest")) return "pytest";
  return "";
}

/** A node --test location (`tools/x.test.mjs:3:1`, an absolute path, a file: URL) as a path relative to the step's cwd. */
function nodeFile(loc, at) {
  let f = loc.trim().replace(/^'|'$/g, "").replace(/:\d+:\d+$/, "");
  if (f.startsWith("file://")) f = fileURLToPath(f);
  if (isAbsolute(f)) f = relative(at, f);
  return SCRIPT.test(f) ? f : "";
}

/**
 * The failing targets a red run's log names, by runner:
 *   vitest  the `FAIL  <file>` lines → [file, ...] (relative to the package, as vitest prints them)
 *   node    the spec reporter's `✖ failing tests:` block (`test at <loc>` then `✖ <name>`), or TAP's `not ok N - <name>` with
 *           its `location:` → [{ file, names: [...] }, ...]
 *   pytest  the short summary's `FAILED <id>` / `ERROR <id>` lines → [node id, ...]
 * An empty list means the log named nothing to aim at: the red stands real.
 */
export function failingOf(kind, text, at = ".") {
  const lines = String(text).replace(ANSI, "").split("\n");
  if (kind === "vitest") {
    const files = [];
    for (const l of lines) {
      const m = /^\s*FAIL\s+(?:\|[^|]*\|\s+)?(\S+)/.exec(l);
      if (m && SCRIPT.test(m[1]) && !files.includes(m[1])) files.push(m[1]);
    }
    return files;
  }
  if (kind === "pytest") {
    const ids = [];
    for (const l of lines) {
      const m = /^(?:FAILED|ERROR)\s+(\S+?)(?:\s+-\s.*)?$/.exec(l.trim());
      if (m && /\.py(?:::|$)/.test(m[1]) && !ids.includes(m[1])) ids.push(m[1]);
    }
    return ids;
  }
  if (kind !== "node") return [];
  const byFile = new Map();
  const add = (loc, name) => {
    const file = nodeFile(loc, at);
    if (!file || !name) return;
    if (!byFile.has(file)) byFile.set(file, []);
    const names = byFile.get(file);
    if (!names.includes(name)) names.push(name);
  };
  const start = lines.findIndex((l) => /^\s*✖ failing tests:/.test(l));
  if (start >= 0) {
    for (let i = start + 1; i < lines.length; i++) {
      const at1 = /^\s*test at (.+?)\s*$/.exec(lines[i]);
      if (!at1) continue;
      const next = lines.slice(i + 1).find((l) => l.trim());
      const nm = next && /^\s*✖ (.+?)(?: \([\d.]+m?s\))?\s*$/.exec(next);
      if (nm) add(at1[1], nm[1]);
    }
  } else {
    for (let i = 0; i < lines.length; i++) {
      const nok = /^\s*not ok \d+ - (.+?)(?:\s+# .*)?$/.exec(lines[i]);
      if (!nok) continue;
      for (let j = i + 1; j < lines.length && !/^\s*(?:not )?ok \d+/.test(lines[j]); j++) {
        const loc = /^\s*location: (.+)$/.exec(lines[j]);
        if (loc) { add(loc[1], nok[1].replace(/\\#/g, "#").replace(/\\\\/g, "\\")); break; }
      }
    }
  }
  return [...byFile].map(([file, names]) => ({ file, names }));
}

/** The spawns that rerun ONLY the failing targets, once, with the step's own flags: one vitest run over the failing files; one
 *  node --test per failing file, `--test-name-pattern` naming its cases (a whole-file failure reruns the file unpatterned);
 *  one pytest over the failing node ids. */
export function rerunSpawns(kind, step, failing) {
  if (kind === "vitest") return [{ cmd: step.cmd, args: [...step.args.filter((a) => !TEST_FILE.test(a)), ...failing], label: failing }];
  if (kind === "pytest") {
    const at = step.args.indexOf("pytest");
    return [{ cmd: step.cmd, args: [...step.args.slice(0, at + 1), ...step.args.slice(at + 1).filter((a) => a.startsWith("-")), ...failing], label: failing }];
  }
  const flags = step.args.filter((a) => a.startsWith("-") && a !== "--test");
  return failing.map(({ file, names }) => {
    const whole = names.some((n) => n === file || n.endsWith(`/${file.split("/").pop()}`));
    const patterns = whole ? [] : names.map((n) => `--test-name-pattern=${escapeRe(n)}`);
    return { cmd: step.cmd, args: ["--test", ...flags, ...patterns, file], label: [file], node: true };
  });
}

/** The first assertion line a red log prints (pytest's `E  …`, an AssertionError, a thrown Error, a timeout), "" where none. */
export function assertionOf(text) {
  const lines = String(text).replace(ANSI, "").split("\n");
  const hit = lines.find((l) => /^\s*E\s{2,}\S/.test(l))
    ?? lines.find((l) => /AssertionError|ERR_ASSERTION|timed out|TimeoutError/i.test(l))
    ?? lines.find((l) => /^\s*(?:[A-Z][A-Za-z]*Error|Error)\b.*:/.test(l));
  return hit ? hit.trim().slice(0, 240) : "";
}

/** How many tests a node --test log read passing (`ℹ pass N`, TAP's `# pass N`); null where it prints no tally. */
export function passedOf(text) {
  const m = /^\s*(?:ℹ|#) pass (\d+)\s*$/m.exec(String(text).replace(ANSI, ""));
  return m ? Number(m[1]) : null;
}

/**
 * Reruns a red test step's failing targets alone, once. Answers `{ code, files, assertion }`: code 0 where every rerun read green
 * (files names what reran), else the rerun's red with its first assertion line. A log naming no target answers the first red.
 */
export function rerunAlone({ step, first, sh, cwd, envFor, say = console.log }) {
  const kind = rerunKind(step);
  const failing = kind ? failingOf(kind, `${first.stdout}\n${first.stderr}`, cwd) : [];
  if (!failing.length) {
    if (kind) say(`floor-gate: ${step.name} read red and its log named no failing file or case, so no rerun can aim; the red stands`);
    return { code: first.status || 1, files: [], assertion: assertionOf(`${first.stdout}\n${first.stderr}`) };
  }
  const spawns = rerunSpawns(kind, step, failing);
  const at = (f) => (step.cwd && step.cwd !== "." ? `${step.cwd}/${f}` : f);
  const files = spawns.flatMap((s) => s.label).map(at);
  say(`floor-gate: ${step.name} read red; rerunning only the failing ${kind === "pytest" ? "cases" : "files"} alone, once: ${files.join(", ")}`);
  for (const s of spawns) {
    const r = sh(s.cmd, s.args, { cwd, env: envFor(), capture: true });
    const log = `${r.stdout}\n${r.stderr}`;
    if (log.trim()) say(log.replace(/\s+$/, ""));
    const none = s.node && r.status === 0 && passedOf(log) === 0;
    if (r.status !== 0 || none) {
      const assertion = none ? "the rerun ran no test (its name pattern matched none)" : assertionOf(log) || `exit ${r.status}, no assertion line printed`;
      say(`floor-gate: ${step.name} red alone (${[s.cmd, ...s.args].join(" ")}): ${assertion}`);
      return { code: r.status || 1, files, assertion };
    }
  }
  say(`floor-gate: ${step.name} green alone; reran-alone: ${files.join(", ")}`);
  return { code: 0, files, assertion: "" };
}

/**
 * THE GATE, inside the bench: every git read and every step through `sh`, so a test hands it a fake. Answers
 * `{ code, line, landed, verdict, file }`; `code` reads 0 only where the gate read green and (where asked) develop took HEAD.
 */
export function gate({ root, tier = "small", whole = [], land = false, sh = realSh, say = console.log, env = process.env, house = houseRoot(env), planFn = plan, owesFn = floorOwes, weights, write = (file, text) => { mkdirSync(join(file, ".."), { recursive: true }); writeFileSync(file, text); }, redeclare = (r) => redeclareUnbaked(r, say), clock } = {}) {
  const git = (args, extra = {}) => sh("git", args, { cwd: root, capture: true, ...extra });
  const out1 = (args) => git(args).stdout.trim();
  const fetched = git(["fetch", "-q", "origin", "develop"]);
  if (fetched.status !== 0) {
    const line = `FLOOR GATE REFUSES: git fetch origin develop (exit ${fetched.status}) ${fetched.stderr.trim()}`.trim();
    say(line);
    return { code: 1, line, landed: false, verdict: null, file: "" };
  }
  const base = out1(["rev-parse", "origin/develop"]);
  const diff = git(["diff", "--name-only", `${base}...HEAD`]);
  if (diff.status !== 0) {
    const line = `FLOOR GATE REFUSES: git diff ${base.slice(0, 9)}...HEAD (exit ${diff.status}); the bench shares no history with develop`;
    say(line);
    return { code: 1, line, landed: false, verdict: null, file: "" };
  }
  const changed = diff.stdout.split("\n").filter(Boolean);
  // WHAT THE BUILD WROTE: the untracked paths standing before any step, so commit-build adds only what the gate's own steps made.
  const before = new Set(out1(["ls-files", "--others", "--exclude-standard"]).split("\n").filter(Boolean));
  const owed = tier === "whole" ? owesFn({ root, base, head: "HEAD" }) : undefined;
  const steps = planFn({ tier, door: true, changed, whole, root, touched: touchedPackages(changed), ...(owed ? { owed } : {}), ...(weights ? { weights } : {}) });
  const larBin = join(root, "packages/lares-cli/bin/lares.mjs");
  const run = (s) => {
    if (s.check === "merge") {
      const merged = git(["merge", "--no-edit", base], { capture: false });
      if (merged.status === 0) return 0;
      // A conflict only in files the build writes: develop's side stands (in a merge of develop into the head, develop is "theirs"); the build step rewrites them.
      const conflicted = out1(["diff", "--name-only", "--diff-filter=U"]).split("\n").filter(Boolean);
      const other = conflicted.filter((p) => !isGenerated(p));
      if (conflicted.length === 0 || other.length) {
        say(`merge: conflicts in non-generated path(s) the door cannot resolve: ${other.join(", ") || "(none named)"}; merge origin/develop by hand, resolve each, then run the door again`);
        return merged.status;
      }
      const taken = git(["checkout", "--theirs", "--", ...conflicted]);
      if (taken.status !== 0) { say(`merge: git checkout --theirs failed (exit ${taken.status}) over ${conflicted.join(", ")}`); return taken.status; }
      const added = git(["add", "--", ...conflicted]);
      if (added.status !== 0) return added.status;
      const done = git(["commit", "--no-edit", "-q"], { capture: false, env: { ...env, ...(existsSync(larBin) ? { LARES_BIN: larBin } : {}) } });
      if (done.status !== 0) return done.status;
      say(`merge: generated conflicts resolved (${conflicted.length}): ${conflicted.join(", ")}`);
      return 0;
    }
    if (s.check === "owes") return checkOwes(owed, say);
    if (s.check === "unbaked") return redeclare(root);
    if (s.check === "commit") {
      const modified = out1(["diff", "--name-only", "HEAD"]).split("\n").filter(Boolean);
      const fresh = out1(["ls-files", "--others", "--exclude-standard"]).split("\n").filter((p) => p && !before.has(p));
      if (modified.length === 0 && fresh.length === 0) { say("commit-build: the build wrote nothing tracked"); return 0; }
      const added = git(["add", "-u"]);
      if (added.status !== 0) return added.status;
      if (fresh.length) { const a = git(["add", "--", ...fresh]); if (a.status !== 0) return a.status; }
      const paths = [...modified, ...fresh];
      say(`commit-build: ${paths.length} path(s) the build wrote: ${paths.join(", ")}`);
      const msg = `lar:///floor.gate.commits/build-writes — the floor gate commits what the build wrote over develop ${base.slice(0, 9)}: ${paths.join(", ")}`;
      return git(["commit", "-q", "-m", msg], { capture: false, env: { ...env, ...(existsSync(larBin) ? { LARES_BIN: larBin } : {}) } }).status;
    }
    const cwd = join(root, s.cwd);
    const envFor = () => (s.scratch ? scratchEnv(s.name) : env);
    if (!rerunKind(s)) return sh(s.cmd, s.args, { cwd, env: envFor() }).status;
    // A TEST STEP runs captured (its log names what failed), echoed whole, and a red reruns only its failing targets alone, once.
    const first = sh(s.cmd, s.args, { cwd, env: envFor(), capture: true });
    const log = `${first.stdout ?? ""}\n${first.stderr ?? ""}`;
    if (log.trim()) say(log.replace(/\s+$/, ""));
    if (first.status === 0) return 0;
    const again = rerunAlone({ step: s, first: { status: first.status, stdout: first.stdout ?? "", stderr: first.stderr ?? "" }, sh, cwd, envFor, say });
    if (again.code === 0) reran.push(...again.files);
    else if (again.files.length) redAlone.push(`${s.name}: ${again.assertion}`);
    return again.code;
  };
  const reran = [], redAlone = [];
  const ran = runGate(steps, run, say, { head: out1(["rev-parse", "--short", "HEAD"]), base: base.slice(0, 9), ...(owed?.digest ? { owes: owed.digest.slice(0, 16) } : {}), ...(clock ? { clock } : {}) });
  // THE RERUN'S RECORD rides the gate line, so the verdict carries it: what passed alone, and each real red's first assertion.
  const notes = [...(reran.length ? [`reran-alone: ${reran.join(", ")}`] : []), ...(redAlone.length ? [`red alone: ${redAlone.join("; ")}`] : [])];
  const r = notes.length ? { ...ran, line: `${ran.line} · ${notes.join(" · ")}` } : ran;
  if (notes.length) say(r.line);
  // THE VERDICT names the committed HEAD; a step that moved the tracked tree after the commit voids it.
  const rev = out1(["rev-parse", "HEAD"]), tree = out1(["rev-parse", "HEAD^{tree}"]);
  const moved = out1(["status", "--porcelain", "--untracked-files=no"]) !== "";
  const read = moved ? { ...r, code: 1, line: `BENCH GATE REFUSES: the tracked tree moved under the gate · ${r.secs} s` } : r;
  if (moved) say(read.line);
  let verdict = null, file = "";
  try { verdict = verdictOf(read, { rev, tree }); } catch (e) { say(`floor-gate: no verdict: ${e.message}`); }
  if (verdict && house) { file = verdictPath(house, rev); write(file, JSON.stringify(verdict)); say(`floor-gate: verdict over ${rev.slice(0, 12)} written to ${file}`); }
  else if (verdict) say("floor-gate: no LARES_HOUSE named (the environment or ~/.lares/lares-surface.env), so the verdict stays unwritten and the rite reads none");
  const done = (code, line, landed = false) => { say(line); return { code, line, landed, verdict, file }; };
  if (read.code !== 0) return done(1, `FLOOR GATE HOLDS: not landed, the gate refused (${read.red?.join(", ") || read.line})${redAlone.length ? ` · red alone: ${redAlone.join("; ")}` : ""}`);
  if (!land) return done(0, `FLOOR GATE HOLDS: green at ${rev.slice(0, 9)}, not landed (land=true lands)`);
  // THE LAND: develop re-read right before the push; a develop that moved refuses, and the push and the remote's read decide.
  const again = git(["fetch", "-q", "origin", "develop"]);
  if (again.status !== 0) return done(1, `FLOOR GATE NOT LANDED: the re-read of develop refused (git fetch exit ${again.status}); rerun the door`);
  const now = out1(["rev-parse", "origin/develop"]);
  if (now !== base) return done(1, `FLOOR GATE NOT LANDED: develop moved from ${base.slice(0, 9)} to ${now.slice(0, 9)} under the gate; pono: rerun the door (node tools/floor-gate.mjs <ref> ... land=true), which merges the new develop`);
  const pushed = git(["push", "origin", "HEAD:develop"], { capture: false });
  if (pushed.status !== 0) return done(1, `FLOOR GATE NOT LANDED: git push origin HEAD:develop exited ${pushed.status}`);
  const remote = out1(["ls-remote", "origin", "refs/heads/develop"]).split(/\s+/)[0] ?? "";
  if (remote !== rev) return done(1, `FLOOR GATE NOT LANDED: the push read 0, yet origin's develop reads ${remote.slice(0, 9) || "nothing"}, not ${rev.slice(0, 9)}`);
  return done(0, `FLOOR GATE LANDED ${rev.slice(0, 9)} on develop (was ${base.slice(0, 9)})`, true);
}

if (process.argv[1] === SELF) {
  let opts;
  try { opts = parseArgs(process.argv.slice(2)); } catch (e) { console.error(`floor-gate: ${e.message}\n${USAGE}`); process.exit(2); }
  if (!opts.inside) {
    // THE FLOOR runs it: floor-run admits by headroom, stands the --ref bench, runs this file inside it and passes the exit through.
    const r = spawnSync(process.execPath, floorCommand(opts), { stdio: "inherit" });
    process.exit(r.status ?? 1);
  }
  requireFloor("floor-gate.mjs", process.argv.slice(2));
  const top = realSh("git", ["rev-parse", "--show-toplevel"], { cwd: process.cwd(), capture: true });
  if (top.status !== 0) { console.error("floor-gate: --inside runs in the bench worktree floor-run stands; this directory stands in no checkout"); process.exit(2); }
  const root = top.stdout.trim();
  const weightsFile = join(root, "tools/unit-weights.json");
  const r = gate({ root, tier: opts.tier, whole: opts.whole, land: opts.land, ...(existsSync(weightsFile) ? { weights: readWeights(weightsFile) } : {}) });
  process.exit(r.code);
}
