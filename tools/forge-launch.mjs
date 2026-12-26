#!/usr/bin/env node
import { waitForHouse } from "../packages/lararium-mesh/src/house-wait.ts";
import { restOnDoor } from "./house-door-rest.mjs";
import { houseExec as exec } from "./house-ask.mjs";
// The forge's hands: read the asks on its one shore, cut benches from the forge realm's mirror, start the caps, reap, and answer by records.
import { wikiTitle } from "../packages/lararium-mesh/src/wiki-title.ts";
import { fork } from "node:child_process";
import { AsyncLocalStorage } from "node:async_hooks";
import { access, appendFile, readdir, mkdtemp, mkdir, readFile, rm, rename, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync, readdirSync, realpathSync, watch } from "node:fs";
import { watchFolders } from "../packages/lararium-node/src/folder-watch.ts";
import { hostname } from "node:os";
import { run, LAUNCH_CAPS, capGround, bearingWord, streamAddressOf, wakeLineOfStream, wakeOfLine } from "./summon-launch.mjs";
import { reap, readBench, defaultSources } from "./forge-reap.mjs";
import { evictUnheld } from "./build-cache.mjs";
import { restingTmp, shedRested } from "./forge-tmp-shed.mjs";
import { STOOD_FIELD, stepLeaves, stoodOf, wakeSteps } from "../packages/lares-cli/.claude-plugin/hooks/lares-hum-core.mjs";
import { processLives, startOf } from "../packages/lararium-mesh/src/owner-lives.ts";
import { talosWalk, walkLine, forgeHands, burnHomeTwin, fold, foldHands, landFields, LANDED_FIELD, benchReadies, pushedReadies, readyInForge, readyingArgsOf, benchesInForge, liftBench, shedLanded, benchInForge, worktreesOf, mirrorsHear, trunkFolds, forgeRuns, containsOver, BENCH_CUT_REF } from "./talos-land.mjs";
import { ciKeeper, tell } from "./talos-ci.mjs";
import { sideKeeper } from "./talos-side.mjs";
import { RUN as CI_RUN, SIDE as SIDE_RUN } from "../packages/lararium-tw5/src/talos-ci.ts";
import { askOf as recordAskOf, isDraft } from "../packages/lararium-tw5/src/vulcan-pass.ts";
import { NODE_FORGE, forgeLayers, forgeRecord, forgeRepoTitle, readForgeEra, readForgeTrunk, readsThroughRestand, repoNameOf, seatOf, standsDown, waitsThroughRestand } from "./forge-config.mjs";
import { READYING_RESTS, READYING_WALKS, seatOfFields, trunkFactTitle } from "../packages/lararium-mesh/src/config-defaults.ts";
import { ownerLives, burnPins, cutPin, pinEnv, pinHeadOf, pinKeeper, pinMoves, supervisedAsks } from "./forge-pin.mjs";
import { vesselNotices } from "./vessel-notices.mjs";

const HERE = fileURLToPath(new URL(".", import.meta.url));

// Hash the whole branch: slashes never become paths and similarly named branches stay distinct.
export function benchPrefix(branch, root = "/forge/benches") {
  if (typeof branch !== "string" || !/^bench\/[a-z0-9][a-z0-9._/-]*$/.test(branch) || branch.includes("..") || branch.includes("//") || branch.endsWith("/") || branch.endsWith(".") || branch.includes("@{") || branch.split("/").some((part) => part.endsWith(".lock"))) throw new Error("branch must name a valid bench/<pet>/<bearing> branch");
  return join(root, `bench-${createHash("sha256").update(branch).digest("hex").slice(0, 16)}-`);
}

// The checkout supplies only the remote's address; neither objects nor refs ever come from the checkout itself. The mirror
// takes its name from what the address MEANS, its repo's name (`<owner>-<repo>.git`, @lararium/mesh config-defaults
// `repoNameOf`), so ownership and origin read clear and every spelling of one repo (ssh, https, with or without `.git`) names one
// mirror; two owners of one repo name keep two. The work door (packages/lares-cli/src/work-door.ts `mirrorNameOf`) spells it the
// same way, and the same name keys the repo's entry in the forge wiki (`$:/config/lares/forge/node/repo/<repo>`).
export function mirrorNameOf(origin) {
  return `${repoNameOf(origin)}.git`;
}
/** The seat an origin's benches take on this forge: the node forge and the origin's repo. */
export const seatOfOrigin = (origin) => ({ forge: NODE_FORGE, repo: repoNameOf(origin) });
export async function mirrorPath(checkout = "/checkout", repos = "/lar/realms/forge/repos") {
  const origin = (await exec("git", ["-C", checkout, "remote", "get-url", "origin"])).stdout.trim();
  return { origin, mirror: join(repos, mirrorNameOf(origin)) };
}

// An owner record names the process that holds an act by the kernel's own words: its pid, the start tick the kernel gave that
// pid (`/proc/<pid>/stat` field 22) and the host (pid namespace) it runs in. NO CLOCK DECIDES: the same pid under the same start
// tick names the same process, so a recycled pid reads dead, and a record naming another host names a forge container already replaced
// (`ownerLives`, tools/forge-pin.mjs).
const HOST = hostname();
export const ownerRecord = (host = HOST, pid = process.pid, start = startOf(pid)) => JSON.stringify({ pid, start, host });
export { ownerLives };

// The mirror lock covers one short git act (fetch, ref reads, worktree add or remove), never an install. A peer waits for it
// while its holder lives and NO CLOCK DECIDES: the wait ends on the holder's release (the lock's own file event) or its death (the
// kernel's word on the owner record, `processLives`), and on nothing else, so a busy mirror never refuses by elapsed time. The
// pace (`paceMs`) only re-reads the kernel's word, since a death raises no event this process can hear. The waiter names its
// holder once (pid, start tick, host), so a wedged wait reads by name. A lock lands whole with its owner (a named dir renamed
// into place), so no reader meets a nameless lock; a lock whose owner died clears itself; release deletes only a lock this
// acquisition still owns, so a slow holder never removes its successor's lock.
//
// THE HOLD NEVER WAITS ON ITSELF (forge-hand.the-hold.never-waits-on-itself): an execve keeps the pid and its start tick, so a lock
// the image before it held reads alive by the kernel's word, and the image after it once waited on its own pid for good. This image
// keeps every lock word it took (`heldHere`): a lock naming this very process (pid, start tick, host) under a word this image never
// took belongs to an image gone, and clears as a dead holder's does. A take nested inside its own hold (the async chain that holds
// the lock, `heldChain`) re-enters rather than waiting; two sibling chains of one image still wait their turn.
//
// THE TURN NAMES ITSELF (forge-hand.the-hold.releases-before-the-re-exec): a sibling chain's wait on a word this image holds passes
// in the image's own time and needs no holder named, so it says `bench-mirror-turn` once per mirror (`turnNamed`) and the
// `bench-mirror-held` line stays for a holder outside this image.
const heldHere = new Set();
const turnNamed = new Set();
const heldChain = new AsyncLocalStorage();
const priorImage = (owner, host) => {
  if (heldHere.has(owner)) return false;
  try { const r = JSON.parse(owner.split("#")[0]); return r.host === host && r.pid === process.pid && r.start != null && String(r.start) === String(startOf(process.pid)); } catch { return false; }
};
export async function withMirrorLock(mirror, work, { paceMs = 1_000, host = HOST, probe = processLives, say = (line) => console.error(line), watchDir = watch } = {}) {
  const lock = `${mirror}.lock`;
  const chain = heldChain.getStore();
  if (chain?.has(lock)) return work();
  await mkdir(join(mirror, ".."), { recursive: true });
  const mine = `${ownerRecord(host)}#${randomUUID()}`;
  let named = null;
  for (;;) {
    const made = await mkdtemp(`${lock}.made-`);
    try { await writeFile(join(made, "owner"), mine); await rename(made, lock); break; }
    catch (error) {
      await rm(made, { recursive: true, force: true });
      if (error.code !== "EEXIST" && error.code !== "ENOTEMPTY") throw error;
      let owner = "";
      try { owner = await readFile(join(lock, "owner"), "utf8"); } catch { /* released between our rename and this read */ continue; }
      if (priorImage(owner, host) || !ownerLives(owner.split("#")[0], { host, probe })) {
        // Re-read just before moving it aside: a successor may have replaced the dead holder's lock meanwhile.
        let again = ""; try { again = await readFile(join(lock, "owner"), "utf8"); } catch { /* gone */ }
        if (again === owner) { const aside = `${lock}.stale-${process.pid}-${randomUUID()}`; try { await rename(lock, aside); await rm(aside, { recursive: true, force: true }); } catch { /* a peer cleared it first */ } }
        continue;
      }
      if (heldHere.has(owner)) {
        if (!turnNamed.has(lock)) { turnNamed.add(lock); say(`bench-mirror-turn: ${mirror} passes between sibling acts of this one forge image (pid ${process.pid}); each waits for the image's own release, named here once`); }
      } else if (named !== owner) { named = owner; say(`bench-mirror-held: ${mirror} waits on its holder (${holderOf(owner)}); it moves once that holder releases the lock or dies, never on a clock`); }
      await lockMoves(lock, { paceMs, watchDir });
    }
  }
  heldHere.add(mine);
  try { return await heldChain.run(new Set([...(chain ?? []), lock]), work); }
  finally {
    heldHere.delete(mine);
    if (heldHere.size === 0) for (const settle of drainWaiters.splice(0)) settle();
    let now = null; try { now = await readFile(join(lock, "owner"), "utf8"); } catch { /* already gone */ }
    // Move the whole lock aside in one rename, then clear it: a successor's lock never lands inside a half-removed one.
    if (now === mine) { const aside = `${lock}.done-${randomUUID()}`; await rename(lock, aside); await rm(aside, { recursive: true, force: true }); }
  }
}

/**
 * The git children this process runs (the kernel's `/proc/<pid>/task/<tid>/children`), a zombie aside: an exited child awaiting
 * its reaper reads as ended.
 */
export function liveGitChildren(pid = process.pid, { read = (path) => readFileSync(path, "utf8"), list = (path) => readdirSync(path) } = {}) {
  const kids = [];
  let tasks = []; try { tasks = list(`/proc/${pid}/task`); } catch { return kids; }
  for (const tid of tasks) {
    let words = ""; try { words = read(`/proc/${pid}/task/${tid}/children`); } catch { continue; }
    for (const child of words.trim().split(/\s+/).filter(Boolean).map(Number)) {
      try {
        const stat = read(`/proc/${child}/stat`);
        const comm = stat.slice(stat.indexOf("(") + 1, stat.lastIndexOf(")")), state = stat.slice(stat.lastIndexOf(")") + 2).split(" ")[0];
        if (state !== "Z" && /^git(-|$)/.test(comm)) kids.push(child);
      } catch { /* the child ended between the list and the read */ }
    }
  }
  return kids;
}

const drainWaiters = [];
/** Read each direct child, including zombies until libuv has reaped them. */
export function childProcesses(pid = process.pid, { read = (path) => readFileSync(path, "utf8"), list = (path) => readdirSync(path) } = {}) {
  const found = new Map();
  let tasks = []; try { tasks = list(`/proc/${pid}/task`); } catch { return []; }
  for (const tid of tasks) {
    let words; try { words = read(`/proc/${pid}/task/${tid}/children`); } catch { continue; }
    for (const child of words.trim().split(/\s+/).filter(Boolean)) {
      try {
        const stat = read(`/proc/${child}/stat`), end = stat.lastIndexOf(")"), fields = stat.slice(end + 2).split(" ");
        let command; try { command = read(`/proc/${child}/cmdline`).replace(/\0/g, " ").trim(); } catch { /* exited */ }
        found.set(Number(child), { pid: Number(child), start: fields[19], command: command || stat.slice(stat.indexOf("(") + 1, end) });
      } catch { /* reaped between reads */ }
    }
  }
  return [...found.values()];
}
const childKey = (child) => `${child.pid}:${child.start}`;
/**
 * THE CHILDREN AN EARLIER IMAGE LEFT. An execve keeps the process and loses every handle, so nothing in this image reaps them: each
 * rests a zombie for the process's whole life, and a drain that waited on one would hold the forge shut. This image never waits on them.
 */
