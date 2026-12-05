#!/usr/bin/env node
// The forge's compose-network hand: accept one bounded launch ask and return the cap's receipt.
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { access, readdir, mkdtemp, mkdir, readFile, rm, stat } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { promisify } from "node:util";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { existsSync, watch } from "node:fs";
import { homedir } from "node:os";
import { run, LAUNCH_CAPS } from "./summon-launch.mjs";

const exec = promisify(execFile);
const HERE = fileURLToPath(new URL(".", import.meta.url));

// Hash the whole branch: slashes never become paths and similarly named branches stay distinct.
export function benchPrefix(branch, root = "/forge/benches") {
  if (typeof branch !== "string" || !/^spirit\/[a-z0-9][a-z0-9._/-]*$/.test(branch) || branch.includes("..") || branch.includes("//") || branch.endsWith("/") || branch.endsWith(".") || branch.includes("@{") || branch.split("/").some((part) => part.endsWith(".lock"))) throw new Error("branch must name a valid spirit/<name> branch");
  return join(root, `bench-${createHash("sha256").update(branch).digest("hex").slice(0, 16)}-`);
}

// The checkout supplies only the remote's address. The address also distinguishes repositories
// with the same basename; neither objects nor refs ever come from the checkout itself.
export async function mirrorPath(checkout = "/checkout", repos = "/lar/library/repos") {
  const origin = (await exec("git", ["-C", checkout, "remote", "get-url", "origin"])).stdout.trim();
  const name = basename(origin.replace(/\/+$/, "")).replace(/\.git$/, "").replace(/[^a-zA-Z0-9._-]/g, "-") || "repo";
  const id = createHash("sha256").update(origin).digest("hex").slice(0, 12);
  return { origin, mirror: join(repos, `${name}-${id}.git`) };
}

async function withMirrorLock(mirror, work) {
  await mkdir(join(mirror, ".."), { recursive: true });
  const lock = `${mirror}.lock`;
  try { await mkdir(lock); } catch (error) {
    if (error.code === "EEXIST") throw new Error(`bench-mirror-busy: ${mirror}; retry after the other mirror operation finishes`);
    throw error;
  }
  try { return await work(); } finally { await rm(lock, { recursive: true, force: true }); }
}

// Decision: the mirror fetches only when a head it cares about moved at the origin (trunk, or the branch a bench will cut or resume).
// Pure over two ref->sha maps; a missing mirror head or a differing sha asks for the fetch.
export function mirrorNeedsFetch(remoteHeads, mirrorHeads) {
  return Object.entries(remoteHeads).some(([ref, sha]) => mirrorHeads[ref] !== sha);
}

// Shore effector: read the origin's heads for the named branches and the mirror's remembered copies.
async function headsMoved(origin, mirror, branches) {
  const want = [...new Set(["develop", ...branches])];
  const remote = {}, local = {};
  const out = (await exec("git", ["ls-remote", origin, ...want.map((b) => `refs/heads/${b}`)])).stdout;
  for (const line of out.trim().split("\n").filter(Boolean)) { const [sha, ref] = line.split(/\s+/); remote[ref.slice("refs/heads/".length)] = sha; }
  for (const b of Object.keys(remote)) {
    try { local[b] = (await exec("git", ["-C", mirror, "rev-parse", "--verify", `refs/remotes/origin/${b}`])).stdout.trim(); } catch { /* no remembered head: moved */ }
  }
  return mirrorNeedsFetch(remote, local);
}

async function refreshLocked(origin, mirror, branches = []) {
  let exists = true;
  try { await stat(mirror); } catch (error) { if (error.code === "ENOENT") exists = false; else throw error; }
  if (!exists) {
    try {
      await exec("git", ["init", "--bare", mirror]);
      await exec("git", ["-C", mirror, "remote", "add", "origin", origin]);
    }
    catch (error) { await rm(mirror, { recursive: true, force: true }); throw error; }
  }
  else if (!await headsMoved(origin, mirror, branches)) return false;
  // Never fetch into refs/heads: live worktrees hold those refs, including divergent local work.
  await exec("git", ["-C", mirror, "fetch", "--prune", "origin", "+refs/heads/*:refs/remotes/origin/*"]);
  return true;
}

