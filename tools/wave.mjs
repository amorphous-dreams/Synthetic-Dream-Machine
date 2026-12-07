#!/usr/bin/env node
/**
 * wave — THE WAVE LOOP, Talos-Sprite played without its name (lar:///ha.ka.ba/lares/docs/pono/the-forge#/talos-sprite; it retires as
 * the forge-guard's house arm moves into the forge wiki): a thin host loop around the git nalu (packages/lararium-mesh/src/git-nalu.ts, the fourth
 * projection-nalu instance). The nalu holds the judgment (waves accumulate, crests coalesce, raises reconcile per repo); this
 * loop only carries the house's records to it and its words back, and answers its vota with the herm's bench hand
 * (tools/bench-hand.mjs, which runs tools/door.mjs once per answer).
 *
 *   node tools/wave.mjs [as=<pet>#<n>] [root=<checkout>] [recipe=default] [once=true]
 *   node tools/wave.mjs dry=true      read and print what a tick would do (no gate, land, raise or entry)
 *
 * THE HOUSE CARRIES EVERY RECORD; the loop reaches it through the lares CLI alone (the door) and writes no house file. The one host
 * file stays the PID lock.
 *   PREFERENCES  config tiddlers in the daemon-face wiki, each read every tick, each with a default where none stands:
 *                  $:/config/lares/wave/tended        the repository branches the loop tends (a TiddlyWiki list); default the
 *                                                     checkout's origin at develop
 *                  $:/config/lares/wave/cadence       seconds between ticks (default 60); pacing only: the wave gate derives from the nalu's own measured S and λ
 *                  $:/config/lares/wave/raise-window  `HH:MM-HH:MM`, host local time (it may wrap midnight); none names
 *                                                     every hour. Outside it a crest's raise rests owed (raise-held),
 *                                                     and the first tick inside it runs the owed raise
 *                  $:/config/lares/wave/last-good     the revision whose raise last napped (the loop writes it)
 *                  $:/config/lares/wave/crest-owed    yes where landed weight owes a crest; a fresh process resumes it (the nalu
 *                                                     writes it). No count decides a crest: it runs once the engine reads quiet
 *                  $:/config/lares/wave/raise-owed    yes where a raise stands owed; it rests held until the raise window opens
 *   THE STEP-IN IS THE LOCK  each tick takes the kernel flock on the wave lock (`<house>/lock/wave.lock`, the one lock directory the forge binds)
 *                with one try, holds it through the tick and until the loop reads idle (no crest or raise flies outside it), then frees
 *                it. A hand that needs the wave aside takes the SAME lock around its act (`lares rite kukulu` and `lares up` take it
 *                themselves); while it holds it, each tick yields whole and says who holds it, read off the kernel's lock table
 *                (/proc/locks) and the holder's /proc cmdline. The kernel frees the lock the instant its holder ends or dies: no
 *                record, lease or clock decides. One loop at a time rides a second lock beside it (`wave.loop.lock`).
 *   HEADS        a spirit lands `lares msg stream=<pet>#<n> to=<host>/<owner>/<repo>@<branch> about=<branch>@<sha> note=…`;
 *                the loop reads `[lares.inbox[<address>]]` (entries no entry of any stream names in re); a door refusal stops the tick.
 *                From a seated bench the line proves its head first (GateFirstInTheForge) and carries `verdict=<rev>`, which
 *                rides to the nalu and the bench hand, so a fresh proof lands without a second gate.
 *   CONTROLS     every peer calls one act, `lares lar:///engine.wave.steers stream=… to=<address> control=<word> [branch=<b>]`,
 *                which lands an entry noted `control <word> [<branch>]`; the loop hands it to the nalu ONCE and answers it (re=) with
 *                what moved; an answer the door refused gets retried on the next tick, never the control. No control and no
 *                preference holds the waves: a hand that needs the wave aside stands a step-in (below), and the wave resumes by itself.
 *   VERDICTS     a lane's verdict lands on the LANE's stream (its queue entry's stream): re= every entry the head's branch carried,
 *                to= its owner, about=<branch>@<sha>, so the lane's hum folds and burns it. A verdict no lane owns (crest, raise,
 *                develop follow) lands as one herm record `lar:///ha.ka.ba/herm/wave/<kind>/<develop sha>`, which the raise aftermath
 *                burns once last-good moves past it. The wave writes nothing under its own `as=` stream.
 *   THE RAISE    one kūkulu per crest, from the open house (HandOffWhileLit: no stop before it): `lares rite kukulu` on the
 *                host with LAR_ROOT unset; ONE RAISE HOLDER: the kūkulu runs inside the tick, which holds the wave lock, so a hand
 *                raise (`lares rite kukulu`, `lares up`) waits on that same lock (packages/lares-cli/src/wave-step-in.ts), and the
 *                wave's own kūkulu, a descendant of the lock's holder, takes nothing. Then THE NAP READ ("did the spirit nap?", TheSpiritNaps): the contact walk (`lares lar:///engine.house.answers`) answers ok at every door,
 *                and the raised vessel's own readiness face answers ready at its current container boot. CPU and memory annotate only.
 *                A nap that holds writes the raised revision to last-good. A nap that fails throws the alert and rolls nothing back
 *                (`lares rite kukulu rollback=<last-good>`, or `rollback=true`, the image that ran before, where none rests) and
 *                the raise reads failed: its verdict entry, `raise-failed … ALERT`, names the nap's fault and the restand.
 *                A kūkulu that ends `awaits: hand` keeps its last line and its hand: the verdict reads `raise-awaits-hand` (a hand act, not a failure), and no raise
 *                runs the rite again until the vessel or the pūlama moves.
 *   AFTERMATH    behind the nap read, lay canon, then hum each lane the crest landed; each hum lifts and runs its own rite.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { surfaceValue } from "./house-canon.mjs";
import { answer as benchAnswer, SELF as BENCH_HAND } from "./bench-hand.mjs";
import { isGenerated } from "../packages/lararium-tw5/src/landing-laws.ts";
import { LANDING_FILTER, landingOf, crestLanes } from "../packages/lararium-tw5/dist/otakiage-scope.js";
import { FORGE_BRANCH, stageTitleOf } from "./stage-root.mjs";

const SELF = fileURLToPath(import.meta.url);
const ROOT = join(dirname(SELF), "..");
export const USAGE = "usage: node tools/wave.mjs [as=<pet>#<n>] [root=<checkout>] [recipe=default] [once=true] [restart=true] [dry=true]";
export const PREF = "$:/config/lares/wave/";
/** The herm's house-wide verdict records, `<kind>/<stamp>`: a verdict no lane owns (crest, raise, develop follow). A lane's verdict rides the lane's own stream. */
export const HERM_WAVE_VERDICT = "lar:///ha.ka.ba/herm/wave/";
/** The herm's raise rows: the latest kūkulu's words per target branch. */
export const HERM_RAISE = "lar:///ha.ka.ba/herm/floor/raise/";
/** The herm's wave row: the loop's one state line, held or free, as of its latest tick. */
export const HERM_WAVE = "lar:///ha.ka.ba/herm/floor/wave";
/** The herm wiki's slug: its records rest in its working layer, which the place holds (herm-working). */
const HERM_RECIPE = "herm";
/** How many of the kūkulu's last lines its raise row keeps. */
const RAISE_WORDS = 60;
export const DEFAULTS = Object.freeze({ cadence: 60, raiseWindow: "" });
/** The words the step-in burned: they answer refused, naming the step-in, and move nothing. */
const BURNED_CONTROLS = new Set(["hold", "resume"]);
const BURNED_WHY = "a hand that needs the wave aside takes the wave's own lock around its act (lares rite kukulu and lares up take it themselves), and the wave runs again the instant the kernel frees it";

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
/** `{ repo, branch }` an address names. */
export function splitAddress(address) {
  const at = address.lastIndexOf("@");
  if (at <= 0) throw new Error(`${address} reads no <host>/<owner>/<repo>@<branch>`);
  return { repo: address.slice(0, at), branch: address.slice(at + 1) };
}
/** A house-wide verdict's title tail: the develop it speaks about (12 hex), the latest verdict of a kind per develop standing. */
export const developShaOf = (sh, root, branch = "develop") =>
  (sh("git", ["rev-parse", "--short=12", `origin/${branch}`], { cwd: root }).stdout || "").trim() || "unread";
