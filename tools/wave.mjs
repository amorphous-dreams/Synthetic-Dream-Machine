/**
 * wave — THE LANDING WAVE: every queued head merged onto one branch off <onto>, the door run ONCE over the lot, then a whole sweep
 * at the crest. Commits and merges keep the Nalu engine's cadence: heads gather, a wave folds them, the crest sweeps.
 * A host-process tool beside floor-gate.mjs; it never re-implements the door, it spawns `tools/floor-gate.mjs <wave sha> land=true`
 * (that door lands onto develop only today).
 *
 *   node tools/wave.mjs [onto=develop] [as=<pet>#<n>] [cadence=<seconds>] [crest=<k>] [root=<checkout>] [recipe=default]
 *
 * THE ADDRESS: `<host>/<owner>/<repo>@<branch>` (a Go module path with an @ ref; GitHub Actions `uses:` reads the same), derived from
 * the checkout's `git remote get-url origin` (ssh `git@host:owner/repo.git`, `ssh://git@host/owner/repo`, `https://host/owner/repo(.git)`,
 * any self-hosted host) plus `onto` (default develop). Operators pull many repos into one house; the address names which.
 * THE HOUSE CARRIES THE COMMS, NO FLAT FILE: the tool calls the house only through the lares CLI (the door) and never writes a house
 * file. The one host file is the PID lock (a host-process gate).
 *   ENQUEUE   a spirit or sibling lands a stream entry addressed to that address, `about` naming the head as <branch>@<sha>:
 *               lares msg 'stream=<pet>#<n>' 'to=<host>/<owner>/<repo>@<branch>' 'about=<branch>@<sha>' 'note=wave: <branch>' recipe=default
 *             The queue is `lares get 'filter=[lares.inbox[<address>]]' recipe=default`: entries to the address that no entry of the
 *             runner's stream names in re=.
 *             FALLBACK (where the live house does not yet serve lares.inbox): read `[prefix[lar:///ha.ka.ba/kahua/memory/stream/]field:to[<address>]]`
 *             and drop every entry some entry of the runner's stream names in re= (see inbox below).
 *             DOOR NOTE: the msg door's `to` accepts an entity or `<pet>#<n>` only (refusal `to-malformed`; cure: widen isAddress in
 *             packages/lararium-tw5/src/msg-verbs.ts and the engine.msg.lands takes row to a repo@branch address kind).
 *   VERDICTS  land on the stream of whoever runs the tool (`as=<pet>#<n>`, default lares-alpha#00001; no new entity):
 *               folded + landed  `LANDED <sha9> wave <n>: <branch>`  re= the head's entry, to= its stream (the entry leaves the inbox)
 *               bounced          `bounced wave <n> <branch>: <paths>` re= the head's entry, to= its stream (the owner re-enqueues)
 *               held             `held wave <n> <step>: <assertion>` to= the head's stream, about= the head's about, NO re=: the
 *                                head stays queued, and the held about (branch@sha) gates a retry until the head lands a new sha
 *               crest            `crest after wave <n> GREEN|RED ...` one entry per sweep
 *   STATE     none on disk: wave n is 1 + the highest `wave <n>` across the runner's stream; the crest counts LANDED waves beyond the
 *             last crest entry's n.
 * ONE WAVE: fetch; `wave/<n>` off origin/<onto>; merge each head's sha in order. A conflict only in build-written files (lane-pick's
 * GENERATED) resolves to the base side; any other conflict aborts that head's merge and bounces it; the wave goes on. Push `wave/<n>`,
 * run the door small-tier with land=true. A held wave (door refused) leaves every folded entry unanswered.
 * CADENCE: each tick, if a head is due and no wave runs, run one wave; every `crest` landed waves (default 5), or when the inbox empties
 * after a landing, run `node tools/floor-gate.mjs origin/<onto> whole=lararium-node,lararium-mesh,lararium-tw5`. A red sweep is
 * reported for fix-forward, never reverted. A door refusal stops that tick and names the refusal.
 * Prints per wave: `wave <n>: folded <k> · bounced <names> · LANDED <sha> | HELD <step>: <assertion>`.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { GENERATED } from "./lane-pick.mjs";

const SELF = fileURLToPath(import.meta.url);
const GATE = join(dirname(SELF), "floor-gate.mjs");
export const USAGE = "usage: node tools/wave.mjs [onto=develop] [as=<pet>#<n>] [cadence=<seconds>] [crest=<k>] [root=<checkout>] [recipe=default]";
export const SWEEP_WHOLE = "lararium-node,lararium-mesh,lararium-tw5";
const STREAM_PREFIX = "lar:///ha.ka.ba/kahua/memory/stream/";
export const isGenerated = (path) => GENERATED.includes(path);
/** `host/owner/repo` from a git remote url: ssh `git@host:owner/repo.git`, `ssh://git@host[:port]/owner/repo`, `https://host/owner/repo(.git)`, a self-hosted host alike. */
export function repoPath(url) {
  const u = String(url).trim().replace(/\/+$/, "").replace(/\.git$/, "");
  const scheme = /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/]+@)?([^/:]+)(?::\d+)?\/(.+)$/i.exec(u);
  if (scheme) return `${scheme[1]}/${scheme[2]}`;
  const scp = /^(?:[^@/\s]+@)?([^:/\s]+):(.+)$/.exec(u);
  if (scp) return `${scp[1]}/${scp[2].replace(/^\/+/, "")}`;
  throw new Error(`origin url ${url} reads as no host/owner/repo`);
}
/** The queue address: `<host>/<owner>/<repo>@<branch>`. */
export const addressOf = (url, onto = "develop") => `${repoPath(url)}@${onto}`;
const clip = (text, n = 72) => (text.length <= n ? text : `${text.slice(0, n - 1)}…`);