// The kairos trigger can call the same refresh without creating a bench.
export async function refreshMirror({ checkout = "/checkout", repos = "/lar/library/repos" } = {}) {
  const { origin, mirror } = await mirrorPath(checkout, repos);
  return withMirrorLock(mirror, async () => { await refreshLocked(origin, mirror); return mirror; });
}

// A fresh bench holds no build, so its own `lares` refuses. Provisioning therefore runs through the forge image's installed
// `lares` (the vessel layer links /app/packages/lares-cli/bin/lares.mjs; this file sits beside it at /app/tools) and the image's
// offline pnpm store and metadata cache; the bench's tools/provision-worktree.mjs then installs and seats the inputs a first build reads.
export function imageLares(env = process.env, here = HERE, exists = existsSync) {
  const named = env.LARES_BIN?.trim();
  if (named) return named;
  const beside = join(here, "..", "packages/lares-cli/bin/lares.mjs");
  return exists(beside) ? beside : "/usr/local/bin/lares";
}
// The pnpm store lives on the bench volume beside the benches (one filesystem, so installs hardlink); provisioning seeds it once from the image's /opt/forge-pnpm-store.
export function provisionInvocation(bench, branch, { env = process.env, here = HERE, exists = existsSync, benches = dirname(bench) } = {}) {
  return {
    args: [join(bench, "tools/bench-run.mjs"), "--holder", `forge-${branch.slice(7).replaceAll("/", "-")}`, "--", process.execPath, join(bench, "tools/provision-worktree.mjs"), "--existing", bench],
    env: { ...env, LARES_BIN: imageLares(env, here, exists), pnpm_config_store_dir: join(benches, ".pnpm-store"), pnpm_config_cache_dir: env.pnpm_config_cache_dir?.trim() || "/opt/forge-pnpm-cache",
      // The build cache sits on the bench volume beside the benches (one filesystem, so a hit hardlinks): a package whose sources did not move builds once for every bench.
      LARES_BUILD_CACHE: env.LARES_BUILD_CACHE?.trim() || join(benches, ".build-cache") },
  };
}

export async function provisionBench(branch, { checkout = "/checkout", repos = "/lar/library/repos", benches = "/forge/benches", provision, from } = {}) {
  const prefix = benchPrefix(branch, benches);
  const { origin, mirror } = await mirrorPath(checkout, repos);
  return withMirrorLock(mirror, async () => {
    await refreshLocked(origin, mirror, [branch, ...(from ? [from] : [])]);
    const list = (await exec("git", ["-C", mirror, "worktree", "list", "--porcelain"])).stdout;
    for (const entry of list.trim().split("\n\n")) {
      const lines = entry.split("\n");
      if (lines.includes(`branch refs/heads/${branch}`)) {
        const held = lines[0].slice(9);
        // A timed-out launcher can leave a completed build linked to this work branch
        // before it writes a seat card. Reuse only that unoccupied, built worktree;
        // a seat card means another instance owns it and must remain exclusive.
        let adopt = false;
        try {
          await access(join(held, "node_modules"));
          await access(join(held, "dist"));
          try { await access(join(held, ".lares", "seat")); }
          catch (error) { if (error.code === "ENOENT") adopt = true; else throw error; }
        } catch (error) { if (error.code !== "ENOENT") throw error; }
        if (adopt) return held;
        throw new Error(`bench-branch-held: ${branch} held by ${held}`);
      }
    }
    const hasRef = async (ref) => {
      try { await exec("git", ["-C", mirror, "show-ref", "--verify", "--quiet", ref]); return true; }
      catch (error) { if (error.code === 1) return false; throw error; }
    };
    const local = await hasRef(`refs/heads/${branch}`);
    const remote = await hasRef(`refs/remotes/origin/${branch}`);
    const bench = await mkdtemp(prefix);
    let added = false;
    try {
      await exec("git", ["-C", mirror, "worktree", "add", ...(local ? [bench, branch] : ["-b", branch, bench, remote ? `refs/remotes/origin/${branch}` : from ? (await hasRef(`refs/heads/${from}`) ? `refs/heads/${from}` : `refs/remotes/origin/${from}`) : "refs/remotes/origin/develop"])]);
      added = true;
      if (provision) await provision(bench);
      else {
        const { args, env } = provisionInvocation(bench, branch);
        await exec(process.execPath, args, { env, maxBuffer: 16 * 1024 * 1024 });
      }
      return bench;
    } catch (error) {
      if (added) await exec("git", ["-C", mirror, "worktree", "remove", "--force", bench]);
      else await rm(bench, { recursive: true, force: true });
      throw error;
    }
  });
}

