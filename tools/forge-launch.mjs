#!/usr/bin/env node
// The forge's compose-network hand: accept one bounded launch ask and return the cap's receipt.
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { access, appendFile, readdir,mkdtemp, mkdir, readFile, rm, rename, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { promisify } from "node:util";
import { createHash, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { existsSync, watch } from "node:fs";
import { homedir, hostname } from "node:os";
import { run, LAUNCH_CAPS, WAKE_LINE } from "./summon-launch.mjs";
import { reap, readBench } from "./forge-reap.mjs";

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

// One id per forge process, with the host it runs on: an owner record names pid + boot + host.
const BOOT = `${process.pid}-${randomUUID()}`;
const HOST = hostname();
const STALE_MS = 600_000;
export const ownerRecord = (boot = BOOT, host = HOST, pid = process.pid) => JSON.stringify({ pid, boot, host });
const pidLives = (pid) => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === "EPERM"; } };
/**
 * Does the process an owner record names still hold its act? Same host: the pid answers, and a pid that lives under another
 * boot id counts as dead only once the record aged past STALE_MS (a recycled pid after a container restart). Another host (or
 * pid namespace) cannot be probed: only age past STALE_MS clears it. An unreadable record clears by age alone.
 */
export function ownerLives(raw, ageMs, { boot = BOOT, host = HOST, probe = pidLives } = {}) {
  let rec = null;
  try { rec = JSON.parse(raw); } catch { /* an unreadable record */ }
  if (!rec || typeof rec.pid !== "number") return ageMs <= 30_000;
  if (rec.host !== host) return ageMs <= STALE_MS;
  if (!probe(rec.pid)) return false;
  return rec.boot === boot ? true : ageMs <= STALE_MS;
}
async function ageOf(path) { try { return Date.now() - (await stat(path)).mtimeMs; } catch { return Infinity; } }