const inherited = new Set(childProcesses().map(childKey));
/**
 * Wait for locks, and for this image's own children that run as the drain begins. A walk's short read that starts later holds nothing:
 * its act ends by itself, the next image reconciles afresh, and a drain that waited on each new one might never end. A child still there on a second look gets named once, and holds the drain: a person ends it, never a count. */
export async function mirrorHoldsDrain({ paceMs = 1_000, children = childProcesses, say = (line) => console.error(line) } = {}) {
  const seen = new Set(), named = new Set(), standing = new Set(children().map(childKey).filter((key) => !inherited.has(key)));
  for (;;) {
    const current = children().filter((child) => standing.has(childKey(child)));
    for (const child of current) {
      const key = childKey(child);
      if (seen.has(key) && !named.has(key)) { named.add(key); say(`forge-drain: the re-exec waits for child pid ${child.pid} command ${JSON.stringify(child.command)}`); }
      seen.add(key);
    }
    if (heldHere.size === 0 && current.length === 0) return;
    // clockless: E — the last lock release wakes the drain; the pace only re-reads the kernel's children.
    await new Promise((resolve) => {
      const done = () => { clearTimeout(pace); const i = drainWaiters.indexOf(done); if (i >= 0) drainWaiters.splice(i, 1); resolve(); };
      // clockless: E — the pace triggers another child observation and decides nothing.
      const pace = setTimeout(done, paceMs); drainWaiters.push(done);
    });
  }
}

/** The holder an owner record names, as a waiter says it: pid, start tick and host, or the raw words where none parse. */
function holderOf(owner) {
  try { const r = JSON.parse(owner.split("#")[0]); return `pid ${r.pid}, start tick ${r.start ?? "unread"}, host ${r.host}`; } catch { return `an owner record mid-write: ${JSON.stringify(owner.slice(0, 80))}`; }
}

/**
 * Settles once the lock may have moved: a file event under its folder naming the lock itself (a release, a successor's rename), the lock
 * already gone, or the pace that re-reads the holder's life. It decides nothing: the caller re-reads the lock and the kernel.
 */
function lockMoves(lock, { paceMs, watchDir }) {
  return new Promise((resolve) => {
    let watcher = null;
    let pace = null;
    const moved = () => { if (pace === null && watcher === null) return; clearTimeout(pace); pace = null; try { watcher?.close(); } catch { /* closed */ } watcher = null; resolve(); };
    // clockless: E — the file event or the lock's release wakes the waiter; the pace only re-reads the lock and the kernel.
    pace = setTimeout(moved, paceMs);
    try {
      // Only the lock's own name wakes the waiter: a peer's `.made-` scratch dir names no move, so two waiters never wake each other.
      watcher = watchDir(dirname(lock), (_event, name) => { if (!name || String(name) === basename(lock)) moved(); });
      watcher.on?.("error", moved);
    } catch { /* no watch over the folder: the pace alone re-reads */ }
    // The lock may have left between the owner read and the watch standing: a read now catches that.
    access(join(lock, "owner")).catch(moved);
  });
}

// Decision: the mirror fetches only when a head it cares about moved at the origin (trunk, or the branch a bench will cut or resume).
// Pure over two ref->sha maps; a missing mirror head or a differing sha asks for the fetch.
export function mirrorNeedsFetch(remoteHeads, mirrorHeads) {
  return Object.entries(remoteHeads).some(([ref, sha]) => mirrorHeads[ref] !== sha);
}

// Shore effector: read the origin's heads for the trunk and the named branches and the mirror's remembered copies.
async function headsMoved(origin, mirror, branches, trunk) {
  const want = [...new Set([trunk, ...branches])];
  const remote = {}, local = {};
  const out = (await exec("git", ["ls-remote", origin, ...want.map((b) => `refs/heads/${b}`)])).stdout;
  for (const line of out.trim().split("\n").filter(Boolean)) { const [sha, ref] = line.split(/\s+/); remote[ref.slice("refs/heads/".length)] = sha; }
  for (const b of Object.keys(remote)) {
    try { local[b] = (await exec("git", ["-C", mirror, "rev-parse", "--verify", `refs/remotes/origin/${b}`])).stdout.trim(); } catch { /* no remembered head: moved */ }
  }
  return mirrorNeedsFetch(remote, local);
}

// The trunk rides every refresh: the caller reads it off the forge wiki's entry for the origin's seat before the lock.
async function refreshLocked(origin, mirror, branches, trunk) {
  let exists = true;
  try { await stat(mirror); } catch (error) { if (error.code === "ENOENT") exists = false; else throw error; }
  if (!exists) {
    try {
      await exec("git", ["init", "--bare", mirror]);
      await exec("git", ["-C", mirror, "remote", "add", "origin", origin]);
    }
    catch (error) { await rm(mirror, { recursive: true, force: true }); throw error; }
  }
  else if (!await headsMoved(origin, mirror, branches, trunk)) return false;
  // Never fetch into refs/heads: live worktrees hold those refs, including divergent local work.
  await exec("git", ["-C", mirror, "fetch", "--prune", "origin", "+refs/heads/*:refs/remotes/origin/*"]);
  return true;
}

/**
 * A BENCH'S TRUNK READ WAITS THROUGH A RESTAND (forge-config.mjs `waitsThroughRestand`), as every other forge reader does: an ask taken
 * while the house raises waits for its wiki, and never lands `launch-bench-refused` for a house that comes back by itself.
 */
export const trunkAcrossRestand = (at, { read = forgeRecord, sleep, say } = {}) => readForgeTrunk(at, readsThroughRestand(read, { who: "the bench cut", ...(sleep ? { sleep } : {}), ...(say ? { say } : {}) }));

// The kairos trigger can call the same refresh without creating a bench. `trunk({ forge, repo })` reads the origin's trunk.
export async function refreshMirror({ checkout = "/checkout", repos = "/lar/realms/forge/repos", trunk = trunkAcrossRestand } = {}) {
  const { origin, mirror } = await mirrorPath(checkout, repos);
  const named = await trunk(seatOfOrigin(origin));
  return withMirrorLock(mirror, async () => { await refreshLocked(origin, mirror, [], named); return mirror; });
}

// A fresh bench holds no build, so its own `lares` refuses. Provisioning therefore runs through the forge image's installed
// `lares` (the vessel layer links /app/packages/lares-cli/bin/lares.mjs; this file sits beside it at /app/tools) and the image's
// pnpm store and metadata cache; the bench's tools/provision-worktree.mjs then installs and seats the inputs a first build reads.
export function imageLares(env = process.env, here = HERE, exists = existsSync) {
  const named = env.LARES_BIN?.trim();
  if (named) return named;
  const beside = join(here, "..", "packages/lares-cli/bin/lares.mjs");
  return exists(beside) ? beside : "/usr/local/bin/lares";
}
// The pnpm store lives on the bench volume beside the benches (one filesystem, so installs hardlink); provisioning seeds it once from the image's /opt/forge-pnpm-store.
export function provisionInvocation(bench, branch, { env = process.env, here = HERE, exists = existsSync, benches = dirname(bench) } = {}) {
  return {
    args: [join(bench, "tools/bench-run.mjs"), "--holder", `forge-${branch.slice("bench/".length).replaceAll("/", "-")}`, "--", process.execPath, join(bench, "tools/provision-worktree.mjs"), "--existing", bench],
    env: { ...env, LARES_BIN: imageLares(env, here, exists), pnpm_config_store_dir: join(benches, ".pnpm-store"), pnpm_config_cache_dir: env.pnpm_config_cache_dir?.trim() || "/opt/forge-pnpm-cache",
      // The build cache sits on the bench volume beside the benches: a package whose sources did not move builds once for every bench, and each hit seats its own copy.
      LARES_BUILD_CACHE: env.LARES_BUILD_CACHE?.trim() || join(benches, ".build-cache") },
  };
}

// The forge reaps its own benches: a sweep on each reconcile the shore wakes (an ask landing, a body ending), never on a timer,
// and never while the door stands absent (doorKeeper's sweep). One sweep at a time; a refusal logs and leaves every bench standing.
// `reap` keeps any bench whose body lives, whose head stands unlanded, or whose tracked files changed. A sweep speaks only the
// lines the last sweep did not: a bench kept for the same reason again says nothing.
let sweeping = false;
let lastSaid = new Set();
// A bench this process cut, or took up again for a second body, stands claimed until a body starts past the ones its logs held at
// the claim: the gap between the claim and that body holds no other record, and an earlier body's log speaks for no new one.
const claimed = new Map();
export const claimBench = (bench) => { claimed.set(bench, readBench(bench).starts); return bench; };
export const claimHeld = (bench, evidence) => { if ((evidence?.starts ?? 0) > (claimed.get(bench) ?? Infinity)) claimed.delete(bench); return claimed.has(bench); };
/**
 * THE BUILD CACHE SHEDS AFTER EACH REAP (kīnā forge-build-cache-never-evicts): inside the forge, the benches and pins that still
 * stand after the reap, and each mirror's trunk head (the ref its forge-wiki trunk names, read off the commit), name the keys
 * the cache keeps (`evictUnheld`); every other entry leaves, and no clock enters the choice. A trunk that will not read keeps
 * every entry. Outside the forge it reads nothing.
 */
export async function shedBuildCache({ env = process.env, say = console.log, sources = defaultSources({ env }), list = (mirror) => exec("git", ["-C", mirror, "worktree", "list", "--porcelain"]).then((r) => r.stdout), trunk = async (mirror) => `refs/remotes/origin/${await readForgeTrunk(await seatOf(mirror))}`, evict = evictUnheld } = {}) {
  if ((env.LARES_FORGE_HOME ?? "").trim() === "") return null;
  const trees = [], heads = [];
  for (const { repo, roots, orphans } of sources) {
    if (!orphans) continue;
    let porcelain;
    try { porcelain = await list(repo); } catch (error) { say(`build-cache: every entry stays (${repo} lists no worktrees: ${String(error?.message ?? error).replace(/\s+/g, " ")})`); return null; }
    try { heads.push({ gitDir: repo, rev: await trunk(repo) }); } catch (error) { say(`build-cache: every entry stays (${repo} names no trunk: ${String(error?.message ?? error).replace(/\s+/g, " ")})`); return null; }
    // Every tree under a root counts, the forge's detached pins too: a pin stands on trunk's head and builds through this cache.
    for (const line of String(porcelain).split("\n")) {
      const bench = line.startsWith("worktree ") ? line.slice("worktree ".length) : null;
      if (bench && roots.some((root) => resolve(bench).startsWith(`${resolve(root)}/`))) trees.push(bench);
    }
  }
  const root = env.LARES_BUILD_CACHE?.trim() || (sources.find((s) => s.orphans)?.roots[0] ? join(sources.find((s) => s.orphans).roots[0], ".build-cache") : null);
  return evict({ root, trees, heads, say });
}
export async function sweepBenches(doReap = reap, say = (line) => console.log(`forge-reap: ${line}`), shed = shedBuildCache) {
  if (sweeping) return false;
  sweeping = true;
  // Each remove and prune takes the mirror's owner-checked lock, so a peer process's cut or merge never meets a half-removed bench.
  const heard = new Set();
  const out = (line) => { heard.add(line); if (!lastSaid.has(line)) say(line); };
  try {
    await doReap({ out, held: claimHeld, lock: (repo, work) => repo.endsWith(".git") ? withMirrorLock(repo, work) : work() });
    await shed({ say: out });
  } catch (error) { out(`sweep refused: ${String(error?.message ?? error).replace(/\s+/g, " ")}`); } finally { lastSaid = heard; sweeping = false; }
  return true;
}