const cures = {
  trust: "docker compose -f docker-compose.surface.yml up -d --build forge",
  ground: "docker compose -f docker-compose.surface.yml up -d --force-recreate forge",
  door: "docker compose -f docker-compose.surface.yml start lares",
  "launch caps": "docker compose -f docker-compose.surface.yml up -d --build forge",
};
const broken = (relation) => ({ ok: false, code: "forge-relation-broken", relation, cure: cures[relation], message: `forge-relation-broken: ${relation} did not answer; nothing started. After checking the house configuration, repair with: ${cures[relation]}` });

// The read crosses the socket: on failure, test that socket before attributing the failure to the hearth.
async function socketAnswers() {
  const { udsAlive } = await import("../packages/lares-cli/dist/src/local-connector.js");
  return udsAlive();
}
const checks = {
  trust: async ({ signal } = {}) => {
    await access("/etc/ssl/certs/ca-certificates.crt");
    await fetch("https://api.openai.com/", { signal });
    return true;
  },
  ground: async ({ signal } = {}) => {
    if ((await readdir(`${process.env.LAR_ROOT || "/lar"}/hearth`)).length === 0) return false;
    try {
      await exec("lares", ["get=lar:///ha.ka.ba/lares/api/noosphere-boot", "aperture=measure"], { signal });
      return true;
    } catch { return await socketAnswers() ? false : "door"; }
  },
  door: socketAnswers,
  "launch caps": async ({ signal } = {}) => {
    for (const { bin } of Object.values(LAUNCH_CAPS)) await exec(bin, ["--version"], { signal });
    return true;
  },
};

// A probe ends on its own answer or where the asker leaves (`signal`); no span bounds it.
export async function readiness(probes = checks, signal = undefined) {
  for (const relation of Object.keys(cures)) {
    try {
      const result = await probes[relation]({ signal });
      if (result !== true) return broken(result === "door" ? "door" : relation);
    } catch { return broken(relation); }
  }
  return { ok: true };
}