// The mirror lock covers one short git act (fetch, ref reads, worktree add or remove), never an install. A peer waits for it
// (polling) rather than refusing at once. A lock whose owner died clears itself; release deletes only a lock this
// acquisition still owns, so a slow holder never removes its successor's lock.
export async function withMirrorLock(mirror, work, { waitMs = 120_000, pollMs = 200, boot = BOOT, host = HOST, probe = pidLives } = {}) {
  await mkdir(join(mirror, ".."), { recursive: true });
  const lock = `${mirror}.lock`;
  const mine = `${ownerRecord(boot, host)}#${Math.random().toString(36).slice(2)}`;
  const deadline = Date.now() + waitMs;
  for (;;) {
    try { await mkdir(lock); await writeFile(join(lock, "owner"), mine); break; }
    catch (error) {
      if (error.code !== "EEXIST") throw error;
      let owner = "";
      try { owner = await readFile(join(lock, "owner"), "utf8"); } catch { /* the holder may still be writing its name */ }
      if (!ownerLives(owner.split("#")[0], await ageOf(lock), { boot, host, probe })) {
        // Re-read just before moving it aside: a successor may have replaced the dead holder's lock meanwhile.
        let again = ""; try { again = await readFile(join(lock, "owner"), "utf8"); } catch { /* gone */ }
        if (again === owner) { const aside = `${lock}.stale-${process.pid}-${randomUUID()}`; try { await rename(lock, aside); await rm(aside, { recursive: true, force: true }); } catch { /* a peer cleared it first */ } }
        continue;
      }
      if (Date.now() >= deadline) throw new Error(`bench-mirror-busy: ${mirror}; another mirror operation held it for ${Math.round(waitMs / 1000)}s. Cure: read \`docker exec lares-surface-forge-1 ps -eo pid,etime,cmd\` for a stuck git, then retry`);
      await new Promise((r) => setTimeout(r, pollMs));
    }
  }
  try { return await work(); }
  finally {
    let now = null; try { now = await readFile(join(lock, "owner"), "utf8"); } catch { /* already gone */ }
    if (now === mine) await rm(lock, { recursive: true, force: true });
  }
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

// The forge reaps its own benches: a sweep at start, each ten minutes, and before each cut. One sweep at a time; a refusal logs and
// leaves every bench standing. `reap` keeps any bench whose seat lives, whose head stands unlanded, or whose tracked files changed.
let sweeping = false;
// A bench this process cut stands claimed until its seat card or a held log appears: the gap between a cut and its seat holds no other record.
const claimed = new Set();
export const claimBench = (bench) => { claimed.add(bench); return bench; };
export const claimHeld = (bench, seat) => { if (seat?.carded) claimed.delete(bench); return claimed.has(bench); };
export async function sweepBenches(doReap = reap, say = (line) => console.log(`forge-reap: ${line}`)) {
  if (sweeping) return false;
  sweeping = true;
  // Each remove and prune takes the mirror's owner-checked lock, so a peer process's cut or merge never meets a half-removed bench.
  try { await doReap({ out: say, held: claimHeld, lock: (repo, work) => repo.endsWith(".git") ? withMirrorLock(repo, work) : work() }); } catch (error) { say(`sweep refused: ${String(error?.message ?? error).replace(/\s+/g, " ")}`); } finally { sweeping = false; }
  return true;
}

const inflight = new Map();
const MARKER = ".forge-owner";
const markOwned = (bench) => writeFile(join(bench, MARKER), ownerRecord());
const unmark = (bench) => rm(join(bench, MARKER), { force: true });
// A bench stays owned from its cut until provisioning ends; the owner's death (not its silence) frees it for adoption.
async function ownedByLiver(bench) {
  const path = join(bench, MARKER);
  let raw; try { raw = await readFile(path, "utf8"); } catch (error) { if (error.code === "ENOENT") return false; throw error; }
  return ownerLives(raw, await ageOf(path));
}
// A built bench adopts only when the install finished (pnpm writes node_modules/.modules.yaml last) and the build output stands.
async function builtIntact(bench) {
  try { await access(join(bench, "node_modules", ".modules.yaml")); await access(join(bench, "dist")); return true; }
  catch (error) { if (error.code === "ENOENT") return false; throw error; }
}
// One bench cut per branch at a time: a retry that lands while the first ask still provisions joins that ask and gets its answer.
export function provisionBench(branch, opts = {}) {
  const key = `${opts.benches ?? "/forge/benches"}\0${branch}`;
  const running = inflight.get(key);
  if (running) return running;
  const made = cutBench(branch, opts).finally(() => inflight.delete(key));
  inflight.set(key, made);
  return made;
}

async function fastForward(mirror, branch, onto = branch) {
  const rev = async (ref) => (await exec("git", ["-C", mirror, "rev-parse", "--verify", ref])).stdout.trim();
  const mine = await rev(`refs/heads/${branch}`), theirs = await rev(`refs/remotes/origin/${onto}`);
  if (mine === theirs) return;
  try { await exec("git", ["-C", mirror, "merge-base", "--is-ancestor", mine, theirs]); }
  catch (error) { if (error.code === 1) return; throw error; }
  await exec("git", ["-C", mirror, "update-ref", `refs/heads/${branch}`, theirs, mine]);
}

async function cutBench(branch, { checkout = "/checkout", repos = "/lar/library/repos", benches = "/forge/benches", provision, from } = {}) {
  const prefix = benchPrefix(branch, benches);
  const { origin, mirror } = await mirrorPath(checkout, repos);
  const run = async (bench) => {
    if (provision) await provision(bench);
    else {
      const { args, env } = provisionInvocation(bench, branch);
      await exec(process.execPath, args, { env, maxBuffer: 16 * 1024 * 1024 });
    }
  };
  // Under the lock: fetch, find a held bench or add a fresh worktree. Provisioning (the install) runs after the lock lifts.
  const cut = await withMirrorLock(mirror, async () => {
    await refreshLocked(origin, mirror, [branch, ...(from ? [from] : [])]);
    const list = (await exec("git", ["-C", mirror, "worktree", "list", "--porcelain"])).stdout;
    for (const entry of list.trim().split("\n\n")) {
      const lines = entry.split("\n");
      if (lines.includes(`branch refs/heads/${branch}`)) {
        const held = lines[0].slice(9);
        // A timed-out launcher can leave a completed build linked to this work branch
        // before it writes a seat card. Reuse only that unoccupied worktree;
        // a seat card means another instance owns it and must remain exclusive.
        let seated = true;
        try { await access(join(held, ".lares", "seat")); }
        catch (error) { if (error.code === "ENOENT") seated = false; else throw error; }
        if (seated) throw new Error(`bench-branch-held: ${branch} held by ${held}; a seat card stands there. Cure: close that seat (\`lares spirit ah <pet> close=true\`) or name another branch`);
        if (await ownedByLiver(held)) throw new Error(`bench-branch-held: ${branch} held by ${held}; another process still provisions it. Cure: wait for it, or retry once it ends`);
        if (!existsSync(join(held, MARKER)) && readBench(held).live) throw new Error(`bench-branch-held: ${branch} held by ${held}; a body still works there. Cure: wait for it to end, or name another branch`);
        const built = await builtIntact(held);
        if (built) return { bench: held, provision: false };
        // A bench this forge cut for the branch (its own prefix) that never finished provisioning, or whose install stands partial, is the retry's own half-made bench: adopt it and finish.
        if (dirname(held) === benches && basename(held).startsWith(basename(prefix))) { await markOwned(held); return { bench: held, provision: true, fresh: false }; }
        throw new Error(`bench-branch-held: ${branch} held by ${held}; it stands unbuilt outside this forge's benches. Cure: \`git -C ${mirror} worktree remove --force ${held}\` once nothing uses it`);
      }
    }
    const hasRef = async (ref) => {
      try { await exec("git", ["-C", mirror, "show-ref", "--verify", "--quiet", ref]); return true; }
      catch (error) { if (error.code === 1) return false; throw error; }
    };
    const local = await hasRef(`refs/heads/${branch}`);
    const remote = await hasRef(`refs/remotes/origin/${branch}`);
    // A resumed bench carries the origin's pushed head where the mirror's own branch stands strictly behind it (a refused cut
    // left it at its base); a branch holding work the origin lacks keeps its own head.
    if (local && remote) await fastForward(mirror, branch);
    // A branch whose every commit landed takes the trunk's head, so a reaped pet's next bench is not born behind.
    if (local && !from) await fastForward(mirror, branch, "develop");
    const bench = await mkdtemp(prefix);
    try {
      await exec("git", ["-C", mirror, "worktree", "add", ...(local ? [bench, branch] : ["-b", branch, bench, remote ? `refs/remotes/origin/${branch}` : from ? (await hasRef(`refs/heads/${from}`) ? `refs/heads/${from}` : `refs/remotes/origin/${from}`) : "refs/remotes/origin/develop"])]);
      await markOwned(bench);
    } catch (error) { await rm(bench, { recursive: true, force: true }); throw error; }
    return { bench, provision: true, fresh: true };
  });
  if (!cut.provision) return cut.bench;
  try { await run(cut.bench); await unmark(cut.bench); }
  catch (error) {
    if (!cut.fresh) await unmark(cut.bench);
    // A fresh bench that failed leaves nothing behind; an adopted half-made one stays for the next retry.
    if (cut.fresh) await withMirrorLock(mirror, () => exec("git", ["-C", mirror, "worktree", "remove", "--force", cut.bench]));
    throw error;
  }
  return cut.bench;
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
// A read the vessel took and has not yet answered proves the mounts reach it: a loaded vessel runs slow, never a pinned ground,
// so the hold never ends a forge whose bodies still work through a busy door.
export const waitExpired = (error) => /stopped waiting after \d+ms/.test(String(error?.stderr ?? error?.message ?? ""));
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
    } catch (error) { return waitExpired(error) || (await socketAnswers() ? false : "door"); }
  },
  door: socketAnswers,
  "launch caps": async ({ signal } = {}) => {
    // PER BODY: each cap's binary answers or not on its own; the relation reads the map, and the forge stands while one body answers.
    const answered = {};
    for (const [cap, { bin }] of Object.entries(LAUNCH_CAPS)) answered[cap] = await exec(bin, ["--version"], { signal }).then(() => true, () => false);
    return answered;
  },
};