const inflight = new Map();
const MARKER = ".forge-owner";
const markOwned = (bench) => writeFile(join(bench, MARKER), ownerRecord());
const unmark = (bench) => rm(join(bench, MARKER), { force: true });
// A bench stays owned from its cut until provisioning ends; the owner's death (not its silence) frees it for adoption.
async function ownedByLiver(bench) {
  let raw; try { raw = await readFile(join(bench, MARKER), "utf8"); } catch (error) { if (error.code === "ENOENT") return false; throw error; }
  return ownerLives(raw);
}
// A built bench adopts only when the install finished (pnpm writes node_modules/.modules.yaml last) and the CLI's build output stands.
async function builtIntact(bench) {
  try { await access(join(bench, "node_modules", ".modules.yaml")); await access(join(bench, "packages", "lares-cli", "dist")); return true; }
  catch (error) { if (error.code === "ENOENT") return false; throw error; }
}
/** A failed setup's own words: its named refusal (`bench-build-failed: …`) through its last line, else its last lines, the floor's record aside. Pure. */
export function setupWords(error) {
  const lines = String(error?.stderr ?? "").split("\n").filter((line) => line.trim() !== "" && !line.startsWith("floor:"));
  const named = lines.findIndex((line) => /^bench-[a-z]+-failed: /.test(line));
  const said = named < 0 ? lines.slice(-12) : lines.slice(named);
  return said.length > 0 ? said.join("\n") : String(error?.message ?? error);
}
// The red words a bench's last build spoke, until a build of it reads green: the wake's om carries them to the body.
const reds = new Map();
export const benchRed = (bench) => reds.get(bench) ?? null;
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