// SOURCE OVER REPORT: a body counts `running` only on evidence it wrote: a line of its own in its log (past the launcher's `== ` marks),
// or a Claude session file under the cwd's project dir that moved at or after the launch. Pure over its readers, so a test starts no body.
export function bodyLine(text) { return String(text ?? "").split("\n").some((line) => line.trim() !== "" && !line.startsWith("== ")); }
export function sessionDirOf(cwd, home = homedir()) { return join(home, ".claude", "projects", cwd.replace(/[^A-Za-z0-9]/g, "-")); }
export async function bodyEvidence({ log, cwd, since }, readers = {}) {
  const read = readers.readLog ?? ((file) => readFile(file, "utf8").catch(() => ""));
  const sessions = readers.sessionMoved ?? (async (dir, at) => {
    try { for (const name of await readdir(dir)) if (name.endsWith(".jsonl") && (await stat(join(dir, name))).mtimeMs >= at) return true; } catch { /* no session dir yet */ }
    return false;
  });
  if (typeof log === "string" && bodyLine(await read(log))) return "log-line";
  if (typeof cwd === "string" && await sessions(sessionDirOf(cwd), since)) return "session-file";
  return null;
}
// THE WITNESS RIDES EVENTS, never a typed span (forge-engine, OneEngineEverywhere). Each read arms a change watch first, reads the
// evidence, then rests on that watch until a file moves; the wait ends on a cause: the body's word (`running`, evidence named),
// the body's end with no word (`spawned`, ended `body-ended`), or the asker leaving (`spawned`, ended `asker-left`).
const EXIT_LINE = /^== body exit /m;
// The body ended where its pid left the process table or its held log carries the launcher's exit line.
export async function bodyEnded({ pid, log }, readers = {}) {
  const alive = readers.alive ?? ((id) => { try { process.kill(id, 0); return true; } catch (error) { return error.code === "EPERM"; } });
  if (!alive(pid)) return true;
  const read = readers.readLog ?? ((file) => readFile(file, "utf8").catch(() => ""));
  return typeof log === "string" && EXIT_LINE.test(await read(log));
}
// The paths whose change can carry new evidence: the log's directory and the session dir (or its nearest standing ancestor).
export function watchedPaths({ log, cwd }, holds = existsSync) {
  const out = [];
  if (typeof log === "string") out.push(dirname(log));
  if (typeof cwd === "string") { let dir = sessionDirOf(cwd); while (!holds(dir) && dirname(dir) !== dir) dir = dirname(dir); out.push(dir); }
  return out;
}
// Arm directory watches; `moved` resolves on the first change in any, `stop` closes them. An absent directory arms nothing.
export function armWatch(paths, signal) {
  const watchers = [];
  let ring;
  const moved = new Promise((resolve) => { ring = resolve; });
  for (const path of paths) { try { watchers.push(watch(path, { persistent: false }, () => ring())); } catch { /* no such directory yet; the next arm reads it */ } }
  const stop = () => { for (const w of watchers) w.close(); ring(); };
  signal?.addEventListener("abort", stop, { once: true });
  return { moved, stop };
}
export async function witnessBody(receipt, cwd, { signal, arm = (paths) => armWatch(paths, signal), evidence = bodyEvidence, ended = bodyEnded, paths = watchedPaths } = {}) {
  if (typeof receipt?.pid !== "number") return receipt;
  const since = Date.now();
  const spawned = (why) => ({ ...receipt, state: "spawned", evidence: null, ended: why });
  for (;;) {
    const bell = arm(paths({ log: receipt.log, cwd }));
    try {
      const found = await evidence({ log: receipt.log, cwd, since });
      if (found !== null) return { ...receipt, state: "running", evidence: found };
      if (signal?.aborted) return spawned("asker-left");
      if (await ended({ pid: receipt.pid, log: receipt.log })) return spawned("body-ended");
      await bell.moved;
      if (signal?.aborted) return spawned("asker-left");
    } finally { bell.stop(); }
  }
}

export async function answer(ask, launch = run, probe = readiness, provision = provisionBench, witness = witnessBody, signal = undefined) {
  const optional = (value) => value === null || typeof value === "string";
  if (!ask || typeof ask !== "object" || typeof ask.cap !== "string" || typeof ask.prompt !== "string" || typeof ask.cwd !== "string" || !optional(ask.model) || !optional(ask.allowedTools) || !optional(ask.log) || !(ask.doorsOnly === undefined || typeof ask.doorsOnly === "boolean") || !(ask.seatCard === undefined || optional(ask.seatCard)) || !(ask.seatCardText === undefined || optional(ask.seatCardText)) || !(ask.branch === undefined || optional(ask.branch))) {
    return { ok: false, code: "launch-ask-malformed", message: "launch-ask-malformed: the forge received no complete launch ask; nothing started." };
  }
  const ready = await probe(undefined, signal);
  if (!ready.ok) return ready;
  let cwd = ask.cwd;
  if (ask.branch != null) {
    try { cwd = await provision(ask.branch); }
    catch (error) { return { ok: false, code: "launch-bench-refused", message: `launch-bench-refused: ${error.message}; nothing started.` }; }
  }
  const args = ["--cap", ask.cap, "--prompt", ask.prompt, "--cwd", cwd, ...(ask.model === null ? [] : ["--model", ask.model]), ...(ask.allowedTools === null ? [] : ["--allowed-tools", ask.allowedTools]), ...(ask.log === null ? [] : ["--log", ask.log]), ...(ask.doorsOnly === true ? ["--doors-only"] : []), ...(ask.seatCard == null ? [] : ["--seat-card", ask.seatCard]), ...(ask.seatCardText == null ? [] : ["--seat-card-text", ask.seatCardText])];
  let receipt;
  await launch(args, { out: (line) => { receipt = JSON.parse(line); } });
  return receipt ? (receipt.ok === true ? await witness(receipt, cwd, { signal }) : receipt) : { ok: false, code: "launch-cap-failed", message: "launch-cap-failed: the cap answered no receipt; whether a process started stands unknown." };
}