export function realSh(cmd, args, { cwd, env, capture = true } = {}) {
  const r = spawnSync(cmd, args, { cwd, env: env ?? process.env, encoding: "utf8", maxBuffer: 1 << 28, stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit" });
  return { status: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? (r.error ? String(r.error.message) : "") };
}

/** The house door refused: the tick stops and names it. */
export class DoorRefusal extends Error {}

/** The door over the lares CLI: `{ msg(params), get(params) }` each answering `data`, a refusal throwing DoorRefusal. */
export function larCli({ env = process.env, sh = realSh, recipe = "default" } = {}) {
  const bin = env.LARES_BIN || "lares";
  const call = (verb, params) => {
    const argv = [verb, ...Object.entries({ ...params, recipe }).map(([k, v]) => `${k}=${v}`)];
    const r = bin.endsWith(".mjs") ? sh(process.execPath, [bin, ...argv], { env }) : sh(bin, argv, { env });
    let body;
    try { body = JSON.parse(r.stdout); } catch { throw new DoorRefusal(`lares ${verb}: no JSON answer (exit ${r.status}) ${(r.stderr || r.stdout).trim().slice(0, 200)}`); }
    if (r.status !== 0 || body.ok === false) throw new DoorRefusal(`lares ${verb}: ${JSON.stringify(body.error ?? body).slice(0, 300)}`);
    return body.data ?? body;
  };
  return { msg: (p) => call("msg", p), get: (p) => call("get", p) };
}

/** Reads the words: `{ onto, as, cadence, crest, root, recipe }`. Throws a usage fault by name. */
export function parseArgs(argv) {
  const out = { onto: "develop", as: "lares-alpha#00001", cadence: 0, crest: 5, root: "", recipe: "default" };
  for (const a of argv) {
    const m = /^([a-z]+)=(.*)$/.exec(a);
    if (!m) throw new Error(`unknown argument ${a}`);
    const [, k, v] = m;
    if (k === "root" || k === "as" || k === "recipe" || k === "onto") out[k] = v;
    else if (k === "cadence" || k === "crest") {
      const n = Number(v);
      if (!Number.isFinite(n) || n < (k === "crest" ? 1 : 0)) throw new Error(`${k}=${v}: name a ${k === "crest" ? "positive" : "non-negative"} number`);
      out[k] = n;
    } else throw new Error(`unknown key ${k}= (takes onto=, as=, cadence=, crest=, root=, recipe=)`);
  }
  return out;
}

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };

/** Takes the wave lock (a host PID file); answers a release function, or null where a live PID holds it. */
export function takeLock(file, pid = process.pid) {
  mkdirSync(dirname(file), { recursive: true });
  if (existsSync(file)) {
    const held = Number(readFileSync(file, "utf8").trim());
    if (held && held !== pid && alive(held)) return null;
  }
  writeFileSync(file, `${pid}\n`);
  return () => { try { if (Number(readFileSync(file, "utf8").trim()) === pid) unlinkSync(file); } catch { /* gone already */ } };
}

const words = (list) => (list ?? "").split(/\s+/).map((t) => t.replace(/^\[\[|\]\]$/g, "")).filter(Boolean);
const FIELDS = "about,stream,note,re,to";
const entryOf = (door, title) => {
  const d = door.get({ title, fields: FIELDS });
  const f = d.tiddler?.fields ?? d.fields ?? {};
  return { title, about: f.about ?? "", stream: f.stream ?? "", note: f.note ?? "", re: words(f.re), to: f.to ?? "" };
};
const prefixOf = (stream) => `${STREAM_PREFIX}${stream.replace("#", "-")}-`;

/** The wave stream's own entries (verdicts, crests), read through the door. */
export function floorEntries(door, as) {
  const d = door.get({ filter: `[prefix[${prefixOf(as)}]]` });
  return (d.titles ?? []).map((t) => entryOf(door, t));
}

/** The queue: entries addressed to <address> that no verdict-stream entry names in re=. lares.inbox first, the field:to fallback where the house lacks it. */
export function inbox(door, floor, address) {
  let titles;
  try { titles = door.get({ filter: `[lares.inbox[${address}]]` }).titles ?? []; }
  catch (e) {
    if (!(e instanceof DoorRefusal)) throw e;
    // FALLBACK: the live house serves lares.inbox only after genesis-follows and the next kūkulu; until then read the same rows by field.
    const to = door.get({ filter: `[prefix[${STREAM_PREFIX}]field:to[${address}]]` }).titles ?? [];
    const answered = new Set(floor.flatMap((e) => e.re));
    titles = to.filter((t) => !answered.has(t));
  }
  return titles.map((t) => entryOf(door, t)).filter((e) => e.about);
}

/** `{ title, stream, about, branch, sha }`: the head one inbox entry names (`about` = <branch>@<sha>). */
export function headOf(e) {
  const at = e.about.lastIndexOf("@");
  const branch = at > 0 ? e.about.slice(0, at) : e.about;
  const sha = at > 0 ? e.about.slice(at + 1) : "";
  return { title: e.title, stream: e.stream, about: e.about, branch, sha, ref: sha || branch, name: branch };
}

/** The heads a wave may fold now: queued heads whose branch@sha no verdict-stream `held` entry already names (a red never spins). */
export function dueHeads(entries, floor) {
  const held = new Set(floor.filter((e) => e.note.startsWith("held ")).map((e) => e.about));
  return entries.map(headOf).filter((h) => !held.has(h.about));
}

const waveNumbers = (floor, lead) => floor.filter((e) => e.note.startsWith(lead)).map((e) => Number(/wave (\d+)/.exec(e.note)?.[1])).filter(Number.isFinite);
export const nextWave = (floor) => Math.max(0, ...waveNumbers(floor, "")) + 1;
/** Landed waves beyond the last crest entry. */
export const landedSinceCrest = (floor) => {
  const last = Math.max(0, ...waveNumbers(floor, "crest"));
  return new Set(waveNumbers(floor, "LANDED").filter((n) => n > last)).size;
};

/** Reads the door's output: the held step (the red steps its HOLDS line names) and the first assertion line. */
export function readHeld(stdout, stderr = "") {
  const lines = `${stdout}\n${stderr}`.split("\n");
  const last = [...lines].reverse().find((l) => /FLOOR GATE (HOLDS|NOT LANDED|REFUSES)|BENCH GATE REFUSES/.test(l)) ?? "";
  const paren = /\(([^)]*)\)\s*$/.exec(last);
  const step = (paren ? paren[1] : last.replace(/^.*?(HOLDS|NOT LANDED|REFUSES):?\s*/, "")).trim() || "door";
  const hit = lines.find((l) => /AssertionError|^\s*not ok|\bFAIL\b|✗|×/.test(l));
  return { step, assertion: (hit ?? last).trim().slice(0, 300) || "no assertion read" };
}