async function cutBench(branch, { checkout = "/checkout", repos = "/lar/realms/forge/repos", benches = "/forge/benches", provision, from, trunk: trunkOf = trunkAcrossRestand } = {}) {
  const prefix = benchPrefix(branch, benches);
  const { origin, mirror } = await mirrorPath(checkout, repos);
  // THE BENCH'S TRUNK: the forge wiki's entry for the repo the checkout's origin names, read once before the lock.
  const trunk = await trunkOf(seatOfOrigin(origin));
  const run = async (bench) => {
    if (provision) await provision(bench);
    else {
      const { args, env } = provisionInvocation(bench, branch);
      try { await exec(process.execPath, args, { env, maxBuffer: 16 * 1024 * 1024 }); }
      catch (error) { throw new Error(setupWords(error), { cause: error }); }
    }
  };
  // Under the lock: fetch, find a held bench or add a fresh worktree. Provisioning (the install) runs after the lock lifts.
  const cut = await withMirrorLock(mirror, async () => {
    await refreshLocked(origin, mirror, [branch, ...(from ? [from] : [])], trunk);
    // A BEARING FINDS ITS BENCH BY THE NAME THE FORGE GAVE IT: the worktree git lists on the branch, else the one whose directory
    // carries the branch's own hash (`benchPrefix`), whatever its HEAD names now. A body that left its head detached (a checkout,
    // a rebase it never finished) still left its bench, and the next wake takes that bench up with its work in place.
    const trees = (await exec("git", ["-C", mirror, "worktree", "list", "--porcelain"])).stdout.trim().split("\n\n").map((entry) => entry.split("\n"));
    const lines = trees.find((l) => l.includes(`branch refs/heads/${branch}`)) ?? trees.find((l) => dirname(l[0].slice(9)) === benches && basename(l[0].slice(9)).startsWith(basename(prefix)));
    // A BENCH WHOSE DIRECTORY LEFT HOLDS NO BRANCH: git forgets the entry here, and the cut below stands a fresh bench on the
    // branch, which kept every commit.
    const held = lines?.[0].slice(9);
    if (held && !existsSync(held)) await exec("git", ["-C", mirror, "worktree", "prune"]);
    else if (held) {
      // A timed-out launcher can leave a completed build linked to this work branch before its body starts: reuse only that
      // unoccupied worktree. `held` marks a refusal another worker causes.
      const taken = (why) => Object.assign(new Error(`bench-branch-held: ${branch} held by ${held}; ${why}`), { held: true });
      if (await ownedByLiver(held)) throw taken("another process still provisions it. Cure: wait for it, or retry once it ends");
      if (!existsSync(join(held, MARKER)) && readBench(held).live) throw taken("a body still works there. Cure: wait for it to end, or name another branch");
      // A RESTED BENCH TAKES THE NEWER WORDS, as a fresh cut does: origin's head of its branch, then the trunk where every commit
      // landed. Git moves it only forward and only where no unsaved file would be overwritten; a refusal leaves the bench as it stood.
      const own = dirname(held) === benches, head = async () => (await exec("git", ["-C", held, "rev-parse", "HEAD"])).stdout.trim();
      const stood = own ? await head() : null;
      if (own) for (const onto of [branch, ...(from ? [] : [trunk])]) await exec("git", ["-C", held, "merge", "-q", "--ff-only", `refs/remotes/origin/${onto}`]).catch(() => {});
      const moved = own && (await head()) !== stood;
      if (moved) await exec("git", ["-C", held, "update-ref", BENCH_CUT_REF, "HEAD"]);
      const built = !moved && await builtIntact(held);
      // Claimed under the mirror's lock, so no sweep takes it between this read and its body.
      if (built) { reds.delete(held); return { bench: claimBench(held), provision: false }; }
      // A bench this forge cut for the branch (its own prefix) that never finished provisioning, or whose install stands partial, is the retry's own half-made bench: adopt it and finish.
      if (dirname(held) === benches && basename(held).startsWith(basename(prefix))) { await markOwned(held); return { bench: held, provision: true, fresh: false }; }
      throw new Error(`bench-branch-held: ${branch} held by ${held}; it stands unbuilt outside this forge's benches. Cure: \`git -C ${mirror} worktree remove --force ${held}\` once nothing uses it`);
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
    if (local && !from) await fastForward(mirror, branch, trunk);
    const bench = await mkdtemp(prefix);
    try {
      await exec("git", ["-C", mirror, "worktree", "add", ...(local ? [bench, branch] : ["-b", branch, bench, remote ? `refs/remotes/origin/${branch}` : from ? (await hasRef(`refs/heads/${from}`) ? `refs/heads/${from}` : `refs/remotes/origin/${from}`) : `refs/remotes/origin/${trunk}`])]);
      // THE BENCH NAMES ITS CUT (talos-land.mjs `BENCH_CUT_REF`): a body's end reads whether it carries a commit of its own.
      await exec("git", ["-C", bench, "update-ref", BENCH_CUT_REF, "HEAD"]);
      await markOwned(bench);
    } catch (error) { await rm(bench, { recursive: true, force: true }); throw error; }
    return { bench, provision: true, fresh: true };
  });
  if (!cut.provision) return cut.bench;
  try { await run(cut.bench); reds.delete(cut.bench); await unmark(cut.bench); }
  catch (error) {
    // THE BUILD'S COLOUR NEVER REFUSES A WAKE: the forge owes a bench its tree and its install, and the build belongs to the
    // stream. A red one wakes its body with the red's own words on the om (`benchRed`), whoever wrote the red: a body alone
    // merges a trunk its old branch lacks, finishes work no commit holds yet, or cures the trunk itself.
    if (/^bench-build-failed: /.test(error.message)) { reds.set(cut.bench, error.message); await unmark(cut.bench); return cut.bench; }
    if (!cut.fresh) await unmark(cut.bench);
    // A fresh bench that failed leaves nothing behind; an adopted half-made one stays for the next retry. The cleanup never
    // speaks over the failure: where git lists the bench as no worktree, the directory goes and git prunes its entry,
    // and the provisioning error stays the one the caller reads.
    if (cut.fresh) await withMirrorLock(mirror, async () => {
      try { await exec("git", ["-C", mirror, "worktree", "remove", "--force", cut.bench]); }
      catch { await rm(cut.bench, { recursive: true, force: true }); await exec("git", ["-C", mirror, "worktree", "prune"]); }
    });
    throw error;
  }
  return cut.bench;
}

// THE PROBES UNDER THE BREATH (probes.rethink.under-the-breath, 2026-12-16). Each probe once caught a silent failure; the breath now
// catches most of them on the stream itself, so only what the breath cannot see stands here:
// * `trust` BURNED: it fetched https://api.openai.com/ before every wake (Claude ones too), so a vendor blip refused every summons. A
//   body whose network or CA roots fail dies at once, and its end lands `refused` with its own last words (`diedFields`).
// * `ground` and `door` STAND: the forge's own relations to the house (its shore and its door), local, read before a bench is cut.
// * `launch caps` reads each cap's own ground (its binary on PATH, its login file), never spawning it: a cap without ground refuses
//   by name before a bench is cut and installed; a ground that reads true and still fails dies at once, which the breath catches.
const cures = {
  ground: "docker compose -f docker-compose.surface.yml up -d --force-recreate forge-node",
  door: "docker compose -f docker-compose.surface.yml start lares",
  "launch caps": "docker compose -f docker-compose.surface.yml up -d --build forge-node",
};
const broken = (relation) => ({ ok: false, code: "forge-relation-broken", relation, cure: cures[relation], message: `forge-relation-broken: ${relation} did not answer; nothing started. After checking the house configuration, repair with: ${cures[relation]}` });

// The read crosses the socket: on failure, test that socket before attributing the failure to the hearth.
async function socketAnswers() {
  const { udsAlive } = await import("../packages/lares-cli/dist/src/local-connector.js");
  return udsAlive();
}
// A read the vessel took and has not yet answered proves the mounts reach it: a loaded vessel runs slow, never a pinned ground,
// so a busy door never reads as a broken one.
export const waitExpired = (error) => /stopped waiting after \d+ms/.test(String(error?.stderr ?? error?.message ?? ""));
const checks = {
  // The forge binds no hearth (it wears only its own room): the ground reads the forge realm's shore and the door's answer.
  ground: async ({ signal } = {}) => {
    await readdir(SHORE);
    try {
      await exec("lares", ["get=lar:///ha.ka.ba/lares/api/noosphere-boot", "aperture=measure"], { signal });
      return true;
    } catch (error) { return waitExpired(error) || (await socketAnswers() ? false : "door"); }
  },
  door: socketAnswers,
  // PER BODY: each cap's ground reads on its own (true, or the why that names what lacks); the forge stands with or without one.
  "launch caps": async () => Object.fromEntries(Object.keys(LAUNCH_CAPS).map((cap) => [cap, capGround(cap)])),
};

// A probe ends on its own answer or where the asker leaves (`signal`); no span bounds it.
// `launch caps` may answer a map of cap -> true | why: the relation holds with any map, a forge of no hands included, and the map rides the receipt so a wake for a groundless body refuses by that body's name and its why.
// ONE PROBE IN FLIGHT: every ask a shore pass takes shares the house's own probe, so a shore holding many asks dials the ground once,
// never once per ask (28 asks at a boot once spawned 28 `lares get` that filled the forge's memory and starved its health check).
const probing = new WeakMap();
export function readiness(probes = checks, signal = undefined) {
  if (signal !== undefined) return probeOnce(probes, signal);
  let flight = probing.get(probes);
  if (!flight) { flight = probeOnce(probes).finally(() => probing.delete(probes)); probing.set(probes, flight); }
  return flight;
}

async function probeOnce(probes, signal) {
  let bodies;
  for (const relation of Object.keys(cures)) {
    try {
      const result = await probes[relation]({ signal });
      // A bodies map stands the forge whatever it holds: health reads the forge and its door, never a hand (operator ruling
      // 2026-12-18), so a forge with no login or binary stands, and each summons refuses by its own cap's name (`bodyRefusal`).
      if (result !== null && typeof result === "object") bodies = result;
      else if (result !== true) return broken(result === "door" ? "door" : relation);
    } catch { return broken(relation); }
  }
  return bodies ? { ok: true, bodies } : { ok: true };
}

// clockless: P — this pause paces non-door forge work; its caller decides when to continue.
const pause = (ms) => new Promise(resolve => setTimeout(resolve, ms));
/** A socket event wakes the dial; a caller's signal can end the wait. */
export async function waitDoorReturn({ alive = socketAnswers, pace = 1000, sleep, signal, now = () => performance.now() } = {}) {
  let dials = 0;
  // The clock annotates the receipt; it never decides the wait.
  const started = now();
  const returned = await waitForHouse({
    signal,
    probe: async () => { dials++; return await alive().catch(() => false) ? { ready: true, value: true } : { ready: false }; },
    // clockless: P — this fallback paces the socket probe; the socket or caller decides.
    rest: async () => { await (sleep ? sleep(pace, signal) : restOnDoor(pace)); },
  });
  return { returned: returned === true, dials, waitedMs: Math.max(0, now() - started) };
}
/**
 * A probe that rides the door through a restart: where `probe` reads the door broken, it waits for the socket's return
 * (`wait`) and reads once more; the receipt carries `doorWait` either way, and an unreturned door's refusal names its wait.
 */
export function rideDoor(probe = readiness, { wait = waitDoorReturn, say = (line) => console.log(`forge: ${line}`) } = {}) {
  return async (probes, signal) => {
    const ready = await probe(probes, signal);
    if (ready?.ok !== false || ready.relation !== "door") return ready;
    say("the door's socket reads gone (a vessel restarting under a raise?); the wake waits for its return");
    const waited = await wait({ signal });
    const doorWait = { ...waited, seconds: Math.round(waited.waitedMs / 1000) };
    if (!waited.returned) {
      say(`the caller stopped waiting for the door`);
      return { ...ready, doorWait, message: `${ready.message} The caller stopped waiting for the vessel's socket to return.` };
    }
    say(`the door returned after ${doorWait.seconds}s; the wake reads the house again`);
    const again = await probe(probes, signal);
    return { ...again, doorWait };
  };
}
/** The forge's own probe for a wake: readiness, riding the door through a vessel restart. */
export const wakeReadiness = rideDoor(readiness);

// A wake for body X refuses with X's name and why when X holds no ground; the other bodies still wake.
export function bodyRefusal(ready, cap) {
  const ground = ready?.bodies?.[cap];
  if (ground === undefined || ground === true) return null;
  const bin = Object.hasOwn(LAUNCH_CAPS, cap) ? LAUNCH_CAPS[cap].bin : cap;
  const why = typeof ground === "string" ? ground : `\`${bin}\` holds no ground in the forge`;
  return { ok: false, code: "forge-body-broken", cap, message: `forge-body-broken: the ${cap} body holds no ground: ${why}; nothing started. Its host binary and login need a live bind: docker compose -f docker-compose.surface.yml up -d --force-recreate forge-node` };
}

// THE FORGE WAITS ON ITS OWN CHILDREN: a body reads `spawned` once its process stands, and `ended` where the child it spawned exits.
// No clock and no harness's private folder testify; the body's own `om` on its shrine reads as its word.

// The bench's own log of its body: the reaper and the next cut read its start mark. The forge names this log to the launch, which streams the body's words into it and closes it with the exit (a body
// once hummed silent, its stdout on /dev/null). Where the ask names a log of its own, the stream goes there and the forge marks here.
const benchLog = (bench, ask) => {
  const line = wakeOfLine(ask.prompt);
  return line ? join(bench, ".lares", `body-${line.pet}-${bearingWord(line.word)}.log`) : null;
};
async function markBody(bench, ask, pid) {
  const line = wakeOfLine(ask.prompt);
  if (!line || ask.log === null) return;
  try {
    await mkdir(join(bench, ".lares"), { recursive: true });
    await appendFile(benchLog(bench, ask), `== body start ${line.pet}/${line.name} cap=${ask.cap} pid=${pid}\n`);
  } catch { /* an unmarked bench stays claimed, so nothing reaps it */ }
}

/** The cap whose body runs outside the forge: a helper in the caller's own session, on a bench the forge cut. */
export const SEAT_CAP = "seat";

/** One launch ask answered: the readiness, the bench (where a branch rides), the cap's receipt. `exited` hears the child's end, so the forge waits on what it spawned. */
export async function answer(ask, launch = run, probe = readiness, provision = provisionBench, { exited = undefined, signal = undefined } = {}) {
  const optional = (value) => value === null || typeof value === "string";
  if (ask && typeof ask === "object" && ask.prompt === null) return { ok: false, code: "launch-wake-nounless", message: "launch-wake-nounless: the wake names no to and stream of that pet (to=<pet> stream=<shrine>/<stream>), so no line speaks from it; nothing started." };
  if (!ask || typeof ask !== "object" || typeof ask.cap !== "string" || typeof ask.prompt !== "string" || typeof ask.cwd !== "string" || !optional(ask.model) || !optional(ask.log) || !(ask.doorsOnly === undefined || typeof ask.doorsOnly === "boolean") || !(ask.branch === undefined || optional(ask.branch))) {
    return { ok: false, code: "launch-ask-malformed", message: "launch-ask-malformed: the forge received no complete launch ask; nothing started." };
  }
  const ready = await probe(undefined, signal);
  if (!ready.ok) return ready;
  const refused = bodyRefusal(ready, ask.cap);
  if (refused) return refused;
  // ONE BENCH BINDS ONE WORKER ARM: its branch names the arm's own bearing (`bench/<pet>/<t1.t2.t3>`), so a bench another body
  // still works refuses `bench-branch-held` and nothing starts; a second wake on the same pin and bearing answers `standing` upstream.
  // A DOORS-ONLY BODY TAKES NO BENCH: it holds no file tool and a shell narrowed to `lares`, and its harness reads a bench as an untrusted project
  // whose MCP servers it never loads, so a lanai body in a bench holds no door at all. It starts at the forge's home instead,
  // where the house's doors stand in its own config; its log lands there under `.lares/`.
  let cwd = ask.cwd, receipt;
  const branch = ask.doorsOnly === true ? null : (ask.branch ?? null);
  if (branch !== null) {
    try { cwd = claimBench(await provision(branch, {})); }
    catch (error) { return { ok: false, code: "launch-bench-refused", message: `launch-bench-refused: ${error.message}; nothing started.` }; }
  }
  // THE CALLER'S OWN SEAT WORKS THIS BENCH (lar:///ha.ka.ba/course/one-road-for-every-helper): the forge cuts and builds it and starts
  // nothing. The stream holds it from here, its breath at `om` until the helper hums, so the claim leaves with the answer.
  if (ask.cap === SEAT_CAP) return branch === null
    ? { ok: false, code: "launch-bench-unasked", message: "launch-bench-unasked: cap=seat asks a bench alone, and this stream names no branch to cut it on; nothing started." }
    : { ok: true, cap: SEAT_CAP, bench: cwd, branch, ...(benchRed(cwd) ? { red: benchRed(cwd) } : {}) };
  const log = ask.log ?? (branch === null && ask.doorsOnly !== true ? null : benchLog(cwd, ask));
  const args = [`cap=${ask.cap}`, `prompt=${ask.prompt}`, `cwd=${cwd}`, ...(ask.model === null ? [] : [`model=${ask.model}`]), ...(log === null ? [] : [`log=${log}`]), ...(ask.doorsOnly === true ? ["doors-only=true"] : []), ...(ask.breath ? [`breath=${ask.breath}`] : [])];
  await launch(args, { out: (line) => { receipt = JSON.parse(line); }, ...(exited ? { exited } : {}) });
  if (receipt?.ok === false && branch !== null) claimed.delete(cwd); // no body follows a refused launch
  if (receipt?.ok === true && branch !== null) {
    if (typeof receipt.pid === "number") await markBody(cwd, ask, receipt.pid);
    receipt = { ...receipt, bench: cwd, branch, ...(benchRed(cwd) ? { red: benchRed(cwd) } : {}) };
  }
  if (receipt && ready.doorWait) receipt = { ...receipt, doorWait: ready.doorWait };
  return receipt ? receipt : { ok: false, code: "launch-cap-failed", message: "launch-cap-failed: the cap answered no receipt; whether a process started stands unknown." };
}

// ── THE SHORE IS THE DOOR (lar:///ha.ka.ba/memory/forge/forge-reads-one-shore-amended) ──────────────────────────────────────
// The forge opens no port. A summons lands as its stream tiddler in the forge wiki (`<shrine>/<stream>`, the msg fields on it,
// breathing `ask`; lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle); the vessel projects that wiki onto the forge
// realm's shore, the one projection the forge binds; the kernel's file events on the shore wake one reconcile, which reads every
// stream asking the forge's place from the files and answers each by `lares put` ON THE SAME STREAM: `om` (a body breathes) or
// `refused`, then `hum` when a body ends. Events pace, state decides; the answer returns to the forge through the same shore.

/** The recipe the forge wiki answers under: every stream the forge answers rests there. */
export const FORGE_WIKI = "forge";
/** The realm the forge wiki holds: a stream resting here crosses into a body as `lar://forge/…`. */
export const FORGE_REALM = "forge";
/** The forge wiki's projection, as the forge binds it. */
export const SHORE = "/lar/realms/forge/wikis/forge";
/** Where the shrines' streams rest on the shore (each `<pet>/<stream>.tid` beneath). */
export const STREAM_DIR = "ha.ka.ba/shrine/spirit";
/**
 * Where asks rest on the shore: the streams asking a body, and the crest msgs the talos pass sends the land hand, each a stream of
 * Talos's shrine (`shrine/sprite/talos/crest-<key>`, the-forge #/talos-sprite); a stream there that asks nothing reads as no ask.
 * A pushing hand's record rests there too (@lararium/mesh `pushedTitleOf`, tools/push-heard.mjs): it asks nothing, and its move
 * wakes the keeper, whose sweep readies the pushed bench by the heads the mirror holds.
 */
export const ASK_DIRS = [STREAM_DIR, "ha.ka.ba/shrine/sprite/talos"];
/** The place a forge hand stands at: a stream asking it names `place=forge-node`. */
export const FORGE_PLACE = "forge-node";
/** The forge's own home: a stream that names no cwd (kilo's knows no host) starts here, or in the bench the forge cuts. */
export const FORGE_HOME = "/home/forge";

/**
 * THE BENCH A WORKER STREAM TAKES where its record names none (kilo writes no host word): `bench/<pet>/<the stream's bearing>`,
 * the stream's own title naming it (rulings/an-owed-act-is-a-stream-tiddler). Pure.
 */
export const benchBranchOf = (line) => `bench/${line.pet}/${line.word}`;

/** A projected record's fields: the header lines of a `.tid`, up to its first blank line. */
export function tidFields(text) {
  const fields = {};
  for (const line of String(text ?? "").split("\n")) {
    if (line.trim() === "") break;
    const i = line.indexOf(": ");
    if (i > 0) fields[line.slice(0, i)] = line.slice(i + 2);
  }
  return fields;
}
/** The breaths a stream asks a body under: a summons's `ask`, and an owed stream kilo placed (rulings/an-owed-act-is-a-stream-tiddler). */
export const ASKING = ["ask", "owed"];
/**
 * A STREAM ASKING A BODY (the summons IS the stream): a stream tiddler breathing `ask` or `owed` whose msg fields name
 * `subscribable: om` and the place its keeper stands at. The prompt speaks FROM THE STREAM (its title and the realm the keeper
 * hears). Pure.
 */
export function streamAskOf(fields, place = FORGE_PLACE, realm = FORGE_REALM) {
  if (typeof fields?.title !== "string" || fields.title === "" || !ASKING.includes(fields.breath) || fields.subscribable !== "om") return null;
  if ((fields.place || "herm-lanai") !== place) return null;
  const prompt = wakeLineOfStream(fields.title, realm);
  return { title: fields.title, asked: fields.asked || "", kind: "launch", prompt, line: wakeOfLine(prompt) };
}
// A crest's open-ask read, and a word's to a maker, stand in Vulcan's pass (packages/lararium-tw5/src/vulcan-pass.ts); a stream's stands here: the keeper
// speaks its line FROM THE STREAM, never a prompt it carries, and seats its home and bench.
export function askOf(fields) {
  // A parallel draft keeps its target's breath, yet asks nothing (vulcan-pass.ts `isDraft`).
  if (isDraft(fields)) return null;
  const stream = streamAskOf(fields);
  if (stream === null) {
    const open = recordAskOf(fields);
    return open?.kind === "land" || open?.kind === "tell" ? open : null;
  }
  const opt = (key) => ((fields[key] ?? "") === "" ? null : fields[key]);
  const doorsOnly = fields["doors-only"] === "true";
  const thought = fields.kind === "thought";
  return { title: stream.title, asked: stream.asked, kind: "launch", ask: {
    cap: opt("cap") ?? "claude-cli", prompt: stream.prompt, cwd: opt("cwd") ?? FORGE_HOME, model: opt("model"), log: opt("log"),
    branch: opt("branch") ?? (doorsOnly || thought || stream.line === null ? null : benchBranchOf(stream.line)),
    ...(doorsOnly ? { doorsOnly: true } : {}),
  } };
}

/** The fields that answer one ask: the breath, then the body's receipt, or the refusal and why. Pure. */
export function answerFields(open, result) {
  if (result?.ok !== true) return { breath: "refused", refused: String(result?.code ?? "launch-cap-failed"), why: String(result?.message ?? "the forge answered nothing").replace(/\s+/g, " ") };
  return {
    breath: "om", bench: result.bench ?? open.ask.cwd,
    ...(typeof result.branch === "string" ? { branch: result.branch } : {}), ...(typeof result.pid === "number" ? { pid: String(result.pid) } : {}), ...(typeof result.log === "string" ? { log: result.log } : {}),
    // A wake that rode the door through a vessel restart names its wait on the stream.
    ...(typeof result.doorWait?.seconds === "number" ? { "door-waited": `${result.doorWait.seconds}s` } : {}),
    // A body that wakes on a red build reads the red on its own stream.
    ...(typeof result.red === "string" ? { why: `your bench's build stood red and you wake to it; cure it or build past it: ${result.red}`.replace(/\s+/g, " ") } : {}),
  };
}

/** The breath a body's end lands on its stream: it hums, and `exit` names how. Pure. */
export const humFields = (code, signal) => ({ breath: "hum", exit: `code=${code ?? "none"} signal=${signal ?? "none"}` });

/**
 * A BODY THAT DIES WITHOUT ITS RETURN READS REFUSED (probes.rethink.under-the-breath): a body that ends by a failing code or a
 * signal and never handed its words back (its stream names no `returned`) did not carry its stream; its end lands `refused` with
 * its why (the exit, the log's last words) on its own stream, as a launch that never started does, so the asker reads the cause and
 * the stream's residue burns at its next `om` or `hum`. State decides, no clock: a body that returned, or ended clean, hums. Pure.
 */
export const bodyDied = (code, signal, standing) => (signal != null || (code ?? 0) !== 0) && !standing?.returned;
/** What a harness prints when its account's credits run out. */
const POOL_EMPTY = /out of credits|credits_deplet|usage_limit_exceeded/i;
export const diedFields = (code, signal, words = "", log = null) => {
  const empty = POOL_EMPTY.test(words);
  return {
    breath: "refused", refused: empty ? "helper-pool-empty" : "forge-body-died", exit: `code=${code ?? "none"} signal=${signal ?? "none"}`,
    why: `${empty ? "helper-pool-empty: this helper's account has no credits left, so ask again on another model or once it refills;" : "forge-body-died:"} the body ended (exit code=${code ?? "none"} signal=${signal ?? "none"}) and never hummed its words.${log ? ` Its log: ${log}` : ""}${words === "" ? "" : `; the log's last words: ${words}`}`.replace(/\s+/g, " "),
  };
};

/**
 * A BODY THAT ENDS CLEAN AND SILENT READS REFUSED, NEVER HUM: a body that wakes beside a seat listing no tool can exit 0
 * having reached no door, and a `hum` mark there would claim a return no body made. A clean end whose stream names no `returned` and
 * whose wake landed no ah (`wakeSteps`, the hum core's own read: every step standing now stood before the body) took no act: it lands `refused` with `forge-body-silent`
 * and the log's last words, as a died body does. A stream that names no `stood`, or steps nobody read, claims nothing, and hums. Pure.
 */
export const bodySilent = (code, signal, standing, steps = null) => !bodyDied(code, signal, standing) && !standing?.returned && wakeSteps(standing, steps)?.length === 0;
export const silentFields = (code, signal, words = "", log = null) => ({
  breath: "refused", refused: "forge-body-silent", exit: `code=${code ?? "none"} signal=${signal ?? "none"}`,
  why: `forge-body-silent: refused: no door: the body ended (exit code=${code ?? "none"} signal=${signal ?? "none"}) and landed no ah and no return on its stream, so it reached no house door or took no act.${log ? ` Its log: ${log}` : ""}${words === "" ? "" : `; the log's last words: ${words}`}`.replace(/\s+/g, " "),
});

/** The breath a body's end lands on its stream: a died or silent one refuses, any other hums; a missing return keeps the words. */
export const endFields = (code, signal, standing, words = "", log = null, steps = null) => {
  if (bodyDied(code, signal, standing)) return diedFields(code, signal, words, log);
  if (bodySilent(code, signal, standing, steps)) return silentFields(code, signal, words, log);
  return { ...humFields(code, signal), ...(words === "" ? {} : { why: `the body ended (exit code=${code ?? "none"} signal=${signal ?? "none"}) with no return on its stream; its log's last words: ${words}` }) };
};

/**
 * A REFUSAL'S RESIDUE BURNS AT THE NEXT ANSWER (lar:///ha.ka.ba/memory/rulings/every-yang-names-its-yin): a refused answer lays
 * `refused` and `why` on the stream; the asker's re-arm reads them as its `prior` and leaves them. KAIROS: the next breath
 * answer on that stream that moves it on (`om`, `hum`) unsets them in the same put, unless that answer names its own. The launcher's om
 * lays the stream's `wires` before the body starts, so every answer that leaves no body there (`refused`, `hum`) takes them up. Pure.
 */
export const BREATH_RESIDUE = ["refused", "why"];
export const residueUnset = (fields) => [
  ...(fields?.breath === "om" || fields?.breath === "hum" ? BREATH_RESIDUE.filter((key) => !Object.hasOwn(fields, key)) : []),
  ...(fields?.breath === "refused" || fields?.breath === "hum" ? ["wires", STOOD_FIELD] : []),
];
/** The `lares put` args one breath answer takes: its fields, and the residue it burns. Pure. */
export const answerPutArgs = (title, recipe, fields) => {
  const unset = residueUnset(fields);
  return ["put", `title=${wikiTitle(recipe, title)}`, `fields=${JSON.stringify(fields)}`, ...(unset.length > 0 ? [`unset=${unset.join(",")}`] : [])];
};

/** Every `.tid` beneath a shore dir, walked in name order (a stream's path may run deeper than one segment). */
async function tidsUnder(dir) {
  let entries = [];
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return []; }
  const out = [];
  for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await tidsUnder(path));
    else if (entry.isFile() && entry.name.endsWith(".tid")) out.push(path);
  }
  return out;
}
/** Every record the shore holds at the ask places, its header fields read whole from the files the vessel projects. */
export async function shoreRecords(shore = SHORE, dirs = ASK_DIRS) {
  const records = [];
  for (const dir of dirs) {
    for (const file of await tidsUnder(join(shore, dir))) {
      let text; try { text = await readFile(file, "utf8"); } catch { continue; }
      records.push(tidFields(text));
    }
  }
  return records;
}
/** Every open ask the shore holds. */
export const openAsks = async (shore = SHORE, dirs = ASK_DIRS) => (await shoreRecords(shore, dirs)).map(askOf).filter((a) => a !== null);