// A probe ends on its own answer or where the asker leaves (`signal`); no span bounds it.
// `launch caps` may answer a map of cap -> bool: the relation holds while any body answers, and the map rides the receipt so a seat for a silent body refuses by that body's name.
export async function readiness(probes = checks, signal = undefined) {
  let bodies;
  for (const relation of Object.keys(cures)) {
    try {
      const result = await probes[relation]({ signal });
      if (result !== null && typeof result === "object") {
        bodies = result;
        if (!Object.values(result).some((answered) => answered === true)) return broken(relation);
      } else if (result !== true) return broken(result === "door" ? "door" : relation);
    } catch { return broken(relation); }
  }
  return bodies ? { ok: true, bodies } : { ok: true };
}

// A seat for body X refuses with X's name when X's binary does not answer; the other bodies keep their seats.
export function bodyRefusal(ready, cap) {
  if (ready?.bodies?.[cap] !== false) return null;
  const bin = Object.hasOwn(LAUNCH_CAPS, cap) ? LAUNCH_CAPS[cap].bin : cap;
  return { ok: false, code: "forge-body-broken", cap, message: `forge-body-broken: the ${cap} body (${bin}) did not answer \`${bin} --version\` in the forge; nothing started. Its host binary needs a live bind: docker compose -f docker-compose.surface.yml up -d --force-recreate forge` };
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

// The bench's own record of its body, whichever log takes the stream: the reaper and the next cut read this mark.
async function seatBody(bench, ask, pid) {
  const [, pet, n] = WAKE_LINE.exec(ask.prompt) ?? [];
  if (!pet) return;
  try {
    await mkdir(join(bench, ".lares"), { recursive: true });
    await appendFile(join(bench, ".lares", `body-${pet}-${n}.log`), `== body start ${pet}#${n} cap=${ask.cap} pid=${pid}\n`);
  } catch { /* an unmarked bench stays claimed, so nothing reaps it */ }
}

export async function answer(ask,launch = run, probe = readiness, provision = provisionBench, witness = witnessBody, signal = undefined) {
  const optional = (value) => value === null || typeof value === "string";
  if (!ask || typeof ask !== "object" || typeof ask.cap !== "string" || typeof ask.prompt !== "string" || typeof ask.cwd !== "string" || !optional(ask.model) || !optional(ask.allowedTools) || !optional(ask.log) || !(ask.doorsOnly === undefined || typeof ask.doorsOnly === "boolean") || !(ask.seatCard === undefined || optional(ask.seatCard)) || !(ask.seatCardText === undefined || optional(ask.seatCardText)) || !(ask.branch === undefined || optional(ask.branch))) {
    return { ok: false, code: "launch-ask-malformed", message: "launch-ask-malformed: the forge received no complete launch ask; nothing started." };
  }
  const ready = await probe(undefined, signal);
  if (!ready.ok) return ready;
  const refused = bodyRefusal(ready, ask.cap);
  if (refused) return refused;
  let cwd = ask.cwd;
  if (ask.branch != null) {
    try { cwd = claimBench(await provision(ask.branch)); }
    catch (error) { return { ok: false, code: "launch-bench-refused", message: `launch-bench-refused: ${error.message}; nothing started.` }; }
  }
  const args = ["--cap", ask.cap, "--prompt", ask.prompt, "--cwd", cwd, ...(ask.model === null ? [] : ["--model", ask.model]), ...(ask.allowedTools === null ? [] : ["--allowed-tools", ask.allowedTools]), ...(ask.log === null ? [] : ["--log", ask.log]), ...(ask.doorsOnly === true ? ["--doors-only"] : []), ...(ask.seatCard == null ? [] : ["--seat-card", ask.seatCard]), ...(ask.seatCardText == null ? [] : ["--seat-card-text", ask.seatCardText])];
  let receipt;
  await launch(args, { out: (line) => { receipt = JSON.parse(line); } });
  if (receipt?.ok === true && ask.branch != null) {
    if (typeof receipt.pid === "number") await seatBody(cwd, ask, receipt.pid);
    receipt = { ...receipt, bench: cwd };
  }
  return receipt ? (receipt.ok === true ? await witness(receipt, cwd, { signal }) : receipt) : { ok: false, code: "launch-cap-failed", message: "launch-cap-failed: the cap answered no receipt; whether a process started stands unknown." };
}

// The forge cuts one bench from the library mirror (provisionBench) and answers its forge path: the card seats there before any current launches.
export async function benchAnswer(ask, probe = readiness, provision = provisionBench, signal = undefined) {
  if (!ask || typeof ask !== "object" || typeof ask.branch !== "string") return { ok: false, code: "launch-ask-malformed", message: "launch-ask-malformed: a bench ask names the branch to cut; nothing started." };
  const ready = await probe(undefined, signal);
  if (!ready.ok) return ready;
  try { return { ok: true, bench: claimBench(await provision(ask.branch)) }; }
  catch (error) { return { ok: false, code: "launch-bench-refused", message: `launch-bench-refused: ${error.message}; no bench was cut.` }; }
}

export function handler(req, res) {
  const reply = (status, value) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(value)); };
  if (req.method === "GET" && req.url === "/health") { reply(200, { ok: true }); return; }
  if (req.method !== "POST" || (req.url !== "/launch" && req.url !== "/bench")) { reply(404, { error: "not found" }); return; }
  const cutting = req.url === "/bench";
  sweepBenches();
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
export async function watchGround({ probe = readiness, now = () => performance.now(), rest = (ms) => new Promise((r) => setTimeout(r, ms)), leave = (code) => process.exit(code) } = {}) {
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
  } else {
    createServer(handler).listen(4789, "0.0.0.0");
    setImmediate(() => sweepBenches());
    void watchGround();
    setInterval(() => sweepBenches(), 600_000).unref();
  }
}