/**
 * ONE WAVE over `root`, its verdicts landed as verdict-stream entries through `door`. Git and the floor-gate door ride `sh`.
 * Answers `{ n, line, folded, bounced, landed, held, empty }`.
 */
export function runWave({ root, door, onto = "develop", as = "lares-alpha#00001", heads, floor, sh = realSh, say = console.log, env = process.env, gatePath = GATE, node = process.execPath } = {}) {
  if (!heads.length) return { n: 0, line: "", folded: [], bounced: [], landed: null, held: null, empty: true };
  const n = nextWave(floor);
  const git = (args, extra = {}) => sh("git", args, { cwd: root, capture: true, env, ...extra });
  const out1 = (args) => git(args).stdout.trim();
  const land = (note, head, extra = {}) => door.msg({ stream: as, note: clip(note), to: head.stream, about: head.about, ...extra });
  const result = { n, folded: [], bounced: [], landed: null, held: null, empty: false };
  const heldAll = (folded, step, assertion, line) => {
    result.held = { step, assertion };
    for (const h of folded.length ? folded : []) land(`held wave ${n} ${step}: ${assertion}`, h);
    return { ...result, line };
  };
  const fetched = git(["fetch", "-q", "origin"]);
  if (fetched.status !== 0) return heldAll(heads, "fetch", fetched.stderr.trim(), `wave ${n}: folded 0 · bounced none · HELD fetch: ${fetched.stderr.trim()}`);
  const base = out1(["rev-parse", `origin/${onto}`]);
  const branch = `wave/${n}`;
  const co = git(["checkout", "-q", "-B", branch, base]);
  if (co.status !== 0) return heldAll(heads, "checkout", co.stderr.trim(), `wave ${n}: folded 0 · bounced none · HELD checkout: ${co.stderr.trim()}`);
  const folded = [];
  for (const h of heads) {
    const m = git(["merge", "--no-ff", "--no-edit", "-m", `lar:///wave.folds/${h.name} — wave ${n} folds ${h.ref}`, h.ref]);
    if (m.status === 0) { folded.push(h); continue; }
    const conflicted = out1(["diff", "--name-only", "--diff-filter=U"]).split("\n").filter(Boolean);
    if (conflicted.length && conflicted.every(isGenerated)) {
      const take = git(["checkout", "--ours", "--", ...conflicted]);
      const add = take.status === 0 ? git(["add", "--", ...conflicted]) : take;
      const fin = add.status === 0 ? git(["commit", "--no-edit", "-q"]) : add;
      if (fin.status === 0) { folded.push(h); continue; }
    }
    git(["merge", "--abort"]);
    const why = conflicted.length ? conflicted.join(" ") : `no merge (${(m.stderr || m.stdout).trim().split("\n")[0]})`;
    result.bounced.push({ name: h.name, paths: conflicted, why });
    // the bounce answers the head's entry (re=): it leaves the inbox and the owner's own inbox shows why
    land(`bounced wave ${n} ${h.name}: ${why}`, h, { re: h.title });
    say(`bounced: ${h.name} ${why}`);
  }
  result.folded = folded.map((h) => h.name);
  const bouncedNames = result.bounced.length ? result.bounced.map((b) => `${b.name} ${b.why}`).join("; ") : "none";
  const head = `wave ${n}: folded ${folded.length} · bounced ${bouncedNames}`;
  if (!folded.length) return { ...result, line: `${head} · HELD merge: no head folded` };
  const sha = out1(["rev-parse", "HEAD"]);
  const pushed = git(["push", "-q", "origin", `${branch}:refs/heads/${branch}`, "--force"]);
  if (pushed.status !== 0) return heldAll(folded, "push", `git push origin ${branch} exited ${pushed.status}`, `${head} · HELD push: git push origin ${branch} exited ${pushed.status}`);
  const gate = sh(node, [gatePath, sha, "land=true"], { cwd: root, env, capture: true });
  const landed = /FLOOR GATE LANDED (\w+)/.exec(gate.stdout);
  if (gate.status !== 0 || !landed) {
    const r = readHeld(gate.stdout, gate.stderr);
    return heldAll(folded, r.step, r.assertion, `${head} · HELD ${r.step}: ${r.assertion}`);
  }
  result.landed = out1(["rev-parse", "HEAD"]) || landed[1];
  for (const h of folded) land(`LANDED ${result.landed.slice(0, 9)} wave ${n}: ${h.name}`, h, { re: h.title });
  return { ...result, line: `${head} · LANDED ${result.landed.slice(0, 9)}` };
}