/** The forge's one write: a field patch on the ask's own record in the forge wiki, through the house's door. */
export const putAnswer = (title, fields) => exec("lares", answerPutArgs(title, FORGE_WIKI, fields));

/** The last words of a body's log (its final bytes, whitespace folded to one line), so a return outlives the reap that deletes the log. */
export const LOG_TAIL_BYTES = 1500;
export async function logTail(path, bytes = LOG_TAIL_BYTES) {
  const text = await readFile(path, "utf8");
  return text.slice(-bytes).replace(/\s+/g, " ").trim();
}

/** The log a body's words streamed into: the receipt's, the ask's own, or the bench's. */
const bodyLogOf = (open) => open.result?.log ?? open.ask?.log ?? (typeof open.result?.bench === "string" ? benchLog(open.result.bench, open.ask) : null);

/** A stream's fields as the house holds them now, read through the door (the shore may lag a body's own return). */
export async function standingOf(title, wiki = FORGE_WIKI, [cmd, lead] = ["lares", []]) {
  const { stdout } = await exec(cmd, [...lead, "get", `title=${wikiTitle(wiki, title)}`, "aperture=arc", "json=true"], { maxBuffer: 16 * 1024 * 1024 });
  const answer = JSON.parse(stdout);
  if (!answer?.ok) throw new Error(`the door answered no record for ${title}`);
  return answer.data?.tiddler?.fields ?? {};
}

/** The leaves of the ahs standing under a stream, read through the door. */
export async function stepsOf(title, wiki = FORGE_WIKI, [cmd, lead] = ["lares", []]) {
  const { stdout } = await exec(cmd, [...lead, "get", `title=${wikiTitle(wiki)}`, `filter=[prefix[${title}/ah/]]`, "all=true", "json=true"], { maxBuffer: 16 * 1024 * 1024 });
  const titles = JSON.parse(stdout)?.data?.titles;
  if (!Array.isArray(titles)) throw new Error(`the door listed no steps for ${title}`);
  return stepLeaves(title, titles);
}

/**
 * A STREAM RESTS (lar:///ha.ka.ba/memory/rulings/every-yang-names-its-yin): the forge's answer to a body's end is the kairos the
 * stream's residue names. Its home twin burns (the pointer served while the body breathed; a body that never hums through the
 * door still rests here), and a stream whose landing came while it breathed (`landed`, talos-land.mjs `fold`) folds now.
 */