// The forge cuts one bench from the library mirror (provisionBench) and answers its forge path: the card seats there before any current launches.
export async function benchAnswer(ask, probe = readiness, provision = provisionBench, signal = undefined) {
  if (!ask || typeof ask !== "object" || typeof ask.branch !== "string") return { ok: false, code: "launch-ask-malformed", message: "launch-ask-malformed: a bench ask names the branch to cut; nothing started." };
  const ready = await probe(undefined, signal);
  if (!ready.ok) return ready;
  try { return { ok: true, bench: await provision(ask.branch) }; }
  catch (error) { return { ok: false, code: "launch-bench-refused", message: `launch-bench-refused: ${error.message}; no bench was cut.` }; }
}

export function handler(req, res) {
  const reply = (status, value) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(value)); };
  if (req.method === "GET" && req.url === "/health") { reply(200, { ok: true }); return; }
  if (req.method !== "POST" || (req.url !== "/launch" && req.url !== "/bench")) { reply(404, { error: "not found" }); return; }
  const cutting = req.url === "/bench";
  let body = "";
  req.setEncoding("utf8");
  req.on("data", (chunk) => { body += chunk; if (body.length > 65536) req.destroy(); });
  req.on("end", async () => {
    let ask;
    try { ask = JSON.parse(body); } catch { reply(400, { ok: false, code: "launch-ask-malformed", message: "launch-ask-malformed: invalid JSON; nothing started." }); return; }
    const left = new AbortController();
    res.on("close", () => { if (!res.writableFinished) left.abort(); });
    try { reply(200, cutting ? await benchAnswer(ask, readiness, provisionBench, left.signal) : await answer(ask, run, readiness, provisionBench, witnessBody, left.signal)); }
    catch { reply(500, { ok: false, code: "launch-cap-failed", message: "launch-cap-failed: the forge lost the receipt; whether a process started stands unknown." }); }
  });
}

// THE GROUND HEALS BY RESTART. A container's bind and volume mounts bind where it starts, and a probe re-dials the ground each time
// it runs, so a ground that stays broken while the vessel's socket answers (the house moved under the forge's mounts) mends only where
// the container starts again. The server reads its own ground; one broken for the whole hold ends the process, and docker's
// `restart: unless-stopped` stands the forge anew on the vessel's current mounts. A silent socket names a vessel down: that resets the hold.
export const GROUND_HOLD_MS = 180_000;
export function groundWatch() {
  let since = null;
  return {
    note(result, at) {
      if (result.ok || result.relation !== "ground") { since = null; return false; }
      since ??= at;
      return at - since >= GROUND_HOLD_MS;
    },
  };
}
export async function watchGround({ probe = readiness, now = Date.now, rest = (ms) => new Promise((r) => setTimeout(r, ms)), leave = (code) => process.exit(code) } = {}) {
  const watch = groundWatch();
  for (;;) {
    if (watch.note(await probe(), now())) { console.error("forge: the ground stayed broken for the whole hold; the forge ends so docker stands it anew"); leave(1); return; }
    await rest(30_000);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === "--healthcheck") {
    const result = await readiness();
    console.log(JSON.stringify(result));
    process.exitCode = result.ok ? 0 : 1;
  } else { createServer(handler).listen(4789, "0.0.0.0"); void watchGround(); }
}