/** The whole sweep over develop; its verdict lands as ONE verdict-stream entry, a red reported for fix-forward and never reverted. */
export function runSweep({ root, door, onto = "develop", as = "lares-alpha#00001", n, sh = realSh, say = console.log, env = process.env, gatePath = GATE, node = process.execPath } = {}) {
  const r = sh(node, [gatePath, `origin/${onto}`, `whole=${SWEEP_WHOLE}`], { cwd: root, env, capture: true });
  const green = r.status === 0;
  const held = green ? null : readHeld(r.stdout, r.stderr);
  const note = green ? `crest after wave ${n} GREEN` : `crest after wave ${n} RED ${held.step}: ${held.assertion}`;
  door.msg({ stream: as, note: clip(note) });
  const line = green ? `sweep after wave ${n}: GREEN` : `sweep after wave ${n}: RED ${held.step}: ${held.assertion} (fix forward; develop stands)`;
  say(line);
  return { green, line };
}

/** One tick: a wave where a head is due, then the crest sweep where the landings or an emptied inbox call for it. A door refusal stops the tick. */
export function tick(ctx) {
  const { door, as = "lares-alpha#00001", address, crest = 5, say = console.log, lock } = ctx;
  try {
    let floor = floorEntries(door, as);
    const heads = dueHeads(inbox(door, floor, address), floor);
    if (!heads.length) return { ran: false };
    const release = takeLock(lock);
    if (!release) { say("wave: a wave runs (the lock names a live PID); this tick waits"); return { ran: false, locked: true }; }
    try {
      const w = runWave({ ...ctx, heads, floor });
      say(w.line);
      let sweep = null;
      if (w.landed) {
        floor = floorEntries(door, as);
        const emptied = inbox(door, floor, address).length === 0; // held heads stay queued, so they keep the crest waiting for k
        if (landedSinceCrest(floor) >= crest || emptied) sweep = runSweep({ ...ctx, n: w.n });
      }
      return { ran: true, wave: w, sweep };
    } finally { release(); }
  } catch (e) {
    if (!(e instanceof DoorRefusal)) throw e;
    say(`wave: the house door refused; this tick stops: ${e.message}`);
    return { ran: false, refused: e.message };
  }
}