export async function streamRests(title, stands, { twin = burnHomeTwin, folds = foldHands } = {}) {
  const landed = stands?.[LANDED_FIELD];
  if (typeof landed === "string" && landed !== "") {
    const hands = folds();
    // The fold reads the stream live, so it reads the breath this answer just put.
    const done = await fold(title, landed, hands);
    if (done.folded) return done;
  }
  await twin(title);
  return { folded: false };
}

/**
 * Talos's hands in this forge for ONE seat: the mirror of the repo the crest names (`<repos>/<repo>.git`, cloning the origin its
 * forge entry names), the mirror's own lock over every worktree move, the bench volume, the shared provisioning, and the trunk
 * read off that seat's entry. `read(title)` reads the forge wiki (the tree's shadow answering where it holds none).
 */
const walkLand = talosWalk();
export async function talosHandsHere(at, { repos = "/lar/realms/forge/repos", benches = "/forge/benches", read: wikiRead = forgeRecord, sleep, say } = {}) {
  // THE CREST WAITS THROUGH A RESTAND: each forge-wiki read waits out a stood-down house (forge-config.mjs `waitsThroughRestand`),
  // so the crest stays owed while the islands load and its pass resumes once the wiki reads; a restand never refuses a bench.
  const read = readsThroughRestand(wikiRead, { who: "Talos's crest pass", sleep, say });
  const origin = String((await forgeLayers(forgeRepoTitle(at), read))?.origin ?? "").trim();
  if (!origin) throw new Error(`no origin stands for repo ${at.repo} on forge ${at.forge}: \`${forgeRepoTitle(at)}\` names its origin`);
  const mirror = join(repos, `${at.repo}.git`);
  const trunk = () => readForgeTrunk(at, read);
  const hands = forgeHands({
    mirror, benches,
    refresh: async (branch) => { const named = await trunk(); return withMirrorLock(mirror, () => refreshLocked(origin, mirror, [branch], named)); },
    provision: async (bench) => { const { args, env } = provisionInvocation(bench, "bench/talos/land"); await exec(process.execPath, args, { env, maxBuffer: 64 * 1024 * 1024 }); },
    claim: claimBench, release: (bench) => claimed.delete(bench),
  });
  const raw = hands.git;
  // A worktree add or remove on the mirror takes the mirror's lock, as every cut and reap does.
  hands.git = (args) => args[0] === "-C" && args[1] === mirror && args[2] === "worktree" ? withMirrorLock(mirror, () => raw(args)) : raw(args);
  hands.trunk = (named) => readForgeTrunk(named, read);
  hands.era = () => readForgeEra(read);
  return hands;
}

/**
 * THE FORGE HEARS EVERY SEAT IT MIRRORS (talos.fold.hears-every-landing): each mirror `<repos>/<repo>.git` names the seat
 * (`node`, `<repo>`), and each wake folds the streams whose heads that seat's trunk fact now names, `contains` reading the mirror
 * after one fetch under its lock. The seat the forge's own checkout clones stands aside: the host's raise hand hears it. One
 * hearing at a time; a wake during one hears once more after it.
 */
export async function mirrorsHere({ repos = "/lar/realms/forge/repos" } = {}) {
  return (await readdir(repos).catch(() => [])).filter((n) => n.endsWith(".git")).sort().map((n) => ({ at: { forge: NODE_FORGE, repo: n.slice(0, -".git".length) }, mirror: join(repos, n) }));
}
export const foldingHere = (at, head, mirror) => trunkFolds(at, head, {
  runs: forgeRuns, folds: foldHands(),
  contains: containsOver(mirror, () => withMirrorLock(mirror, () => exec("git", ["-C", mirror, "fetch", "-q", "--prune", "origin", "+refs/heads/*:refs/remotes/origin/*"]))),
});
export function trunkHearing({ mirrors = mirrorsHere, house = async () => seatOfOrigin((await mirrorPath()).origin), read: wikiRead = forgeRecord, put = (title, fields) => exec("lares", ["put", `title=${wikiTitle(FORGE_WIKI, title)}`, `fields=${JSON.stringify(fields)}`]), folding = foldingHere, sleep, say = (line) => console.log(`forge: ${line}`) } = {}) {
  // A trunk-fact read that meets a stood-down house waits it out (forge-config.mjs `waitsThroughRestand`), so the hearing resumes
  // once the wiki reads; a refusal of any other kind still names itself below.
  const read = readsThroughRestand(wikiRead, { who: "the trunk hearing", sleep, say });
  let running = null, again = false;
  const once = async () => {
    for (const h of await mirrorsHear({ mirrors, house: await house(), read, put, folding })) {
      for (const stream of h.folded) say(`${h.at.repo}@${String(h.head).slice(0, 10)}: folded ${stream}`);
      for (const stream of h.hummed ?? []) say(`${h.at.repo}@${String(h.head).slice(0, 10)}: the landing hummed ${stream} closed`);
      for (const b of h.broke) say(`${h.at.repo}@${String(h.head).slice(0, 10)}: the fold of ${b.stream} broke (${b.why}); the next wake reads it again`);
    }
  };
  return () => {
    if (running) { again = true; return running; }
    running = (async () => { do { again = false; try { await once(); } catch (error) { say(`the trunk hearing refused: ${String(error?.message ?? error)}`); } } while (again); })().finally(() => { running = null; });
    return running;
  };
}

/**
 * EVERY PUSHED BENCH READIES BY ONE ROAD (forge.readies.every-bench): each wake, each mirror under `repos` fetches under its lock,
 * and every pushed `bench/<pet>/<bearing>` head it then holds readies for Talos where its trunk lacks it and no launched body holds its
 * bench (talos-land.mjs `pushedReadies`; a run a hand started there holds nothing, since its end readies nothing): an arm that pushed from the host and a body whose end readied nothing reach Talos as a
 * hummed body does. A bench this process cut and no body has logged in yet holds as a live one. A head its seat's kapae slot
 * names readies nothing, and every slot of the seat whose branch left that seat's mirror lifts (mantle.holds.intent). One walk
 * at a time; a wake during one walks once more after it. THE BURST RIDES WHOLE: each mirror's walk stands its seat's readying
 * record `walking` before its first fact and `rested` after its last (`readyingArgsOf`), so Talos queues the walk's heads together
 * and crests them in one wave.
 */
export function pushedReadying({
  mirrors = mirrorsHere,
  fetch = (mirror) => withMirrorLock(mirror, () => exec("git", ["-C", mirror, "fetch", "-q", "--prune", "origin", "+refs/heads/*:refs/remotes/origin/*"])),
  benches = async (mirror) => worktreesOf((await exec("git", ["-C", mirror, "worktree", "list", "--porcelain"])).stdout),
  live = (bench) => claimed.has(bench) || readBench(bench).body,
  walk = pushedReadies,
  // THE BACKLOG SHEDS AT RESUME (forge-hand.the-landing.sheds-its-branch): each seat's first walk in this forge process sheds every
  // bench branch origin holds whose head that seat's trunk already holds (talos-land.mjs `shedLanded`), before it readies.
  shed = async (at, mirror) => shedLanded({ git: async (args) => (await exec("git", args, { maxBuffer: 64 * 1024 * 1024 })).stdout, mirror, trunk: await readForgeTrunk(at) }),
  folded = (at) => async () => (await forgeRecord(trunkFactTitle(at)))?.folded ?? null,
  git = async (args) => (await exec("git", args, { maxBuffer: 64 * 1024 * 1024 })).stdout,
  records = benchesInForge,
  ready = readyInForge,
  lift = liftBench,
  aside = benchInForge,
  readying = (at, state) => exec("lares", readyingArgsOf(at, state)),
  sleep = pause,
  say = (line) => console.log(`forge: ${line}`),
} = {}) {
  let running = null, again = false, waiting = false;
  const shedSeats = new Set();
  // A head that stays behind (its bench held, or set aside) says why once, so a push that waits never waits in silence.
  const stayed = new Set();
  const stays = (at, r) => { const line = `${at.repo}: ${r.branch}@${String(r.rev).slice(0, 10)} stays: ${r.why}`; if (!stayed.has(line)) { stayed.add(line); say(line); } };
  // A mirror whose wiki read answers the house stood down rests out of this walk's words: the wait speaks for it, once.
  const once = async () => {
    const down = [];
    for (const { at, mirror } of await mirrors()) {
      try {
        await fetch(mirror);
        if (!shedSeats.has(mirror)) {
          for (const r of await shed(at, mirror)) if (r.shed || r.branch === "*") say(r.why);
          shedSeats.add(mirror);
        }
        const worked = (await benches(mirror)).filter((b) => live(b.bench)).map((b) => b.branch);
        await readying(at, READYING_WALKS);
        try { for (const r of await walk(at, { git, mirror, records: () => records(at), ready, lift, aside, folded: folded(at), held: async (branch) => worked.includes(branch) })) { if (r.readied || r.lifted) say(r.why); else stays(at, r); } }
        finally { await readying(at, READYING_RESTS); }
      } catch (error) {
        if (standsDown(error)) down.push(at.repo);
        else say(`${at.repo}: the pushed benches readied nothing (${String(error?.message ?? error).replace(/\s+/g, " ").slice(0, 300)})`);
      }
    }
    return down;
  };
  const walkOnce = () => {
    if (running) { again = true; return running; }
    running = (async () => { let down; do { again = false; down = await once(); } while (again); return down; })().finally(() => { running = null; });
    return running;
  };
  // THE FORGE WAITS FOR ITS ISLANDS: the door answers before the house loads its wikis, so a walk can read the house stood down
  // under an answering door. That walk walks again on the readers' one paced wait (forge-config.mjs `waitsThroughRestand`) until
  // the forge wiki reads; the wake that started it never waits on the wait, and a wake between two paces walks at once.
  return async () => {
    const down = await walkOnce();
    if (down.length === 0 || waiting) return down;
    waiting = true;
    const rewalk = async () => { const still = await walkOnce(); if (still.length > 0) throw new Error(`${still.join(", ")}: the house stands down`); };
    void waitsThroughRestand(rewalk, { where: down.join(", "), who: "the pushed walk", met: true, sleep, say })
      .catch((error) => say(`the pushed walk's wait refused: ${String(error?.message ?? error)}`))
      .finally(() => { waiting = false; });
    return down;
  };
}

/**
 * THE HEARD PUSH SURVIVES THE STAND-DOWN (forge-hand.heard.survives-the-stand-down): one sweep reaps, then hears the trunk and
 * walks the pushed benches side by side, and attends the pin and Talos's CI once both settle. The walk reads by the heads the mirror holds, so it
 * never waits on the hearing: a hearing held by a restand's paced reads (or by any wait of its own) leaves a push the pushed record
 * woke readying on this very sweep. A refusal of either names itself and leaves the other's word standing.
 */
export function forgeSweep({ reap, hear, readyPushed, attend, say = (line) => console.log(`forge: ${line}`) }) {
  const settle = (work) => Promise.resolve().then(work).catch((error) => say(`the sweep's hand refused: ${String(error?.message ?? error)}`));
  return async () => {
    await reap();
    await Promise.all([settle(hear), settle(readyPushed)]);
    attend();
  };
}

/** Answer one open ask, and where a body starts, hear its child's end on the same record (after the answer lands). */
/** A body's end readies its bench's head (talos-land.mjs `benchReadies`), over the forge's own git and the forge wiki's door. */
export const readiesHere = (where) => benchReadies(where, { git: async (args) => (await exec("git", args, { maxBuffer: 64 * 1024 * 1024 })).stdout, ready: readyInForge, aside: benchInForge });