const clip = (text, n = 72) => (text.length <= n ? text : `${text.slice(0, n - 1)}…`);

export function realSh(cmd, args, { cwd, env, capture = true } = {}) {
  const r = spawnSync(cmd, args, { cwd, env: env ?? process.env, encoding: "utf8", maxBuffer: 1 << 28, stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit" });
  return { status: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? (r.error ? String(r.error.message) : "") };
}

/** Spawn the lares CLI with `args`: a LARES_BIN naming a .js/.mjs runs under this node. */
export function laresRun(sh, args, { env = process.env, cwd } = {}) {
  const bin = env.LARES_BIN || "lares";
  return /\.m?js$/.test(bin) ? sh(process.execPath, [bin, ...args], { env, cwd }) : sh(bin, args, { env, cwd });
}

/** The house door refused: the tick stops and names it. */
export class DoorRefusal extends Error {}

/** The door over the lares CLI: `{ msg, get, put }`, each answering `data`, a refusal throwing DoorRefusal. */
export function larCli({ env = process.env, sh = realSh, recipe = "default" } = {}) {
  const bin = env.LARES_BIN || "lares";
  const call = (verb, params) => {
    // A call that names its own recipe (a herm row) keeps it; every other call rides the door's default.
    const argv = [verb, ...Object.entries({ recipe, ...params }).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${v}`), "json=true"];
    const r = bin.endsWith(".mjs") || bin.endsWith(".js") ? sh(process.execPath, [bin, ...argv], { env }) : sh(bin, argv, { env });
    let body;
    try { body = JSON.parse(r.stdout); } catch { const heard = (r.stderr || r.stdout).trim().slice(0, 200);
      throw new DoorRefusal(`lares ${verb}: no JSON answer (exit ${r.status}); ran: ${bin} ${argv.join(" ")}; ${heard || "stdout and stderr stood empty"}`);
    }
    if (r.status !== 0 || body.ok === false) throw new DoorRefusal(`lares ${verb}: ${JSON.stringify(body.error ?? body).slice(0, 300)}`);
    return body.data ?? body;
  };
  return { msg: (p) => call("msg", p), get: (p) => call("get", p), put: (p) => call("put", p), delete: (p) => call("delete", p) };
}

/** Reads the words: `{ as, root, recipe, once }`. Throws a usage fault by name. */
export function parseArgs(argv) {
  const out = { as: "lares-alpha#00001", root: "", recipe: "default", once: false, restart: false, dry: false };
  for (const a of argv) {
    const m = /^([a-z]+)=(.*)$/.exec(a);
    if (!m) throw new Error(`unknown argument ${a}`);
    const [, k, v] = m;
    if (k === "root" || k === "as" || k === "recipe") out[k] = v;
    else if (k === "once" || k === "restart" || k === "dry") out[k] = v === "true";
    else throw new Error(`unknown key ${k}= (takes as=, root=, recipe=, once=, restart=, dry=)`);
  }
  return out;
}

/** The newest mtime (ms) under `dir`, recursively; 0 where none stands. */
function newestMtime(dir) {
  let newest = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    newest = Math.max(newest, e.isDirectory() ? newestMtime(p) : statSync(p).mtimeMs);
  }
  return newest;
}

/** The mesh dist against its source: `fresh`, `stale` (a source file stands newer), or `absent` (no dist). */
export function distStatus({ root }) {
  const mesh = join(root, "packages/lararium-mesh");
  const dist = join(mesh, "dist/git-nalu.js");
  const srcMtimeMs = existsSync(join(mesh, "src")) ? newestMtime(join(mesh, "src")) : 0;
  if (!existsSync(dist)) return { state: "absent", dist, srcMtimeMs, distMtimeMs: 0 };
  const distMtimeMs = statSync(dist).mtimeMs;
  return { state: srcMtimeMs > distMtimeMs ? "stale" : "fresh", dist, srcMtimeMs, distMtimeMs };
}

export const MESH_BUILD = ["pnpm", "--filter", "@lararium/mesh", "build"];

/** The judge never runs stale: a stale or absent dist builds once before import; a failed build refuses, naming the command. */
export function ensureFreshDist({ root, sh = realSh, say = console.log }) {
  const status = distStatus({ root });
  if (status.state === "fresh") return status;
  say(`wave: the mesh dist reads ${status.state}; building (${MESH_BUILD.join(" ")})`);
  const [cmd, ...args] = MESH_BUILD;
  const r = sh(cmd, args, { cwd: root });
  if (r.status !== 0) throw new Error(`the mesh dist reads ${status.state} and its build failed (cure: ${MESH_BUILD.join(" ")}): ${(r.stderr || r.stdout).trim().split("\n").find((l) => l.trim()) ?? ""}`);
  return distStatus({ root });
}

/** A pid reads alive when kill -0 reaches it and it has not ended: a zombie (state Z) awaits its parent's reap and reads dead. */
export const alive = (pid) => {
  try { process.kill(pid, 0); } catch (e) { return e.code === "EPERM"; }
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    return stat.slice(stat.lastIndexOf(")") + 2, stat.lastIndexOf(")") + 3) !== "Z";
  } catch { return true; }
};
export const bootId = () => readFileSync("/proc/sys/kernel/random/boot_id", "utf8").trim();

/** flock holds the inode until its stdin closes, even if this process dies. Never unlink the inode. */
export async function takeLock(file, { as = "lares-alpha#00001", restart = false, signal, boot = bootId() } = {}) {
  mkdirSync(dirname(file), { recursive: true });
  const pause = () => new Promise((resolve) => setTimeout(resolve, 100)); // pace reads, never decide liveness
  let signalled = "";
  while (!signal?.aborted) {
    const holder = JSON.stringify({ pid: process.pid, boot, as });
    const child = spawn("flock", ["-n", file, "sh", "-c", 'printf "%s\\n" "$1" > "$2"; printf "ready\\n"; cat >/dev/null', "wave-lock", holder, file], { stdio: ["pipe", "pipe", "pipe"] });
    const acquired = await new Promise((resolve, reject) => {
      child.once("error", reject);
      child.stdout.once("data", () => resolve(true));
      child.once("exit", () => resolve(false));
    });
    // The record clears while this process holds the flock, so a holder that ends leaves no name behind.
    if (acquired) return async () => { try { writeFileSync(file, ""); } catch { /* the record stays; the flock still frees */ } child.stdin.end(); await new Promise((resolve) => child.once("close", resolve)); };
    let held;
    try { held = JSON.parse(readFileSync(file, "utf8")); } catch { await pause(); continue; }
    const live = Number.isInteger(held.pid) && held.pid > 1 && held.boot === boot && alive(held.pid);
    if (!live) { await pause(); continue; }
    if (!restart) throw new Error(`a wave loop runs already: ${held.as} (pid ${held.pid}, boot ${held.boot}); restart: node tools/wave.mjs as=${as} restart=true`);
    const identity = `${held.boot}:${held.pid}`;
    if (identity !== signalled) {
      try { process.kill(held.pid, "SIGTERM"); } catch (e) { if (e.code !== "ESRCH") throw e; }
      signalled = identity;
    }
    await pause();
  }
  return null;
}

/** One try at the kernel lock: its release where this process took it, null where another holder keeps it. */
export async function tryLock(file, { as = "lares-alpha#00001", boot = bootId() } = {}) {
  mkdirSync(dirname(file), { recursive: true });
  const holder = JSON.stringify({ pid: process.pid, boot, as });
  const child = spawn("flock", ["-n", file, "sh", "-c", 'printf "%s\\n" "$1" > "$2"; printf "ready\\n"; cat >/dev/null', "wave-lock", holder, file], { stdio: ["pipe", "pipe", "pipe"] });
  const acquired = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.stdout.once("data", () => resolve(true));
    child.once("exit", () => resolve(false));
  });
  if (!acquired) return null;
  return async () => { try { writeFileSync(file, ""); } catch { /* the flock still frees */ } child.stdin.end(); await new Promise((resolve) => child.once("close", resolve)); };
}

/**
 * Who holds the lock, read off the kernel's own lock table (/proc/locks matches the file's device and inode) and the holder's
 * /proc cmdline; the `flock` helper that keeps the descriptor names its parent, the process that asked for the lock. Null where
 * no holder stands. The text inside the lock file never answers here: only the kernel's table does.
 */
export function lockHolder(file, { proc = "/proc" } = {}) {
  let st;
  try { st = statSync(file); } catch { return null; }
  const major = Number((BigInt(st.dev) >> 8n) & 0xfffn), minor = Number((BigInt(st.dev) & 0xffn) | ((BigInt(st.dev) >> 12n) & 0xfff00n));
  let table = "";
  try { table = readFileSync(join(proc, "locks"), "utf8"); } catch { return null; }
  const row = table.split("\n").map((l) => l.trim().split(/\s+/)).find((f) => {
    const at = f.findIndex((w) => /^[0-9a-f]+:[0-9a-f]+:\d+$/.test(w));
    if (at < 0 || !f.includes("FLOCK") || f.includes("->")) return false;
    const [ma, mi, ino] = f[at].split(":");
    return Number(ino) === st.ino && parseInt(ma, 16) === major && parseInt(mi, 16) === minor;
  });
  if (!row) return null;
  let pid = Number(row[row.findIndex((w) => /^[0-9a-f]+:[0-9a-f]+:\d+$/.test(w)) - 1]);
  const read = (p, f) => { try { return readFileSync(join(proc, String(p), f), "utf8"); } catch { return ""; } };
  if (read(pid, "comm").trim() === "flock") {
    const stat = read(pid, "stat");
    const up = Number(stat.slice(stat.lastIndexOf(")") + 1).trim().split(/\s+/)[1]);
    if (Number.isInteger(up) && up > 1) pid = up;
  }
  const cmdline = read(pid, "cmdline").split("\0").filter(Boolean).join(" ");
  return { pid, cmdline: clip(cmdline || "cmdline unread", 160) };
}

/** Run the blocking bench hand in its own process group, so shutdown reaches its door and descendants. */
export function interruptibleAnswer(votum, { cwd, signal, hand = BENCH_HAND }) {
  if (signal.aborted) return Promise.reject(new Error("wave stopped"));
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [hand, JSON.stringify(votum)], { cwd, detached: true, stdio: ["ignore", "pipe", "inherit"] });
    let out = "";
    child.stdout.setEncoding("utf8"); child.stdout.on("data", (s) => { out += s; });
    const stop = () => { try { process.kill(-child.pid, "SIGTERM"); } catch (e) { if (e.code !== "ESRCH") throw e; } };
    signal.addEventListener("abort", stop, { once: true });
    child.once("error", reject);
    child.once("close", (code) => {
      signal.removeEventListener("abort", stop);
      if (signal.aborted) return reject(new Error("wave stopped"));
      try { if (code !== 0) throw new Error(`bench hand exited ${code}`); resolve(JSON.parse(out)); } catch (e) { reject(e); }
    });
  });
}

const words = (list) => (list ?? "").match(/\[\[[^\]]*\]\]|\S+/g)?.map((t) => t.replace(/^\[\[|\]\]$/g, "")).filter(Boolean) ?? [];
const FIELDS = "about,stream,note,re,to,verdict";
/** The fields one door answer carries: the record rides under `tiddler` in a stored answer, flat in a bare one. */
const fieldsOf = (answer) => { const { tiddler, fields } = answer ?? {}; return tiddler?.fields ?? fields ?? {}; };
const entryOf = (door, title) => {
  const f = fieldsOf(door.get({ title, fields: FIELDS }));
  return { title, about: f.about ?? "", stream: f.stream ?? "", note: f.note ?? "", re: words(f.re), to: f.to ?? "", ...(f.verdict ? { verdict: f.verdict } : {}) };
};

/** One preference's text, or null where no record stands (a refused read reads as none: the default holds). */
function prefText(door, key) {
  try {
    const f = fieldsOf(door.get({ title: `${PREF}${key}`, fields: "text" }));
    return typeof f.text === "string" && f.text.trim() !== "" ? f.text.trim() : null;
  } catch (e) {
    if (e instanceof DoorRefusal) return null;
    throw e;
  }
}

/** The preferences as they stand now, each defaulted where no record names it. */
export function readPrefs(door, fallbackAddress) {
  const num = (key, dflt, min) => { const n = Number(prefText(door, key)); return Number.isFinite(n) && n >= min ? n : dflt; };
  const tended = words(prefText(door, "tended") ?? "");
  return {
    tended: tended.length ? tended : fallbackAddress ? [fallbackAddress] : [],
    cadence: num("cadence", DEFAULTS.cadence, 1),
    raiseWindow: prefText(door, "raise-window") ?? DEFAULTS.raiseWindow,
    lastGood: prefText(door, "last-good") ?? "",
  };
}

/** The nalu's resumable state as the house holds it (crest-owed, raise-owed), each defaulted where none stands. */
export function readState(door) {
  return {
    crestOwed: /^(yes|true|on)$/i.test(prefText(door, "crest-owed") ?? ""),
    raiseOwed: /^(yes|true|on)$/i.test(prefText(door, "raise-owed") ?? ""),
  };
}

/** Write the nalu's state to the house, so a fresh process resumes the crest and raise the last one owed. */
function writeState(door, state) {
  door.put({ title: `${PREF}crest-owed`, text: state.crestOwed ? "yes" : "no" });
  door.put({ title: `${PREF}raise-owed`, text: state.raiseOwed ? "yes" : "no" });
}

/** True where `at` (a Date, host local time) falls inside the window `HH:MM-HH:MM` (wrapping midnight where the end comes
 *  first); an empty window reads every hour; a malformed one throws naming its shape. */
export function inWindow(window, at = new Date()) {
  const w = String(window ?? "").trim();
  if (w === "") return true;
  const m = /^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/.exec(w);
  if (!m) throw new Error(`raise-window ${w} reads no HH:MM-HH:MM`);
  const [from, to] = [Number(m[1]) * 60 + Number(m[2]), Number(m[3]) * 60 + Number(m[4])];
  const now = at.getHours() * 60 + at.getMinutes();
  return from <= to ? now >= from && now < to : now >= from || now < to;
}

/** One `docker stats` reading's CPU percent and memory bytes, or null where the line reads neither. */
export function parseStat(line) {
  const m = /^\s*([\d.]+)%\s+([\d.]+)\s*([KMGT]?i?B)/.exec(String(line));
  if (!m) return null;
  const unit = { B: 1, KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12 }[m[3]] ?? 1;
  return { cpu: Number(m[1]), mem: Number(m[2]) * unit };
}

/** Read the raised container's own health face, bound to its image revision and current container start.
 * The kūkulu already waits on readiness and breath; a refusal here reports the evidence rather than counting polls. */
export async function readNap({ sh = realSh, env = process.env, root = ROOT, revision } = {}) {
  // THE CONTACT WALK (lar:///engine.house.answers): each door answers once against the raised vessel; a red walk names the door and its code.
  const walk = laresRun(sh, ["lar:///engine.house.answers", "json=true"], { env });
  const walked = walkAnswer(walk.stdout);
  if (walk.status !== 0 || walked?.verdict !== "ok") {
    const red = walked?.red?.length ? walked.red.join(", ") : `the walk exits ${walk.status}: ${(walk.stderr || walk.stdout).trim().split("\n")[0] ?? ""}`;
    return { ok: false, why: `the contact walk reads red at ${red}` };
  }
  if (revision && walked.revision !== revision) return { ok: false, why: `the contact walk reads the vessel image at ${walked.revision ?? "unread"}; expected ${revision}` };
  const ps = sh("docker", ["ps", "-q", "--filter", "label=com.docker.compose.service=lares", "--filter", "status=running"], { env });
  const ids = ps.stdout.trim().split(/\s+/).filter(Boolean);
  if (ps.status !== 0 || ids.length !== 1) return { ok: false, why: "the running vessel container does not read uniquely" };
  const id = ids[0];
  const inspect = () => sh("docker", ["inspect", "--format", '{{.State.Running}}|{{.State.StartedAt}}|{{ index .Config.Labels "org.opencontainers.image.revision" }}', id], { env });
  const before = inspect();
  const [running, started, imageRev] = before.stdout.trim().split("|");
  if (before.status !== 0 || running !== "true" || !started || !revision || imageRev !== revision) return { ok: false, why: `the vessel boot or raised revision does not match (${imageRev || "unread"}; expected ${revision || "unread"})` };
  const probe = 'fetch("http://127.0.0.1:"+(process.env.LARES_HEALTH_PORT||"4321")+"/api/health").then(async r=>{const b=await r.json(); console.log(JSON.stringify({ok:r.ok,status:b.status}));}).catch(e=>{console.error(e.message);process.exitCode=1})';
  const health = sh("docker", ["exec", id, "node", "-e", probe], { env });
  let body;
  try { body = JSON.parse(health.stdout.trim()); } catch { body = null; }
  const after = inspect();
  if (after.status !== 0 || after.stdout.trim() !== before.stdout.trim()) return { ok: false, why: "the vessel boot changed during its readiness read" };
  const stats = sh("docker", ["stats", "--no-stream", "--format", "{{.CPUPerc}} {{.MemUsage}}", id], { env });
  const annotation = stats.status === 0 && parseStat(stats.stdout) ? stats.stdout.trim() : "resource reading unavailable";
  if (health.status !== 0 || body?.ok !== true || body.status !== "ready") return { ok: false, why: `vessel readiness reads ${body?.status ?? "unavailable"}; ${annotation}` };
  return { ok: true, why: `vessel ready at ${id}/${started} for ${revision}; ${annotation}` };
}

/** The contact walk's answer data off its stdout (the last line that parses), or null where none reads. */
function walkAnswer(stdout) {
  for (const line of String(stdout ?? "").trim().split("\n").reverse()) {
    try { const body = JSON.parse(line); if (body?.data && typeof body.data === "object") return body.data; } catch { /* the next line up */ }
  }
  return null;
}

/** The rite's answer JSON off its stdout (the last line that parses), its `data` where one stands; null where none reads. */
function riteAnswer(stdout) {
  for (const line of String(stdout ?? "").trim().split("\n").reverse()) {
    try { const body = JSON.parse(line); return body?.data && typeof body.data === "object" ? body.data : body; } catch { /* the next line up */ }
  }
  return null;
}

/**
 * THE RAISE DOOR: one kūkulu from the open house, then the nap read. A nap that holds writes last-good; a nap that fails
 * throws the alert, which the nalu writes as a raise-failed verdict; the raised image stands (no rollback).
 */
export function makeRaiser({ door, root, branch = "develop", sh = realSh, nap = readNap, env = process.env, say = console.log, mark = () => {} }) {
  const hostEnv = () => { const e = { ...env }; delete e.LAR_ROOT; return e; };
  // the wave's own kūkulu descends from this pid, so the one-raise-holder hold lets it through by ancestry
  const kukulu = (words = []) => laresRun(sh, ["rite", "kukulu", ...words], { env: hostEnv(), cwd: root });
  // THE HAND'S WAIT: a rite that ended `awaits: hand` keeps its words and the vessel/pūlama reading it stood under; no later raise
  // runs the rite again until that reading moves (the hand act, or a restand, moves it).
  let waiting = null;
  const moveKey = () => {
    const read = (args) => { const r = sh("docker", args, { env: hostEnv() }); return r.status === 0 ? r.stdout.trim() : "unread"; };
    const vessel = read(["ps", "-q", "--filter", "label=com.docker.compose.service=lares", "--filter", "status=running"]);
    const started = vessel === "unread" || vessel === "" ? "none" : read(["inspect", "--format", "{{.State.StartedAt}}", vessel.split(/\s+/)[0]]);
    const pulama = read(["ps", "-q", "--status", "running", "pulama"]);
    return `${vessel}|${started}|${pulama}`;
  };
  const handFault = (w) => Object.assign(new Error(`the kūkulu awaits hand: ${w.line}${w.hand ? ` (your hand: ${w.hand})` : ""}`), { awaitsHand: true, hand: w.hand });
  const raise = async () => {
    mark(true);
    try {
      if (waiting && moveKey() === waiting.key) throw handFault(waiting);
      waiting = null;
      return await raiseOnce();
    } finally { mark(false); }
  };
  raise.retry = retryAftermath;
  return raise;
  async function retryAftermath() {
    const raw = prefText(door, `aftermath-owed-${branch}`);
    if (!raw) return "";
    const jobs = JSON.parse(raw);
    let layVerdict = "";
    const aftermathSay = (line) => { say(line); if (line.startsWith("canon lay:")) layVerdict = line; };
    try {
      while (jobs.length) {
        const job = jobs[0];
        const failures = crestAftermath({ door, sh, env: hostEnv(), root, ...job, say: aftermathSay });
        if (failures.length) return [layVerdict, ...failures].filter(Boolean).join(" · ");
        if (job.rev) { door.put({ title: `${PREF}last-good`, text: job.rev }); burnOlderVerdicts(door, say); }
        jobs.shift();
        door.put({ title: `${PREF}aftermath-owed-${branch}`, text: jobs.length ? JSON.stringify(jobs) : "" });
      }
      return layVerdict;
    } catch (e) { return `aftermath owed: ${e.message}`; }
  }
  async function raiseOnce() {
    const lastGood = readPrefs(door, "").lastGood;
    // THE PINNED SHA: the raise reads the revision it builds (the checkout's head) once, at its start; the nap and last-good compare against it, never
    // against origin's moving head (a canon push landing mid-raise leaves the next raise owed, and the next tick marks it).
    // The kūkulu builds the checkout's head, so the pin reads HEAD in root: a checkout that lags origin still pins what gets built.
    const rev = sh("git", ["rev-parse", "HEAD"], { cwd: root }).stdout.trim();
    const raised = kukulu();
    const tail = (r) => (r.stderr || r.stdout).trim().split("\n").find((line) => line.trim()) ?? "";
    // THE KŪKULU'S WORDS rest in the herm (one row per target branch, the latest raise), never only in the runner's log.
    const words = [raised.stdout, raised.stderr].filter((t) => t && t.trim()).join("\n").trim().split("\n").slice(-RAISE_WORDS).join("\n");
    // THE DRY-LEI NOTICE the rite names streams through the wave's own voice, ahead of the raise that would run dry.
    for (const line of words.split("\n")) if (/dry-lei notice/.test(line)) say(line.trim());
    const keep = (fields) => hermRow(door, { what: "raise", title: `${HERM_RAISE}${encodeURIComponent(branch)}`, text: words, fields: JSON.stringify({ branch, code: String(raised.status), ...fields }) }, say);
    // THE VERDICT READS THE VESSEL'S IMAGE REVISION, NEVER THE RITE'S EXIT PATH: a rite that exits nonzero after the vessel
    // stands at the pinned revision still reads raised, and a rite that exits 0 over an older image reads red at the nap.
    const answer = raised.status === 0 ? riteAnswer(raised.stdout) : null;
    if (answer?.awaits === "hand") {
      const said = (raised.stderr || "").trim().split("\n").filter((line) => line.trim());
      const line = said.findLast((l) => /your hand:|awaits|owes/.test(l)) ?? said.at(-1) ?? "the rite stopped and named no line";
      waiting = { key: moveKey(), line, hand: typeof answer.hand === "string" ? answer.hand : "" };
      keep({ awaits: "hand" });
      throw handFault(waiting);
    }
    const read = await nap({ sh, env: hostEnv(), root, revision: rev });
    keep({ rev, nap: read.why ?? "" });
    if (raised.status !== 0 && read.ok) say(`the kūkulu exited ${raised.status} (${tail(raised)}); the vessel serves ${rev.slice(0, 12)}`);
    if (raised.status !== 0 && !read.ok) throw new Error(`ALERT the kūkulu exits ${raised.status}: ${tail(raised)}; the spirit did not nap (${read.why}); the raised image stands, last-good stays ${lastGood ? lastGood.slice(0, 12) : "unset"}`);
    if (read.ok) {
      say(`the spirit napped: ${read.why}`);
      const raw = prefText(door, `aftermath-owed-${branch}`);
      const jobs = raw ? JSON.parse(raw) : [];
      jobs.push({ rev, since: jobs.at(-1)?.rev || lastGood });
      door.put({ title: `${PREF}aftermath-owed-${branch}`, text: JSON.stringify(jobs) });
      return await retryAftermath();
    }
    // A missed nap reports and never rolls back (operator, 2026-11-30: the crest reports, never blocks): a vessel still busy
    // after its boot reads hot through its first readings, and a rollback to a stale last-good undoes landed raises.
    throw new Error(`ALERT the spirit did not nap (${read.why}); the raised image stands, last-good stays ${lastGood ? lastGood.slice(0, 12) : "unset"}`);
  }
}

/** The raise aftermath burns every house-wide verdict record standing when it begins: each spoke about a develop the raise now carries.
 * No clock decides the cut (clocks pace and annotate, never decide); a refusal reports and never stops the aftermath. */
function burnOlderVerdicts(door, say) {
  try {
    const titles = door.get({ recipe: HERM_RECIPE, filter: `[prefix[${HERM_WAVE_VERDICT}]]` }).titles ?? [];
    for (const title of titles) door.delete({ recipe: HERM_RECIPE, title });
  } catch (e) { say(`herm: the old verdict records could not burn (${e.message})`); }
}

/** Lay the raised checkout's canon, let each landed lane's hum lift, then burn the crest's lanes by scope. */
export function crestAftermath({ door, sh = realSh, env = process.env, root, rev, since, say = console.log }) {
  const lay = laresRun(sh, ["vessel", "lay", "canon=true", "apply=true", "yes=true"], { env, cwd: root });
  const verdict = (lay.stdout || lay.stderr).trim();
  say(`canon lay: ${verdict || (lay.status === 0 ? "complete" : "no verdict")}`);
  if (lay.status !== 0) return [`canon lay owed: ${verdict || lay.status}`];
  if (!rev) return [];
  const titles = door.get({ filter: LANDING_FILTER }).titles ?? [];
  const rows = new Map();
  const landings = titles.map((title) => { const fields = fieldsOf(door.get({ title })); rows.set(title, fields); return landingOf(title, fields); }).filter(Boolean);
  const joined = crestLanes(landings, rev, since || null).landings;
  const pets = new Set();
  const failures = [];
  for (const landing of joined) {
    if (!words(rows.get(landing.title)?.re).length) failures.push(`hum owed: queue entry for ${landing.branch} (missing)`);
    for (const title of words(rows.get(landing.title)?.re)) {
      const stream = String(fieldsOf(door.get({ title })).stream ?? "");
      const pet = /^([a-z0-9][a-z0-9-]*)(?:#\d+)?$/.exec(stream)?.[1];
      if (pet) pets.add(pet);
      else failures.push(`hum owed: queue entry ${title} (missing-stream)`);
    }
  }
  for (const pet of pets) {
    try {
      const hum = laresRun(sh, ["spirit", "hum", pet, "aperture=arc", "json=true"], { env, cwd: root });
      if (hum.status !== 0) {
        let code = "refused";
        try { const body = JSON.parse(hum.stdout); code = body.error?.code ?? body.code ?? code; } catch { /* no structured code */ }
        failures.push(`hum owed: ${pet} (${code})`);
      }
    } catch (e) { failures.push(`hum owed: ${pet} (${e.code ?? "failed"})`); }
  }
  if (joined.length) burnCrest({ door, sh, env, root, rev, since, say, failures });
  return failures;
}

/**
 * The face wiki's standing in two door reads: the wiki VM counts records and sums text length in one filter row each. The
 * gauge reads `text-chars` (TW5's `length` counts UTF-16 units of the text field), never stored bytes. The door rides the recipe
 * the loop names (`recipe=`, default `default`), which resolves the worn face's wiki.
 */
export function faceWikiStanding(door) {
  const one = (filter) => Number((door.get({ filter }).titles ?? [])[0] ?? NaN);
  const records = one("[all[tiddlers]count[]]");
  const chars = one("[all[tiddlers]get[text]length[]sum[]]");
  if (Number.isNaN(records) || Number.isNaN(chars)) throw new Error("the wiki VM answered no count");
  return { records, chars };
}

/**
 * After the hums, o-takiage burns the crest's own lanes (`scope=crest:<sha> since=<sha>`, the very walk the aftermath joined) and
 * the aftermath says the face wiki's bytes before and after; the herm keeps the verdict. The rite stands no hand gate, so the
 * wave's seat takes it. A refusal joins `failures` and never stops the aftermath; a crest whose hums marked nothing burns nothing.
 */
function burnCrest({ door, sh, env, root, rev, since, say, failures }) {
  const word = `crest:${rev}`;
  const measure = () => { try { return faceWikiStanding(door); } catch (e) { return { why: e.message }; } };
  const show = (s) => (s.why ? `unmeasured (${s.why})` : `${s.chars} text-chars / ${s.records} records`);
  try {
    const before = measure();
    const burn = laresRun(sh, ["spirit", "otakiage", `scope=${word}`, ...(since ? [`since=${since}`] : []), "json=true"], { env, cwd: root });
    let body = {};
    try { body = JSON.parse(burn.stdout); } catch { /* no structured answer */ }
    const code = body.error?.code ?? body.code;
    if (burn.status !== 0 && code === "otakiage-scope-empty") { say(`o-takiage ${word}: nothing marked ash-ready; nothing burned`); return; }
    if (burn.status !== 0) {
      // A burn cut short keeps its ash tag, so the refusal's own words (what burned, the resume command) ride the failure and the herm.
      const words = String(body.error?.message ?? (burn.stderr || burn.stdout)).trim().slice(0, 600);
      failures.push(`o-takiage owed: ${word} (${code ?? "refused"}): ${words}`);
      hermRow(door, { what: "o-takiage verdict", title: `${HERM_WAVE_VERDICT}otakiage/${developShaOf(sh, root)}`, text: `o-takiage ${word} refused (${code ?? "refused"}): ${words}` }, say);
      return;
    }
    const out = body.data ?? body;
    const after = measure();
    const line = `o-takiage ${word}: burned ${(out.burned ?? []).length}; held ${(out.held ?? []).length}; face wiki ${show(before)} -> ${show(after)}`;
    say(line);
    for (const g of out.gauges ?? []) say(`residue ${word}: ${g}`);
    hermRow(door, { what: "o-takiage verdict", title: `${HERM_WAVE_VERDICT}otakiage/${developShaOf(sh, root)}`, text: line }, say);
  } catch (e) { failures.push(`o-takiage owed: ${word} (${e.code ?? e.message})`); }
}

/** The queue: entries addressed to <address> that no entry names in re= (`lares.inbox`); a refusal rides out to the tick. */
export function inbox(door, address) {
  return (door.get({ filter: `[lares.inbox[${address}]]` }).titles ?? []).map((t) => entryOf(door, t));
}

/** A control entry's word and branch, or null where the entry carries no `control <word>` note. */
export function controlOf(e) {
  const m = /^control\s+(\S+)(?:\s+(\S+))?/.exec(e.note);
  return m ? { word: m[1], branch: e.about || m[2] || "" } : null;
}

/** The checkout's whole build (every workspace package but the web glass), the order pnpm's graph holds. */
export const CHECKOUT_BUILD = ["pnpm", "-r", "--filter", "!@lararium/web", "build"];

/** Build the checkout whole; answers null on green, else the refusal words (`checkout-build-red: ...`). */
export function buildCheckout({ root, sh = realSh }) {
  const [cmd, ...args] = CHECKOUT_BUILD;
  const r = sh(cmd, args, { cwd: root });
  if (r.status === 0) return null;
  const line = (r.stderr || r.stdout).trim().split("\n").filter((l) => l.trim()).at(-1) ?? "";
  return `checkout-build-red: ${CHECKOUT_BUILD.join(" ")} exits ${r.status} (cure: run it in ${root}): ${line}`;
}

/** Follow a landed develop without disturbing a dirty or diverged checkout. A fast-forward that moved HEAD builds the whole
 *  checkout before any door call reads its dist; a red build answers `refused: "checkout-build-red"`. */
export function followLanding({ root, sh = realSh }) {
  const git = (args) => sh("git", args, { cwd: root });
  const branch = git(["symbolic-ref", "--quiet", "--short", "HEAD"]);
  if (branch.status !== 0 || branch.stdout.trim() !== "develop") return { reload: false, why: "checkout does not hold develop; fast-forward held" };
  const status = git(["status", "--porcelain", "--untracked-files=normal"]);
  if (status.status !== 0) return { reload: false, why: `checkout status refused: ${status.stderr.trim()}` };
  if (status.stdout.trim()) return { reload: false, why: "checkout dirty; develop fast-forward held" };
  const old = git(["rev-parse", "HEAD"]);
  if (old.status !== 0) return { reload: false, why: `checkout revision refused: ${old.stderr.trim()}` };
  const merge = git(["merge", "--ff-only", "origin/develop"]);
  if (merge.status !== 0) return { reload: false, why: `develop fast-forward refused: ${(merge.stderr || merge.stdout).trim()}` };
  const now = git(["rev-parse", "HEAD"]);
  if (now.status === 0 && now.stdout.trim() !== old.stdout.trim()) {
    const red = buildCheckout({ root, sh });
    if (red) return { reload: false, refused: "checkout-build-red", why: red };
  }
  const diff = git(["diff", "--name-only", old.stdout.trim(), "HEAD"]);
  if (diff.status !== 0) return { reload: true, why: `changed paths unreadable; reload conservatively: ${diff.stderr.trim()}` };
  return { reload: diff.stdout.split("\n").some((p) => p.startsWith("tools/") || p.startsWith("packages/lararium-mesh/")), why: "" };
}

/** Verdict kinds that carry good news; their line rides the note alone when it fits. */
const LEAN_KINDS = new Set(["landed", "crest-green", "raised"]);

/** Keep a searchable lead in note; the complete line rides the entry's text, except a lean line the note already holds whole. */
function streamLine(door, params, line, { lean = false } = {}) {
  if (!params.stream) throw new Error("a stream line rides a lane's stream; a verdict with no lane lands in the herm");
  const note = clip(line.replace(/\s*\n\s*/g, " "), 72);
  const entry = door.msg({ ...params, note });
  if (!(lean && note === line)) door.put({ title: entry.title, text: line });
  return entry;
}

/** One invitation per landed lane/head, separate from the touched graph and every disposal decision. */
export function inviteAftermath(door, head, landing) {
  // A sub-branch spirit/<pet>.<k> belongs to the same Spirit: its aftermath rides the pet name (a stage segment holds no dot).
  const lane = /^spirit\/([a-z0-9][a-z0-9-]{0,79})(?:\.\d+)?$/.exec(head.branch)?.[1];
  if (!lane) return;
  const title = stageTitleOf(`aftermath-invitation/${lane}`);
  const about = `${head.branch}@${head.sha}`;
  // `[[t]]` names t whether or not a tiddler stands there; `is[tiddler]` reads existence.
  const exists = door.get({ filter: `[[${title}]is[tiddler]]` }).titles?.includes(title);
  const current = exists ? door.get({ title }).tiddler : null;
  const same = current?.fields?.about === about;
  if (same && current.fields["aftermath-notice"] === "sent") return;
  if (!same) {
    const fields = { "memory-kind": "working", "aftermath-lane": lane, "aftermath-status": "landed", "aftermath-notice": "owed", about, landing: landing.title, request: stageTitleOf(`aftermath/${lane}`) };
    const receipt = door.put({ title, fields: JSON.stringify(fields), text: `!! Aftermath owed\n* Lane ${lane} landed at ${about}.\n* Read its own residue and touched graph; shared touches grant no burn scope.\n* Keep lifts sourced and pending until the decision ladder grants one accountable yes.\n`, ...(exists ? { base: current?.hash } : { create: true }) });
    if (receipt.decision === "exists" || receipt.decision === "conflict") return;
  }
  // Owed survives an interruption before msg. A crash after msg but before sent may redeliver, never authorize disposal twice.
  streamLine(door, { stream: head.owner, to: head.owner, re: same ? current.fields.landing : landing.title, about: title }, `aftermath owed: ${lane}`);
  const fresh = door.get({ title }).tiddler;
  if (fresh?.fields?.about === about) door.put({ title, base: fresh.hash, fields: JSON.stringify({ "aftermath-notice": "sent" }) });
}

/**
 * One row in the herm, through the record door (`recipe=herm`). The herm keeps the house's working metabolism, so a row
 * replaces its own title and never accumulates; a refusal reports through `say` and never stops the tick.
 */
export function hermRow(door, { what, ...row }, say = console.log) {
  try { door.put({ recipe: HERM_RECIPE, ...row }); }
  catch (e) { say(`herm: the ${what} row could not land (${e instanceof DoorRefusal ? e.message.replace(/^lares put: /, "") : e.message})`); }
}

/** The doors one repository's nalu runs on: vota through the bench hand, verdicts as entries through the msg door. */
export function doorsFor({ door, root, answer = benchAnswer, raise, say = console.log, sh = realSh, branch = "develop", stamp = () => developShaOf(sh, root, branch) }) {
  let raiseReport = "";
  return {
    // The one git fact the nalu's law asks: the target's sha where it already holds `sha`, else undefined (a sha git never fetched reads not contained).
    contained: (sha) => {
      if (sh("git", ["merge-base", "--is-ancestor", sha, `origin/${branch}`], { cwd: root }).status !== 0) return undefined;
      const at = sh("git", ["rev-parse", `origin/${branch}`], { cwd: root });
      return at.status === 0 ? at.stdout.trim() : undefined;
    },
    // The paths a head claims, so the nalu crests heads sharing one in sequence (ClaimsNameTheirFiles): the `touches` field of the
    // head's work record (`work/<slug>` for the branch `spirit/<slug>`) where it names any, else the files the head changes against
    // the target (three-dot: from their merge base). A claim may read a glob; the nalu compares claims by overlap. Build-written
    // files re-render at the door's build and resolve by law, so they share nothing; a refused diff reads unknown.
    touches: (sha, branchName) => {
      const slug = /^spirit\/([a-z0-9][a-z0-9-]*)$/.exec(branchName ?? "")?.[1];
      if (slug !== undefined) {
        let claimed = "";
        try { claimed = String(fieldsOf(door.get({ title: `${FORGE_BRANCH}${slug}` })).touches ?? ""); } catch { /* a record that will not read names nothing */ }
        const paths = claimed.split(/[\s,]+/).map((w) => w.replace(/^\.\//, "")).filter(Boolean);
        if (paths.length > 0) return paths;
      }
      const d = sh("git", ["diff", "--name-only", `origin/${branch}...${sha}`], { cwd: root });
      if (d.status !== 0) return undefined;
      return d.stdout.split("\n").map((l) => l.trim()).filter((p) => p && !isGenerated(p));
    },
    offer: async (votum) => answer(votum, { cwd: root }),
    verdict: (v) => {
      const h = v.head;
      const line = `${v.kind} ${h ? h.branch : v.branch}: ${v.note}${v.kind === "raised" && raiseReport ? ` · ${raiseReport}` : ""}`;
      if (v.kind === "raised") raiseReport = "";
      // A lane's verdict rides the lane's own stream (its hum folds and burns it); a verdict no lane owns lands one herm record.
      let entry = null;
      if (h) entry = streamLine(door, { stream: h.owner, to: h.owner, re: h.entries.join(" "), about: `${h.branch}@${h.sha}` }, line, { lean: LEAN_KINDS.has(v.kind) });
      else hermRow(door, { what: "verdict", title: `${HERM_WAVE_VERDICT}${v.kind}/${stamp()}`, text: line, fields: JSON.stringify({ kind: v.kind, branch: v.branch }) }, say);
      if (v.kind === "landed" && h) {
        const lane = /^spirit\/([a-z0-9][a-z0-9-]{0,79})$/.exec(h.branch)?.[1];
        if (branch === "develop" && lane && /^[a-f0-9]{40,64}$/.test(h.sha)) {
          const title = stageTitleOf(`lane-head/${lane}`);
          door.put({ title, fields: JSON.stringify({ about: `spirit/${lane}@${h.sha}`, ancestry: "in-develop" }) });
        }
        inviteAftermath(door, h, entry);
      }
      if (v.kind === "crest-red") {
        const alone = /(?:^| · )red alone: (.*)/.exec(v.note)?.[1];
        const steps = /gate refused \(([^)]*)\)/.exec(v.note)?.[1]?.split(", ").filter(Boolean) ?? [];
        const assertions = alone?.split("; ") ?? [];
        const rows = steps.length ? steps.map((step) => assertions.find((a) => a.startsWith(`${step}: `)) ?? step) : assertions.length ? assertions : [v.note];
        door.put({ title: stageTitleOf("state/course"), append: `\n!! Crest reds\n${rows.map((row) => `* ${row}`).join("\n")}\n` });
      }
      say(line);
    },
    raise: async (...args) => { raiseReport = await (raise ?? (async () => { throw new Error("no raise door wired"); }))(...args) ?? ""; },
  };
}

/**
 * THE DRY TICK: read and report what one tick would do, run nothing. No fetch, no gate, no land, no raise, no entry, no record:
 * the target reads as of the checkout's last fetch. The crest lists the heads that bring commits, in inbox order (the order the
 * nalu enqueues them); heads the target already contains answer landed first and join no crest.
 */
export function dryReport({ door, as = "lares-alpha#00001", root, fallback, sh = realSh }) {
  const prefs = readPrefs(door, fallback);
  const addresses = prefs.tended.map((address) => {
    const { branch: target } = splitAddress(address);
    const entries = inbox(door, address);
    const controls = entries.map(controlOf).filter(Boolean).map((c) => (c.branch ? `${c.word} ${c.branch}` : c.word));
    const newest = new Map(); // branch -> newest sha, first sight fixing the order
    for (const e of entries) {
      if (controlOf(e) || !e.about.includes("@")) continue;
      const at = e.about.lastIndexOf("@");
      if (at <= 0) continue;
      newest.set(e.about.slice(0, at), e.about.slice(at + 1));
    }
    const contained = [], crest = [];
    for (const [branch, sha] of newest) {
      const holds = sh("git", ["merge-base", "--is-ancestor", sha, `origin/${target}`], { cwd: root }).status === 0;
      (holds ? contained : crest).push({ branch, sha });
    }
    return { address, inbox: entries.length, controls, contained, crest };
  });
  const dist = distStatus({ root });
  const when = (ms) => (ms ? new Date(ms).toISOString() : "none");
  const text = [
    `wave dry: tended ${prefs.tended.join(" ") || "(none)"}`,
    ...addresses.flatMap((a) => [
      `${a.address}: inbox ${a.inbox}; controls [${a.controls.join(", ")}]`,
      `  already contained (land without a crest): ${a.contained.map((h) => `${h.branch}@${h.sha.slice(0, 12)}`).join(", ") || "none"}`,
      `  the crest would form (${a.crest.length} head${a.crest.length === 1 ? "" : "s"}, in order): ${a.crest.map((h) => `${h.branch}@${h.sha.slice(0, 12)}`).join(" -> ") || "none"}`,
    ]),
    `preferences: cadence ${prefs.cadence}s, raise-window ${prefs.raiseWindow || "every hour"}, last-good ${prefs.lastGood ? prefs.lastGood.slice(0, 12) : "unset"}`,
    `git-nalu dist: ${dist.state}; ${dist.dist} mtime ${when(dist.distMtimeMs)}; newest mesh src ${when(dist.srcMtimeMs)}${dist.state === "fresh" ? "" : `; the live tick builds first (${MESH_BUILD.join(" ")})`}`,
  ].join("\n");
  return { tended: prefs.tended, addresses, prefs, dist, text };
}

/** Read the revision carried by the running vessel; an unreadable label supplies no comparison. */
export function houseRevision({ sh = realSh } = {}) {
  const r = sh("docker", ["inspect", "-f", '{{index .Config.Labels "org.opencontainers.image.revision"}}', "lares-surface-lares-1"]);
  const revision = r.stdout.trim();
  return r.status === 0 && revision && revision !== "<no value>" ? revision : null;
}

/** The loop's state: one nalu per tended address, built on first sight. */
export function makeLoop({ door, as = "lares-alpha#00001", root, GitNalu, answer = benchAnswer, mark = () => {}, raiserFor = (branch) => makeRaiser({ door, root, branch, say, mark }), sh = realSh, say = console.log, now = () => performance.now(), clock = () => new Date(), ready = () => null, readHouseRevision = () => houseRevision({ sh }), gate = async () => ({ release: async () => {} }) }) {
  const nalus = new Map();
  const raisers = new Map();
  let lastState = "";
  /** Each control entry this loop applied, by title, with the line it answered: a control applies once, its answer retries. */
  const applied = new Map(); // the state line the herm row last took: a row lands only where the line moved
  /** THE STATE LINE: one per tick, said and kept on the herm wave row. */
  const stateLine = (held) => {
    const heads = [...nalus.values()].reduce((sum, n) => sum + (n.stats().live ?? 0), 0);
    const line = held ? `wave: yielding: the lock stands held by pid ${held.pid} (${held.cmdline})` : `wave: free, ${heads} head${heads === 1 ? "" : "s"}`;
    say(line);
    if (line !== lastState) { hermRow(door, { what: "wave", title: HERM_WAVE, text: line }, say); lastState = line; }
    return line;
  };
  let stateFault = null; // an onState door fault, held for the tick to name
  const naluFor = async (address) => {
    let n = nalus.get(address);
    if (!n) {
      const { repo, branch } = splitAddress(address);
      // the wave gate derives inside the nalu from what it measures (gate-tuning); the loop hands it the clock that measures
      const raise = raiserFor(branch);
      raisers.set(address, raise);
      n = new GitNalu({ repo, branch, now, state: readState(door), onState: (state) => { try { writeState(door, state); } catch (e) { stateFault = e instanceof Error ? e.message : String(e); say(`wave: onState could not write the nalu state: ${stateFault}`); } }, doors: doorsFor({ door, root, answer, raise, say, sh, branch }) });
      nalus.set(address, n);
    }
    return n;
  };

  /** One tick over every tended address. A door refusal stops the tick and names it. */
  async function tick(fallbackAddress) {
    // THE STEP-IN IS THE LOCK: a hand holding it yields this whole tick; held by the wave, it stays held until the loop reads idle
    const taken = await gate();
    if (taken.held) return { ran: false, yielding: taken.held, state: stateLine(taken.held) };
    try { return await tickHeld(fallbackAddress); }
    finally { try { await idle(); } finally { await taken.release(); } }
  }

  async function tickHeld(fallbackAddress) {
    try {
      const refusal = ready();
      if (refusal) { say(`wave: this tick stops: ${refusal}`); return { ran: false, refused: refusal }; }
      stateFault = null;
      const prefs = readPrefs(door, fallbackAddress);
      const out = [];
      for (const address of prefs.tended) {
        const n = await naluFor(address);
        const owed = await raisers.get(address)?.retry?.();
        if (owed) say(`raised ${splitAddress(address).branch} · ${owed}`);
        // the target as it stands now, so the nalu judges each head against it (a failed fetch leaves the last-fetched target)
        sh("git", ["fetch", "-q", "origin", splitAddress(address).branch], { cwd: root });
        const entries = inbox(door, address);
        const heads = entries.filter((e) => !controlOf(e) && e.about.includes("@"));
        // a queue line's verdict id rides beside its about: the bench hand lands a fresh proof without a second gate
        n.ingest(heads.map((e) => ({ title: e.title, owner: e.stream, about: e.about, ...(e.verdict ? { verdict: e.verdict } : {}) })));
        for (const e of entries) {
          const c = controlOf(e);
          if (!c) continue;
          let line = applied.get(e.title);
          if (line === undefined) {
            try {
              if (BURNED_CONTROLS.has(c.word)) throw new Error(`${c.word} names no wave control; ${BURNED_WHY}`);
              line = await n.control(c.word, { branch: c.branch });
            } catch (err) {
              if (err instanceof DoorRefusal) throw err;
              line = `refused: ${err instanceof Error ? err.message : String(err)}`;
            }
            applied.set(e.title, line);
            say(`${address} ${c.word}: ${line}`);
          }
          // the title stays in `applied` for this process's life: an inbox read that lags the answer never runs it twice
          streamLine(door, { stream: e.stream, to: e.stream, re: e.title }, `${c.word}: ${line}`);
        }
        // THE RAISE WINDOW paces the raise: outside it a crest's raise rests owed; inside it the owed raise runs. The hour
        // read here paces, never decides what lands (no global now).
        let open = true;
        try { open = inWindow(prefs.raiseWindow, clock()); } catch (err) { say(`wave: ${err.message}; the raise rests held (cure: $:/config/lares/wave/raise-window HH:MM-HH:MM)`); open = false; }
        if (open !== !n.holds().raises) await n.control(open ? "release-raise" : "hold-raise");
        // The vessel, not the previous process's preference, tells whether develop still owes a raise.
        if (splitAddress(address).branch === "develop") {
          const vessel = await readHouseRevision();
          const target = sh("git", ["rev-parse", "origin/develop"], { cwd: root });
          const revision = target.status === 0 ? target.stdout.trim() : "";
          if (vessel && revision && vessel !== revision && !n.holds().raiseOwed) await n.control("raise");
        }
        const landed = await n.tick();
        out.push({ address, landed, stats: n.stats() });
      }
      // no crest or raise flies outside the lock: the tick frees it only once every nalu reads idle
      const state = stateLine(null);
      if (stateFault) return { ran: false, refused: `onState: ${stateFault}`, out, state };
      return { ran: true, out, state };
    } catch (e) {
      if (!(e instanceof DoorRefusal)) throw e;
      say(`wave: the house door refused; this tick stops: ${e.message}`);
      return { ran: false, refused: e.message };
    }
  }
  /** Resolve when no nalu holds a crest or raise in flight or owed. */
  async function idle() { await Promise.all([...nalus.values()].map((n) => n.idle())); }
  return { tick, nalus, idle };
}

/**
 * A reload turns the process image, and a crest in flight dies with the image it ran in. So wait on the loop's idle first,
 * then free the lock and exec. A stop signal while it waits leaves the image standing (answers false).
 */
export async function reexecAfterIdle({ loop, release, exec, signal }) {
  const stopped = new Promise((resolve) => { if (signal.aborted) resolve(false); else signal.addEventListener("abort", () => resolve(false), { once: true }); });
  const idled = await Promise.race([loop.idle().then(() => true), stopped]);
  if (!idled || signal.aborted) return false;
  await release();
  exec();
  return true;
}

if (process.argv[1] === SELF) {
  let opts;
  try { opts = parseArgs(process.argv.slice(2)); } catch (e) { console.error(`wave: ${e.message}\n${USAGE}`); process.exit(2); }
  const top = realSh("git", ["rev-parse", "--show-toplevel"], { cwd: opts.root || ROOT });
  if (top.status !== 0) { console.error("wave: no checkout to merge in (cure: root=<checkout>)"); process.exit(2); }
  const root = top.stdout.trim();
  const url = realSh("git", ["remote", "get-url", "origin"], { cwd: root });
  let fallback;
  try { if (url.status !== 0) throw new Error(`git remote get-url origin: ${url.stderr.trim()}`); fallback = addressOf(url.stdout, "develop"); } catch (e) { console.error(`wave: ${e.message}`); process.exit(2); }
  if (opts.dry) {
    const report = dryReport({ door: larCli({ recipe: opts.recipe }), as: opts.as, root, fallback });
    console.log(report.text);
    process.exit(0);
  }
  // THE ONE LOCK DIRECTORY (<house>/lock, packages/lares-cli lockDirOf): the forge binds the host's at /lar/lock, so a forge gate
  // and a host hand hold one wave lock and one floor lock. No temp-dir fallback stands.
  const house = process.env.LAR_ROOT?.trim() || surfaceValue("LARES_HOUSE");
  if (!house) { console.error("wave: no house names the lock directory; set LAR_ROOT or LARES_HOUSE (in ~/.lares/lares-surface.env)"); process.exit(2); }
  const runDir = join(house, "lock");
  mkdirSync(runDir, { recursive: true });
  // the tick's lock, which a hand takes around its act (the step-in); one loop at a time rides the loop lock beside it
  const lockFile = join(runDir, "wave.lock");
  const loopLock = join(runDir, "wave.loop.lock");
  const controller = new AbortController();
  const stop = () => controller.abort();
  process.on("SIGINT", stop); process.on("SIGTERM", stop);
  let release;
  try {
    release = await takeLock(loopLock, { as: opts.as, restart: opts.restart, signal: controller.signal });
    if (!release) process.exitCode = 0;
    else {
      ensureFreshDist({ root });
      const { GitNalu } = await import(pathToFileURL(join(root, "packages/lararium-mesh/dist/git-nalu.js")).href);
      const door = larCli({ recipe: opts.recipe });
      let reload = false;
      let buildRed = null; // the checkout-build-red words while the checkout's dist stands unbuilt
      const answer = async (votum, { cwd }) => {
        const result = await interruptibleAnswer(votum, { cwd, signal: controller.signal });
        if (votum.tier === "small" && (result.green || (result.sha && result.red?.length < votum.heads.length))) {
          const followed = followLanding({ root });
          if (followed.refused) buildRed = followed.why;
          if (followed.why) { try { hermRow(door, { what: "develop-follow", title: `${HERM_WAVE_VERDICT}develop-follow/${developShaOf(realSh, root)}`, text: `develop follow: ${followed.why}`, fields: JSON.stringify({ kind: "develop-follow", branch: "develop" }) }, console.error); } catch (e) { console.error(`wave: develop follow: ${followed.why} (${e.message})`); } }
          reload ||= followed.reload;
        }
        return result;
      };
      // A red build holds the tick; each tick retries the build, and a green one clears the hold (and reloads, the dist having moved).
      const ready = () => {
        if (!buildRed) return null;
        buildRed = buildCheckout({ root });
        if (!buildRed) reload = true;
        return buildRed;
      };
      const gate = async () => {
        const free = await tryLock(lockFile, { as: opts.as });
        return free ? { release: free } : { held: lockHolder(lockFile) ?? { pid: 0, cmdline: "the kernel's lock table names no holder; the next tick tries again" } };
      };
      const loop = makeLoop({ door, as: opts.as, root, GitNalu, answer, ready, gate });
      while (!controller.signal.aborted) {
        await loop.tick(fallback);
        if (reload && !controller.signal.aborted) {
          const gone = release;
          const turned = await reexecAfterIdle({
            loop, signal: controller.signal,
            release: async () => { release = null; await gone(); },
            exec: () => process.execve(process.execPath, [process.execPath, ...process.execArgv, ...process.argv.slice(1)], process.env),
          });
          if (!turned) break;
        }
        if (opts.once || controller.signal.aborted) break;
        const prefs = readPrefs(door, fallback);
        await new Promise((resolve) => {
          const timer = setTimeout(done, prefs.cadence * 1000);
          function done() { clearTimeout(timer); controller.signal.removeEventListener("abort", done); resolve(); }
          controller.signal.addEventListener("abort", done, { once: true });
          if (controller.signal.aborted) done();
        });
      }
    }
  } catch (e) {
    if (!controller.signal.aborted) { console.error(`wave: ${e.message}`); process.exitCode = 1; }
  } finally {
    if (release) await release();
    process.off("SIGINT", stop); process.off("SIGTERM", stop);
  }
}