if (process.argv[1] === SELF) {
  let opts;
  try { opts = parseArgs(process.argv.slice(2)); } catch (e) { console.error(`wave: ${e.message}\n${USAGE}`); process.exit(2); }
  const top = realSh("git", ["rev-parse", "--show-toplevel"], { cwd: opts.root || dirname(SELF) });
  if (top.status !== 0) { console.error("wave: no checkout to merge in"); process.exit(2); }
  const root = top.stdout.trim();
  const dirty = realSh("git", ["status", "--porcelain", "--untracked-files=no"], { cwd: root }).stdout.trim();
  if (dirty) { console.error(`wave: ${root} stands dirty; commit or stash first`); process.exit(2); }
  const url = realSh("git", ["remote", "get-url", "origin"], { cwd: root });
  let address;
  try { if (url.status !== 0) throw new Error(`git remote get-url origin: ${url.stderr.trim()}`); address = addressOf(url.stdout, opts.onto); } catch (e) { console.error(`wave: ${e.message}`); process.exit(2); }
  const lock = join(process.env.LAR_ROOT ? join(process.env.LAR_ROOT, "cache", "bench") : tmpdir(), "wave.lock");
  const ctx = { root, door: larCli({ recipe: opts.recipe }), onto: opts.onto, as: opts.as, address, crest: opts.crest, lock };
  if (!opts.cadence) { const t = tick(ctx); process.exit(t.refused || t.wave?.held ? 1 : 0); }
  let stop = false;
  process.on("SIGINT", () => { stop = true; });
  process.on("SIGTERM", () => { stop = true; });
  while (!stop) { tick(ctx); await new Promise((r) => setTimeout(r, opts.cadence * 1000)); }
}