/**
 * EVERY BODY OUTLIVES A RE-EXEC. A launch starts under its own supervisor, whatever the trunk holds at that moment: a body this
 * forge parented itself held the tree to its end, so landings waited out a whole build (kina/a-long-body-holds-every-landing). `pinned()` reads whether a pin stands to hold the
 * supervisor's lease; a forge on the bare checkout holds none, and parents its body itself.
 */
export const actsOn = ({ hold, pinned, supervise = superviseWake, act = actOn }) => (open, land) => (open.kind === "launch" && pinned() ? supervise : act)(open, land, { hold });

/** A launch's independent process takes the pin hold, and frees it once it answers ready. */
export function superviseWake(open, put, { hold, start = fork, script = join(HERE, "forge-wake-supervisor.mjs") } = {}) {
  const release = hold();
  return new Promise((resolveDone) => {
    let child, settled = false, failing = false;
    const finish = () => { if (settled) return; settled = true; release(); resolveDone(); };
    const failed = async (why) => {
      if (settled || failing) return;
      failing = true;
      try { await put(open.title, { breath: "refused", refused: "forge-supervisor-failed", why: String(why) }); }
      finally { finish(); }
    };
    try { child = start(script, ["--bridge"], { detached: true, stdio: ["ignore", "inherit", "inherit", "ipc"] }); }
    catch (error) { void failed(error.message); return; }
    child.on("message", (message) => { if (message?.ready === true && !settled && !failing) { child.disconnect(); child.unref(); finish(); } });
    child.once("error", (error) => void failed(error.message));
    child.once("exit", (code, signal) => void failed(`supervisor ended before answering: code=${code} signal=${signal}`));
    try { child.send({ open }, error => { if (error) void failed(error.message); }); }
    catch (error) { void failed(error.message); }
  });
}
export async function actOn(open, put = putAnswer, { launch = run, probe = wakeReadiness, provision = provisionBench, standing = standingOf, steps = stepsOf, tail = logTail, talos = async (o, p) => { const at = seatOfFields(o.ask); return walkLand(o, at ? { ...(await talosHandsHere(at)), put: p } : { put: p }); }, carry = tell, rests = streamRests, readies = readiesHere, hold = () => () => {}, say = (line) => console.log(`forge: ${line}`) } = {}) {
  // THE ACT HOLDS ITS TREE (tools/forge-pin.mjs): a land walk holds the pin it started on until it answers, a body until its end
  // reaches this forge, so a re-pin waits for kairos and never hands a child new code under an old parent.
  const release = hold();
  // A WORD TO A MAKER (talos-ci.ts): the msg door takes it, and only then the word reads `told`; a door that refuses leaves it asking,
  // so the keeper carries it again after its pause.
  if (open.kind === "tell") {
    try { await carry(open.ask); await put(open.title, { breath: "told" }); say(`${open.title}: told ${open.ask.pet}`); return { outcome: "told" }; }
    catch (error) { say(`${open.title}: the word to ${open.ask.pet} waits (${putCause(error)})`); return { outcome: "ask" }; }
    finally { release(); }
  }
  // A land act answers on the crest on every exit: hands that throw before the walk (talos-land.mjs `land` guards the walk itself)
  // land `fault` with their words, so the gate can re-offer its heads.
  if (open.kind === "land") {
    // Every answer says one line with its heads (talos-land.mjs `walkLine`): a landed walk writes one as a refused one does.
    let verdict;
    try {
      try { verdict = await talos(open, put); }
      catch (error) { verdict = { outcome: "fault", why: `talos-hand-broken: ${putCause(error)}` }; await put(open.title, landFields(verdict)); }
      say(walkLine(open, verdict));
    } finally { release(); }
    return verdict;
  }
  let answered, result; const landed = new Promise((resolve) => { answered = resolve; });
  // The child's end, after the answer lands: a body that died without its return lands `refused` with its why; any other hums.
  // THE BODY LEAVES ITS WORDS (forge-hand.the-body.leaves-its.words): a bench's log burns with the bench at the reap, so every end
  // whose stream names no `returned` folds the log's tail onto the stream (a refusal's `why`, a clean hum's `why`), and every end
  // blanks the stream's `log`: a wire lives one breath (the porch's own law, tools/porch-launch.mjs), and a stale `log` once steered
  // a re-armed body's words into a bench already burned. A door that answers no read leaves the shore's view to decide.
  const ended = async (code, signal) => {
    await landed;
    const stands = await standing(open.title).catch(async () => (await shoreRecords()).find((fields) => fields.title === open.title));
    const log = bodyLogOf({ ...open, result });
    const words = stands?.returned || log === null ? "" : await tail(log).catch(() => "");
    await put(open.title, { ...endFields(code, signal, stands, words, log, stands?.returned ? null : await steps(open.title).catch(() => null)), log: "" });
    // THE BENCH'S WORK LEAVES THE BENCH before any reap: its head pushes, and a head the trunk lacks readies for Talos's crest.
    const bench = result?.bench ?? null, branch = result?.branch ?? open.ask?.branch ?? null;
    if (bench && branch) await readies({ bench, branch }).then((r) => say(`${open.title}: ${r.why}`), (error) => say(`${open.title}: the bench's head readied nothing (${String(error?.message ?? error).replace(/\s+/g, " ").slice(0, 300)})`));
    await rests(open.title, stands).catch(() => {});
  };
  const exited = (code, signal) => { void ended(code, signal).catch(() => {}).finally(release); };
  // The steps standing before a body starts ride its om (`stood`), so its end reads which it landed; a door that lists none claims nothing.
  const before = open.ask?.cap === SEAT_CAP ? null : await steps(open.title).catch(() => null);
  try { result = await answer({ ...open.ask, breath: streamAddressOf(open.title, FORGE_REALM) }, launch, probe, provision, { exited }); await put(open.title, { ...answerFields(open, result), ...(result?.ok === true && before !== null ? { [STOOD_FIELD]: stoodOf(before) } : {}) }); if (result?.cap === SEAT_CAP) claimed.delete(result.bench); if (result?.code === "forge-relation-broken") await recordHandAct(result, put); }
  finally {
    answered();
    // No child ends for a seat's bench, so nothing later lets its tree go.
    if (result?.ok !== true || result.cap === SEAT_CAP) release();
  }
}

/**
 * THE OPERATOR'S ATTENTION AS A COST (the-forge #/vulcan-sprite): every hand act the forge asks for lands as ONE named record, so the
 * price of hospitality stays visible. A broken relation asks the operator's hand for its cure; the record's title names the relation
 * (one per relation, so a repeated ask rewrites the same record, never a second), its fields name the act and who asked. Pure.
 */
export const HAND_ACT_DIR = "lar:///ha.ka.ba/memory/forge/hand-acts";
export function handActOf(ready) {
  if (ready?.ok !== false || typeof ready.relation !== "string" || typeof ready.cure !== "string") return null;
  return { title: `${HAND_ACT_DIR}/${ready.relation.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`, fields: { kind: "hand-act", asker: "vulcan-sprite", relation: ready.relation, cure: ready.cure, state: "asked" } };
}
/** Land the hand act a broken reading asks; best effort, since the door that carries the put may be the very relation that broke. */
export async function recordHandAct(ready, put = putAnswer, say = () => {}) {
  const act = handActOf(ready);
  if (act === null) return false;
  try { await put(act.title, act.fields); return true; }
  catch (error) { say(`the hand act ${act.title} did not land (${putCause(error)})`); return false; }
}

/** Why a put refused, in one line: the CLI's own last word on stderr where it said one, else the error. Pure. */
export const putCause = (error) => {
  const said = String(error?.stderr ?? "").trim().split("\n").filter(Boolean).at(-1);
  return (said || String(error?.message ?? error)).replace(/\s+/g, " ");
};

/**
 * THE KEEPER: one reconcile at a time, a wake during one runs one more. An ask this process took stays taken (by title and moment)
 * until the shore drops it from the open set, so a render that lags the answer's put never acts twice.
 *
 * AN ANSWER NEVER DIES IN A LOG: a put that refuses leaves its fields OWED (title -> the fields, later puts merged over earlier),
 * names its cause, and each pass puts the whole owed answer again (one put in flight per title) until a put lands or the shore
 * shows every owed field. Events pace the retry; the shore's state clears it; no clock decides.
 */
export function shoreKeeper({ shore = SHORE, records = shoreRecords, select = askOf, act = actOn, put = putAnswer, sweep = () => sweepBenches(), admits = () => true, supervised = supervisedAsks, say = (line) => console.log(`forge: ${line}`) } = {}) {
  const taken = new Map(), owed = new Map(), flying = new Set(), resting = new Map();
  // Every deferred ask rests under one pause and wakes in one pass; a hand that asks a title anew walks at once.
  let pause = null;
  const rest = (ask) => {
    resting.set(ask.title, ask.asked);
    // clockless: P — this pause only wakes another pass; the act's own answer decides.
    pause ??= setTimeout(() => { pause = null; resting.clear(); void reconcile(); }, 4 * 60 * 1000);
    pause.unref?.();
  };
  const flush = async (title) => {
    if (flying.has(title) || !owed.has(title)) return;
    flying.add(title);
    const fields = owed.get(title);
    try { await put(title, fields); if (owed.get(title) === fields) owed.delete(title); }
    catch (error) { say(`${title}: the answer did not land; it stays owed to the next pass (${putCause(error)})`); }
    finally { flying.delete(title); }
    if (owed.has(title) && owed.get(title) !== fields) await flush(title);
  };
  const land = async (title, fields) => { owed.set(title, { ...owed.get(title), ...fields }); await flush(title); };
  let running = null, again = false;
  const pass = async () => {
    const shown = await records(shore);
    const byTitle = new Map(shown.map((fields) => [fields.title, fields]));
    for (const [title, fields] of owed) {
      const has = byTitle.get(title);
      if (has && Object.entries(fields).every(([k, v]) => has[k] === v)) owed.delete(title);
      else void flush(title);
    }
    const reserved = await supervised();
    const asks = shown.map(select).filter((a) => a !== null);
    const open = new Set(asks.map((a) => a.title));
    for (const title of [...taken.keys()]) if (!open.has(title)) taken.delete(title);
    for (const ask of asks) {
      if (taken.get(ask.title) === ask.asked || resting.get(ask.title) === ask.asked) continue;
      if (reserved.has(JSON.stringify([ask.title, ask.asked]))) continue;
      // A NEW PIN STANDS READY (tools/forge-pin.mjs): the ask stays untaken on the shore, and the re-exec'd forge takes it on its first pass.
      if (!admits(ask)) continue;
      taken.set(ask.title, ask.asked);
      say(`${ask.title}: taken (asked ${ask.asked || "unmarked"})`); // a take names itself, so a stranded ask reads unheard or hung, never both
      try { void Promise.resolve(act(ask, land)).then((result) => {
        if (result?.outcome !== "ask" || taken.get(ask.title) !== ask.asked) return;
        taken.delete(ask.title);
        rest(ask);
      }).catch((error) => say(`${ask.title}: the act refused (${putCause(error)})`)); }
      catch (error) { say(`${ask.title}: the act refused (${putCause(error)})`); }
    }
    void sweep();
  };
  const reconcile = () => {
    if (running) { again = true; return running; }
    running = (async () => { do { again = false; try { await pass(); } catch (error) { say(`the shore read refused: ${String(error?.message ?? error)}`); } } while (again); })().finally(() => { running = null; });
    return running;
  };
  return { reconcile, taken, owed };
}
/** A file event names an ask's place on the shore (the shards and every other record never wake the keeper). */
export const asksMoved = (filename) => typeof filename === "string" && ASK_DIRS.some((dir) => filename === dir || filename.startsWith(`${dir}/`));

// THE FORGE WAITS ON THE DOOR (operator, 2026-12-09). While the house stands down the forge rests SILENT: no timed probe, no
// beat, no self-exit, no shell `lares` against a door that stands absent. It learns the house returned from the kernel's own
// event, the door's socket name moving in its rendezvous dir on the shared rendezvous volume, and a connect that answers (a refusal
// reads down, never an error); only then it reads its ground once (ONE PROBE IN FLIGHT, `readiness`) and reconciles. A ground
// broken under an answering door (the house moved under the forge's mounts) names itself ONCE with its cure and waits for the
// next door event. No clock decides, and the forge never ends itself to be stood anew.
export function doorKeeper({ alive, wake, ground = readiness, record = recordHandAct, notice = async () => {}, say = (line) => console.log(`forge: ${line}`) }) {
  let up = false, said = null, running = null, again = false, moved = false;
  let phase = null, socketAbsent = false;
  const observations = [];
  const tell = (key, line) => { if (said === key) return false; said = key; say(line); return true; };
  const step = async next => {
    if (phase === next) return;
    phase = next;
    try { await notice(next); } catch (error) { say(`the vessel ${next} notice could not rest: ${error?.message ?? error}`); }
  };
  const drainObservations = async () => {
    while (observations.length > 0) await step(observations.shift());
  };
  const pass = async () => {
    if (moved) { moved = false; up = false; } // the socket name moved: the door stood anew, so its return reconciles even where no refusal came between
    await drainObservations();
    const answering = await alive();
    await drainObservations();
    if (!answering) {
      up = false;
      if (phase === null || phase === 'standing') await step('dark');
      tell("down", "the door stands absent; the forge waits silent for its socket to answer"); return;
    }
    if (up) return;
    const ready = await ground();
    if (observations.length > 0) { again = true; return; } // the ground read raced another socket movement
    if (!ready.ok) {
      if (tell(`broken:${ready.relation}`, `the ${ready.relation} stands broken under an answering door; the forge waits for the next door event (cure: ${ready.cure})`)) await record(ready, undefined, say);
      return;
    }
    if (phase === 'dark' || phase === 'raising') await step('standing');
    else if (phase === null) phase = 'standing';
    up = true; said = null;
    say("the door answers; the forge reconciles");
    await wake();
  };
  /** Read the door; `stood` marks an event that names the socket itself. One read in flight, a call during one runs one more. */
  const read = ({ stood = false, present } = {}) => {
    if (stood) moved = true;
    if (present === false && !socketAbsent) { socketAbsent = true; observations.push('dark'); }
    // A stale socket can survive its listener: only an appearance after an observed absence names a rise.
    if (stood && present === true && socketAbsent) { socketAbsent = false; observations.push('raising'); }
    if (running) { again = true; return running; }
    running = (async () => { do { again = false; try { await pass(); } catch (error) { tell(`refused:${error?.message}`, `the door read refused: ${String(error?.message ?? error)}`); } } while (again); })().finally(() => { running = null; });
    return running;
  };
  /** A reap runs only where the door answers: an absent door turns the sweep into a door read, which speaks once. */
  const sweep = async (run = () => sweepBenches()) => {
    if (await alive()) return run();
    up = false; void read();
    return false;
  };
  return { read, sweep, get up() { return up; } };
}

/** Hear the door's socket name move: a watch on its rendezvous dir, or on that dir's parent until the dir stands. */
export function watchDoor(socket, hear, { watchFn = watch, exists = existsSync, say = (line) => console.log(`forge: ${line}`) } = {}) {
  const dir = dirname(socket), name = basename(socket), parent = dirname(dir), dirName = basename(dir);
  let held = null, closed = false;
  const arm = () => {
    try { held?.close(); } catch { /* already closed */ }
    held = null;
    if (closed) return;
    if (exists(dir)) {
      try {
        held = watchFn(dir, (_event, file) => {
          if (!exists(dir)) { arm(); hear(); return; } // the rendezvous dir went away: wait on its parent
          if (file == null || String(file) === name) hear();
        });
        held.on?.("error", () => { arm(); hear(); });
        return;
      } catch (error) { if (error.code !== "ENOENT") { say(`the door's rendezvous ${dir} took no watch (${error.message})`); return; } }
    }
    try {
      held = watchFn(parent, (_event, file) => { if ((file == null || String(file) === dirName) && exists(dir)) { arm(); hear(); } });
      held.on?.("error", () => {});
    } catch (error) { say(`the door's rendezvous parent ${parent} took no watch (${error.message})`); return; }
    if (exists(dir)) { arm(); hear(); } // the dir stood between the first look and the parent's watch
  };
  arm();
  return { close: () => { closed = true; try { held?.close(); } catch { /* already closed */ } } };
}

// The forge runs this entry through /app/tools, a link into the checkout bind, so the entry compares real paths: argv names the
// link and import.meta.url the file it reaches.
if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === "--healthcheck") {
    const result = await readiness();
    console.log(JSON.stringify(result));
    process.exitCode = result.ok ? 0 : 1;
  } else {
    // THE FORGE RUNS ONE PINNED TREE (tools/forge-pin.mjs): a boot through the image's /app links (the checkout) cuts the pin at the
    // trunk head before it takes any ask and re-execs on it; a pinned forge burns the older pins, works from its own tree, and
    // hears the trunk after each act, re-pinning at kairos.
    // THE LIFE SHEDS THE SCRATCH IT FOUND (kīnā door-tmp-never-clears): the first exec lists /tmp before it stages anything and
    // sheds that listing, the socket dirs aside; a re-exec onto the pin inherits the life's mark and lists nothing.
    shedRested({ rested: restingTmp() });
    const tree = resolve(HERE, "..");
    const running = pinHeadOf(tree);
    if (running !== null) {
      process.chdir(tree);
      void mirrorPath().then(({ mirror }) => burnPins(tree, { mirror, lock: (work) => withMirrorLock(mirror, work) }))
        .then((burned) => { for (const t of burned) console.log(`forge-pin: burned ${t}`); }, (error) => console.error(`forge-pin: the old pins stand (${error?.message ?? error})`));
    }
    const pin = pinKeeper({
      running,
      // The pin's trunk hearing reads the forge wiki on the readers' one wait (forge-config.mjs `waitsThroughRestand`): a restand
      // holds the hearing until the wiki reads, never refusing it.
      hear: async () => {
        const read = readsThroughRestand(forgeRecord, { who: "the pin's trunk hearing", say: (line) => console.log(`forge-pin: ${line}`) });
        const mirror = await refreshMirror({ trunk: (at) => readForgeTrunk(at, read) });
        const { origin } = await mirrorPath();
        const trunk = await readForgeTrunk(seatOfOrigin(origin), read);
        return (await exec("git", ["-C", mirror, "rev-parse", "--verify", `refs/remotes/origin/${trunk}`])).stdout.trim();
      },
      moves: async (from, to) => pinMoves(from, to, { mirror: (await mirrorPath()).mirror }),
      cut: async (head) => {
        const { mirror } = await mirrorPath();
        return cutPin(head, { mirror, lock: (work) => withMirrorLock(mirror, work), provision: async (at) => { const { args, env } = provisionInvocation(at, "bench/forge-pin"); await exec(process.execPath, args, { env, maxBuffer: 64 * 1024 * 1024 }); } });
      },
      // THE RE-EXEC WAITS FOR QUIET: the sweep's fetches and reaps take the mirror lock outside any act's hold, so the execve waits
      // until locks release and children end, then fires in the same tick.
      exec: async (next) => { await mirrorHoldsDrain(); process.execve(process.execPath, [process.execPath, join(next, "tools", "forge-launch.mjs")], pinEnv(next)); },
    });
    // A checkout boot takes no ask until its first hearing settles (the pin re-execs, or refuses and the forge runs on unpinned).
    let heard = running !== null;
    const { enqueue } = await import('../packages/lares-cli/dist/src/outbox.js');
    const { pour } = await import('../packages/lares-cli/dist/src/outbox-pour.js');
    const { liveSend } = await import('../packages/lares-cli/dist/src/outbox-live.js');
    const notice = vesselNotices({ records: () => shoreRecords(SHORE, [STREAM_DIR]), enqueue, pour: () => pour(liveSend) });
    let firstDoor = true;
    const door = doorKeeper({ alive: socketAnswers, notice, wake: async () => {
      // A restarted forge may find notices from a previous dark span even though it observed no transition itself.
      if (firstDoor) { firstDoor = false; void pour(liveSend).catch(error => console.error(`vessel-notice: the outbox pour waits: ${error?.message ?? error}`)); }
      armShore();
      if (!heard) { await pin.attend(); heard = true; } else void pin.attend();
      return keeper.reconcile();
    } });
    const hold = () => { const release = pin.hold(); return () => { release(); void pin.attend(); }; };
    // Each sweep hears the trunk for the pin too, so a trunk fact that moves with no act in flight still re-pins at the next idle.
    const hear = trunkHearing(), readyPushed = pushedReadying();
    const swept = forgeSweep({ reap: () => sweepBenches(), hear, readyPushed, attend: () => { void pin.attend(); void ci.wake(); void side.wake(); } });
    const ci = ciKeeper({
      mirrors: mirrorsHere, trunk: (at) => readForgeTrunk(at), hold, put: putAnswer,
      laid: async () => (await shoreRecords(SHORE, ["ha.ka.ba/shrine/sprite/talos"])).filter((f) => f.title?.startsWith(CI_RUN)),
      git: async (args) => (await exec("git", args, { maxBuffer: 64 * 1024 * 1024 })).stdout,
    });
    // The one side run the streams asked for (tools/talos-side.mjs): pushed, read and laid a step at a time.
    const side = sideKeeper({
      record: async () => (await shoreRecords(SHORE, ["ha.ka.ba/shrine/sprite/talos"])).find((f) => f.title === SIDE_RUN),
      mirrors: mirrorsHere, trunk: (at) => readForgeTrunk(at), hold, lock: withMirrorLock, put: (fields) => putAnswer(SIDE_RUN, fields),
      git: async (args, env) => (await exec("git", args, { maxBuffer: 64 * 1024 * 1024, ...(env ? { env: { ...process.env, ...env } } : {}) })).stdout,
    });
    const keeper = shoreKeeper({ sweep: () => door.sweep(swept), admits: (ask) => heard && pin.admits(ask), act: actsOn({ hold, pinned: () => running !== null || pin.ready }) });
    // The kernel's file events on the shore pace the keeper; a shore absent now takes its watch at the door's next return.
    let shoreHeld = null, shoreSaid = false;
    function armShore() {
      if (shoreHeld) return;
      try { shoreHeld = watchFolders(SHORE, (_event, filename) => { if (asksMoved(String(filename ?? ""))) void keeper.reconcile(); }); }
      catch (error) { if (!shoreSaid) { shoreSaid = true; console.error(`forge: the shore ${SHORE} took no watch (${error.message}); it arms at the door's next return`); } }
    }
    armShore();
    const { udsSocketPath } = await import("../packages/lares-cli/dist/src/local-connector.js");
    const socket = udsSocketPath();
    if (socket.startsWith("/")) watchDoor(socket, () => void door.read({ stood: true, present: existsSync(socket) }));
    else console.error("forge: the door rides a seated relay, so no socket name moves here; the shore's events alone wake the forge");
    void door.read({ present: socket.startsWith("/") ? existsSync(socket) : undefined });
  }
}
