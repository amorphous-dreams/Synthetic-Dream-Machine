/**
 * watch-core — THE DRAIN, ONE SEAT (face-pools #/lanes W1, W2). Disk events carry HINTS: the seat folds each
 * host task's hints into ONE wave, runs one wave at a time, and queues exactly one rerun for hints that land mid-wave. The
 * vessel fills the wave over the WORN face's pool.
 *
 * THE VESSEL'S HOST (`armFacePoolWatch`) watches one face root, `faces/<pet name>/`, and its planes alone:
 * `wikis/daemon/`, `bags/daemon/`, `personal/`, `recovery/`. It
 * lives the life of the composition that wears the face:
 *
 *   arm    OFF THE BOOT PATH: the arm hands back at once, and its work runs beside the boot. It stands the
 *          watch, proves the backend with a cookie, then runs the catch-up (the `liveLay` read of the whole pool) once,
 *          so an edit made while no vessel watched reads before the watch reads live
 *   wave   each settle hands the touched files to the wave port
 *   down   lock and down: the final wave drains what stands buffered, THEN the commit seam (the pool's git commit) runs,
 *          naming the close. W5 owns the commit seams in full; this seam commits the watched planes as they stand
 *
 * DEAD INOTIFY (a WSL2 `/mnt` tree, an unsupported filesystem) echoes no cookie, and no span of silence proves it: the
 * host stands `unechoed` until an echo moves it to `live`, and the watcher's own error or close names it `inotify-dead`. No
 * poll loop stands in any of them: no interval ever arms, no timer reads the disk again. Where no echo ever came, the final
 * wave at the seam reads the whole pool once (the catch-up), since no event ever proved the backend names what moves.
 *
 * A SHARED WIKI'S WORKSPACE TAKES THE SAME SEAT (`armWorkspaceWatch`): its one disk copy whichever face wears
 * (`<root>/realms/<realm pet name>/wikis/<slug>`, or the workspace its share entry names), watched whole and committed at each close
 * (`workspaceCommitSeam`, naming no face) into the one tree of the entity root that holds it (the realm root, or the workspace's own
 * top); with none standing, a plain mirror.
 *
 * A HOUSEHOLD'S CHECKOUT TAKES THE SAME SEAT (`armCheckoutWatch`): where the canon source stands in a checkout, the seat watches its `bags/`
 * whole and each settle hints a re-cut of the house floor (`checkoutFloorPorts`), the hash deciding; no canon lands live from the
 * disk. The checkout's own `wikis/<slug>` workspaces take `armWorkspaceWatch`.
 * Neither commits: the checkout keeps its own history (`CHECKOUT_SEAM`).
 */

import { watch as fsWatch, existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync, type FSWatcher, type WatchListener } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { watchFolders, type TreeWatch } from "./folder-watch.js";
import { randomBytes } from "node:crypto";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { lockedAt } from "./file-stands.js";
import { FACE_PLANES, facePrivateFolders, facePrivatePlaceOf, facePrivateRel, POOL_EXCLUDE_OPEN, REALM_EXCLUDE_LINES, WORKSPACE_EXCLUDE_LINES, TEMP_LAYER_DIR, houseExcludeLines, houseIgnored, withExcludeBlock } from "./bag-paths.js";
import { ensurePoolTree, poolTreeLine } from "./pool-tree.js";
import type { PourReading } from "./ingest-scan.js";
import { settledAt, settledTrailers, type SettledMark } from "./settled-mark.js";
import { yieldToHost } from "@lararium/mesh/host-task";

// ── the drain seat ─────────────────────────────────────────────────────────────────────────────────────────────

export interface DrainSeat {
  /** One hint: the path rides the next wave, owed once the host comes back. */
  hint(path: string): void;
  /** Carry a path to the next wave without owing one (a wave that owes it another look). */
  carry(path: string): void;
  /** Drain what stands buffered now (and every wave or job ahead of it), never waiting on the host. */
  flush(): Promise<void>;
  /**
   * Run `job` in the seat's one queue: it starts once every wave and job ahead of it ends, and no wave starts until it ends; a
   * hint landing meanwhile buffers and drains after it. A catch-up rides here, so it and the waves never overlap.
   */
  exclusive<T>(job: () => Promise<T>): Promise<T>;
  /** Stop owing waves to new hints; a wave in flight runs to its end, and `flush` still drains what stands buffered. */
  close(): void;
}

/**
 * ONE DRAIN, ONE QUEUE. The first hint owes one wave and gives the host one task (`yieldToHost`); every hint that lands
 * before the host comes back rides that wave, and no span of quiet decides anything. Every wave and every exclusive job (a
 * catch-up) rides one queue, so none overlaps another: a hint that lands while a wave or a job runs owes exactly one more wave
 * behind it, and that wave carries every path buffered by the time it starts. The wave's own hash gate decides what a path
 * changed, so a path hinted twice for one edit rereads inert. A wave's fault names itself to `onFault` and the seat stands.
 */
export function drainSeat(opts: { readonly wave: (files: readonly string[]) => Promise<void>; readonly onFault?: (e: unknown) => void }): DrainSeat {
  const buffer = new Set<string>();
  let tail: Promise<void> = Promise.resolve();
  let owed = false;
  let waveQueued = false;
  let closed = false;
  const enqueue = <T>(job: () => Promise<T>): Promise<T> => {
    const run = tail.then(job);
    tail = run.then(() => undefined, () => undefined);
    return run;
  };
  const kick = (): Promise<void> => {
    if (waveQueued) return tail;
    waveQueued = true;
    return enqueue(async () => {
      waveQueued = false;
      const files = [...buffer];
      buffer.clear();
      if (files.length === 0) return;
      try { await opts.wave(files); } catch (e) { opts.onFault?.(e); }
    });
  };
  return {
    hint(path) {
      buffer.add(path);
      if (closed || owed) return;
      owed = true;
      // A yield that faults still owes the wave: the host's refusal never strands a hint.
      void yieldToHost().catch(() => undefined).then(() => { owed = false; if (!closed) void kick(); });
    },
    carry(path) { buffer.add(path); },
    async flush() {
      if (buffer.size > 0) void kick();
      await tail;
      if (buffer.size > 0) await kick();
    },
    exclusive(job) { return enqueue(job); },
    close() { closed = true; },
  };
}

// ── the noise every watcher drops ──────────────────────────────────────────────────────────────────────────────

/**
 * Editor litter, the house's own observation state, the `.meta` sidecar (it rides with its content file) and every path the
 * house ignores (`HOUSE_IGNORED`) never open a wave. No extension gate decides a filetype here: the wave's siting does.
 */
export function isWatchNoise(rel: string): boolean {
  if (rel.endsWith(".meta")) return true;
  if (rel.includes(".lararium-projection")) return true;
  if (houseIgnored(rel) !== null) return true;
  if (rel.includes("/.git/")) return true;
  const base = rel.split(/[\\/]/).pop() ?? rel;
  if (base.startsWith(".") || base.endsWith("~") || base.endsWith(".swp") || base === "4913") return true;
  return false;
}

/** Every cookie's name opens with this; the arm clears one an earlier life left. */
export const COOKIE_PREFIX = ".lares-watch-cookie-";
/** This life's identity, random at module load: its cookie carries it, so the arm tells its own from an earlier life's by name and never by age. */
export const COOKIE_BOOT_NONCE = randomBytes(8).toString("hex");
/** The cookie this life lays. */
export const COOKIE_NAME = `${COOKIE_PREFIX}${COOKIE_BOOT_NONCE}`;

/** One listener on `dir` alone, which hears the kernel's own word for a name that came and went. */
export type CookieListen = (dir: string) => Pick<FSWatcher, "on" | "close">;

/**
 * THE COOKIE (Watchman's discipline): make an empty dot-folder under `dir`, remove it in the same breath, and await the backend's
 * word for it. The kernel queues that word at the making, so the folder stands for no reader of the tree, however long the host
 * stays busy. A plain listener on `dir` hears it: the tree's `watcher` looks each name up again and may find it gone, and
 * both ride the one backend. NO SPAN OF SILENCE READS AS DEAD: a backend that echoes nothing (WSL2 `/mnt`, an unsupported
 * filesystem) leaves the test unanswered, and false answers only what an event names: the watcher's own error or close, a cookie
 * that could not land, or the caller's `stop`.
 */
export function cookieSelfTest(dir: string, watcher: TreeWatch, stop?: AbortSignal, listen: CookieListen = (d) => fsWatch(d)): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    let probe: ReturnType<CookieListen> | null = null;
    const dead = (): void => finish(false);
    let settled = false;
    const finish = (live: boolean): void => {
      if (settled) return;
      settled = true;
      watcher.off("error", dead);
      watcher.off("close", dead);
      stop?.removeEventListener("abort", dead);
      probe?.close();
      resolve(live);
    };
    watcher.on("error", dead);
    watcher.on("close", dead);
    if (stop?.aborted) { finish(false); return; }
    stop?.addEventListener("abort", dead, { once: true });
    try {
      probe = listen(dir);
      probe.on("error", dead);
      probe.on("change", (_e: string, name: string | Buffer | null) => { if (name?.toString() === COOKIE_NAME) finish(true); });
      mkdirSync(join(dir, COOKIE_NAME));
      rmdirSync(join(dir, COOKIE_NAME));
    } catch { finish(false); }
  });
}

/**
 * THE ARM CLEARS WHAT AN EARLIER LIFE LEFT: a vessel killed between a cookie's making and its removal leaves it at the watched root (a
 * file, from the lives before the empty folder, or a folder). Each cookie names the life that made it (`COOKIE_BOOT_NONCE`):
 * one carrying another life's nonce leaves here, and one carrying this life's nonce stays. No clock
 * reads the name; a clock an attacker moves cannot save or condemn a cookie. Answers how many left.
 */
export function clearStaleCookies(dir: string, nonce: string = COOKIE_BOOT_NONCE): number {
  let names: string[];
  try { names = readdirSync(dir); } catch { return 0; }
  let cleared = 0;
  for (const name of names) {
    if (!name.startsWith(COOKIE_PREFIX)) continue;
    if (name === `${COOKIE_PREFIX}${nonce}`) continue;
    try { rmSync(join(dir, name), { recursive: true, force: true }); cleared++; } catch { /* stays for the next arm */ }
  }
  return cleared;
}

// ── the pool's git history ─────────────────────────────────────────────────────────────────────────────────────

/** The planes of a face root the host watches, and commits, each a posix path under the root (`FACE_PLANES`):
 *  the daemon wiki `wikis/daemon`, its canon `bags/daemon`, and beside them each private layer standing under a realm folder
 *  (`facePrivateFolders`). `temp/` places back as files, never here. */
export const WATCHED_PLANES: readonly string[] = [FACE_PLANES.wiki, FACE_PLANES.canon];

/** The subject every sitting's close commits under: a `lar:` subject that names the close and never a face. */
export const SITTING_CLOSE_PREFIX = "lar:///pool.closes.the-sitting/";

/** What closes a sitting: a lock (the worn face set down, by `vault lock` or a wear that moves the mount), or the vessel's down. */
export type SittingClose = "lock" | "down";

export type SeamReading = (
  | { readonly committed: true; readonly sha: string }
  | { readonly committed: false; readonly why: "no-pool-history" | "nothing-moved" | "checkout-history" }
  | { readonly committed: false; readonly why: "commit-refused"; readonly detail: string }
) & {
  /** Each file and folder that would not open: it stays out of this commit, and history keeps what it held of it. */
  readonly left?: ReadonlyArray<{ readonly file: string; readonly why: string }>;
};

/** One git run in a pool. The hook env (`GIT_DIR`, `GIT_INDEX_FILE`, …) never crosses: a pool reads its own history alone. */
export type GitRun = (args: readonly string[], cwd: string, input?: string) =>{ readonly code: number; readonly stdout: string; readonly stderr: string };

const gitEnv = (): NodeJS.ProcessEnv => Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));

export const runGit: GitRun = (args, cwd) => {
  const r = spawnSync("git", ["-c", "core.quotepath=off", ...args], { cwd, env: gitEnv(), encoding: "utf8" });
  return { code: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? (r.error ? r.error.message : "") };
};

/**
 * A COMMIT RUNS BESIDE THE VESSEL, never on the thread that serves it: the pool's own hook starts a whole CLI and takes seconds. A
 * hand's own `git` (a test's) answers in place.
 */
const commitBeside = (git: GitRun, args: readonly string[], cwd: string): Promise<ReturnType<GitRun>> => git !== runGit ? Promise.resolve(git(args, cwd)) : new Promise((answer) => {
  const child = spawn("git", ["-c", "core.quotepath=off", ...args], { cwd, env: gitEnv(), stdio: ["ignore", "pipe", "pipe"] });
  let stdout = "", stderr = "";
  child.stdout.setEncoding("utf8").on("data", (part: string) => { stdout += part; });
  child.stderr.setEncoding("utf8").on("data", (part: string) => { stderr += part; });
  child.on("error", (error) => answer({ code: 1, stdout, stderr: error.message }));
  child.on("close", (code) => answer({ code: code ?? 1, stdout, stderr }));
});

/** The commit under way on each tree: git holds one index lock per tree, so a tree's next sitting waits for the one before. */
const sealing = new Map<string, Promise<void>>();
function oneAtATime(tree: string, seal: () => Promise<SeamReading>): Promise<SeamReading> {
  const at = resolve(tree), before = sealing.get(at), run = before === undefined ? seal() : before.then(seal);
  const rests = run.then(() => undefined, () => undefined);
  sealing.set(at, rests);
  void rests.then(() => { if (sealing.get(at) === rests) sealing.delete(at); });
  return run;
}
/** Resolves once every sitting's commit under way has ended: a vessel that goes down waits here. */
export async function sittingsSealed(): Promise<void> { while (sealing.size > 0) await Promise.all(sealing.values()); }

const poolHistoryStands = (pool: string): boolean => existsSync(join(pool, ".git"));
const standingPlanes = (pool: string): string[] => [
  ...WATCHED_PLANES.filter((p) => existsSync(join(pool, p))),
  ...facePrivateFolders(pool).filter((at) => at.layer !== TEMP_LAYER_DIR).map(facePrivateRel),
];

/**
 * STAGE A TREE'S PATHS, LOCKED FILES APART. Git refuses a whole `add` over one file it cannot open, and reads a folder it cannot
 * open as emptied, which would drop its files from history. So a complaint from git asks the disk which paths stay shut, and the
 * add runs again without them. A clean add walks nothing. Answers the pathspecs the commit names, and what stayed out.
 */
function stageOpen(git: GitRun, dir: string, paths: readonly string[]): { readonly added: ReturnType<GitRun>; readonly paths: readonly string[]; readonly out: readonly string[]; readonly left: NonNullable<SeamReading["left"]> } {
  const added = git(["add", "-A", "--", ...paths], dir);
  if (added.code === 0 && added.stderr === "") return { added, paths, out: [], left: [] };
  const left: Array<{ file: string; why: string }> = [];
  const visit = (at: string): void => {
    const why = lockedAt(at);
    // Git refuses an `add` that names an ignored path, even to exclude it, and an ignored file rides no commit anyway.
    if (why !== null) { if (git(["check-ignore", "-q", "--", relative(dir, at)], dir).code !== 0) left.push({ file: at, why }); return; }
    let entries;
    try { entries = readdirSync(at, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      if (entry.name === ".git" || entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) visit(join(at, entry.name));
      else if (entry.isFile() && lockedAt(join(at, entry.name)) !== null) visit(join(at, entry.name));
    }
  };
  for (const path of paths) if (!path.startsWith(":")) visit(resolve(dir, path));
  if (left.length === 0) return { added, paths, out: [], left };
  const out = left.map((l) => `:(exclude,literal)${relative(dir, l.file)}`);
  // The refused add may have staged a shut folder's files as removed: the index takes HEAD's word for them back.
  git(["reset", "-q", "--", ...left.map((l) => `:(literal)${relative(dir, l.file)}`)], dir);
  return { added: git(["add", "-A", "--", ...paths, ...out], dir), paths: [...paths, ...out], out, left };
}

/** The marks whose bag rests under `root`. */
const settledUnder = (root: string, settled: readonly SettledMark[]): SettledMark[] => {
  const under = resolve(root);
  return settled.filter((m) => { const at = resolve(m.root); return at === under || at.startsWith(under + sep); });
};

/** The commit's message arguments: the subject, and one line per bag under `root` whose files the close settled. */
function closeMessage(subject: string, root: string, settled: readonly SettledMark[]): string[] {
  const lines = settledTrailers(settledUnder(root, settled));
  return lines === "" ? ["-m", subject] : ["-m", subject, "-m", lines];
}

/**
 * NOTHING MOVED ON DISK, AND NO COMMIT VOUCHES YET: a bag whose files already say its document closes under one commit that moves no
 * file and names it, so the next start skips it. Once a commit vouches for the bag, a close that moved nothing commits nothing.
 */
async function nameUnmoved(subject: string, dir: string, paths: readonly string[], settled: readonly SettledMark[], git: GitRun, out: readonly string[] = []): Promise<SeamReading> {
  const unnamed = settledUnder(dir, settled).filter((m) => settledAt(dir, m, git) === null);
  const tracked = paths.filter((p) => git(["ls-files", "--", p], dir).stdout !== "");
  if (unnamed.length === 0 || tracked.length === 0) return { committed: false, why: "nothing-moved" };
  const done = await commitBeside(git, ["commit", "-q", "--allow-empty", ...closeMessage(subject, dir, unnamed), "--", ...tracked, ...out], dir);
  if (done.code !== 0) return { committed: false, why: "commit-refused", detail: firstLine(done.stderr || done.stdout) };
  return { committed: true, sha: git(["rev-parse", "HEAD"], dir).stdout.trim() };
}

/**
 * THE COMMIT SEAM: the pool's git history takes the watched planes as they stand, under `lar:///pool.closes.the-sitting/<close>`.
 * Nothing staged commits nothing; a pool with no history (`lares surface init` founds it) commits nothing, by name. The pool's
 * own hooks run: a seam never passes `--no-verify`.
 */
export async function poolCommitSeam(pool: string, close: SittingClose, git: GitRun = runGit, settled: readonly SettledMark[] = []): Promise<SeamReading> {
  if (!poolHistoryStands(pool)) return { committed: false, why: "no-pool-history" };
  const planes = standingPlanes(pool);
  if (planes.length === 0) return { committed: false, why: "nothing-moved" };
  const { added, out, left: shut } = stageOpen(git, pool, planes), left = shut.length > 0 ? { left: shut } : {};
  if (added.code !== 0) return { committed: false, why: "commit-refused", detail: firstLine(added.stderr), ...left };
  const subject = `${SITTING_CLOSE_PREFIX}${close} — the sitting closes at ${close}; the watched planes commit as they stand`;
  if (git(["diff", "--cached", "--quiet", "--", ...planes, ...out], pool).code === 0) return { ...await nameUnmoved(subject, pool, planes, settled, git, out), ...left };
  // The commit's pathspec names the planes whose index moved; a plane git holds no file for (an empty directory) stands out of it.
  const held = planes.filter((p) => git(["diff", "--cached", "--name-only", "--", p], pool).stdout.trim() !== "");
  const done = await commitBeside(git, ["commit", "-q", ...closeMessage(subject, pool, settled), "--", ...held, ...out], pool);
  if (done.code !== 0) return { committed: false, why: "commit-refused", detail: firstLine(done.stderr || done.stdout), ...left };
  return { committed: true, sha: git(["rev-parse", "HEAD"], pool).stdout.trim(), ...left };
}

/** What one tend of a pool's exclude block read: the block rewritten, already current, or no block (a pool `lares surface init`
 *  never made); and each file the pool's history still tracks that the house's rules now ignore. */
export interface ExcludeTending {
  readonly reading: "tended" | "current" | "unmade";
  readonly tracked: readonly string[];
}

/**
 * THE POOL KEEPS THE HOUSE'S IGNORE LIST: where `lares surface init` wrote the house's block into the pool's `.git/info/exclude`,
 * the block re-reads `HOUSE_IGNORED` (with `extra`, a realm pool's own lines) and rewrites only where it differs; the operator's
 * lines outside it stay as they stand. A pool with no block, or no history, stays as it stands: the tend founds nothing. A rule
 * stops nothing the history already tracks, so the tend names each such file; `git rm --cached` takes it out once.
 */
export function tendPoolExclude(pool: string, extra: readonly string[] = [], git: GitRun = runGit): ExcludeTending {
  const exclude = join(pool, ".git", "info", "exclude");
  let was: string;
  try { was = readFileSync(exclude, "utf8"); } catch { return { reading: "unmade", tracked: [] }; }
  if (!was.includes(POOL_EXCLUDE_OPEN)) return { reading: "unmade", tracked: [] };
  const now = withExcludeBlock(was, extra);
  if (now !== was) writeFileSync(exclude, now);
  const listed = git(["ls-files", "-z", "--cached", "--ignored", ...[...houseExcludeLines(), ...extra].flatMap((p) => ["-x", p])], pool);
  const tracked = listed.code === 0 ? listed.stdout.split("\0").filter((f) => f !== "") : [];
  return { reading: now === was ? "current" : "tended", tracked };
}

/** The log's line for one tend: silent where the block stood current and nothing ignored stays tracked. */
function tendingLine(name: string, t: ExcludeTending): string | null {
  const parts: string[] = [];
  if (t.reading === "tended") parts.push(`${name}: the house's ignore block in .git/info/exclude re-reads HOUSE_IGNORED`);
  if (t.tracked.length > 0) parts.push(`${name}: ${t.tracked.length} file(s) the house ignores stand tracked (${t.tracked.slice(0, 3).join(", ")}${t.tracked.length > 3 ? ", …" : ""}); \`git rm --cached\` takes each out once`);
  return parts.length === 0 ? null : parts.join("; ");
}

/** A lit face's pool tends its ignore block with no watch armed (a face lit beside the worn one has none): the same tend the arm runs, its line to `log`. */
export function tendLitFacePool(pool: string, name: string, log: (line: string) => void, git: GitRun = runGit): void {
  const line = tendingLine(name, tendPoolExclude(pool, [], git));
  if (line !== null) log(line);
}

const firstLine = (s: string): string => s.split("\n").find((l) => l.trim() !== "")?.trim() ?? "git answered nothing";

// ── the vessel's host over the worn face's pool ────────────────────────────────────────────────────────────────

/** `unechoed`: the watcher stands and its catch-up ran, and no event has yet echoed the cookie; an echo moves it to `live`. */
export type WatchState = "arming" | "catching-up" | "unechoed" | "live" | "inotify-dead" | "down";

export interface FacePoolPorts {
  /** The catch-up: the `liveLay` read of the whole pool. Runs at the arm, and as the final wave where no event could name what moved. */
  readonly catchUp: () => Promise<PourReading | void>;
  /** One settled wave: the touched files (absolute), each under a watched plane. */
  readonly wave: (files: readonly string[]) => Promise<void>;
  /** The files that wait on the disk for a wiki no reference found yet (absolute). */
  readonly waitingFor?: (slug: string) => readonly string[];
  /** The commit seam; absent, `poolCommitSeam`. */
  readonly commit?: (close: SittingClose) => Promise<SeamReading>;
}

export interface FacePoolWatchOptions {
  /** The worn face's root: `faces/<pet name>/`. */
  readonly pool: string;
  /** The pet name the pool's folder carries. Named, the arm's first step founds the pool's git tree where none stands
   *  (`ensurePoolTree`, the face pool's init); a standing tree stays as it stands. Absent, the arm founds nothing. */
  readonly owner?: string;
  readonly ports: FacePoolPorts;
  /** The bags the closing flush settled (`settled-mark.ts`), read as the commit forms. */
  readonly settled?: () => readonly SettledMark[];
  readonly log?: (line: string) => void;
  /** The watch backend; absent, `watchFolders`. */
  readonly watch?: (dir: string, opts: { recursive: boolean }, listener: WatchListener<string>) => FSWatcher;
  /** The backend's proof; absent, `cookieSelfTest`. */
  readonly cookie?: (dir: string, watcher: TreeWatch, stop?: AbortSignal) => Promise<boolean>;
  readonly git?: GitRun;
}

export interface FacePoolWatch {
  state(): WatchState;
  /** Settles once the arm's work ran: `live`, `unechoed`, `inotify-dead`, or `down` where a down came first. */
  readonly armed: Promise<WatchState>;
  /** The arm's catch-up, as it ran: what it poured (`PourReading`, null where the ports count nothing), or why it poured
   *  nothing (a fault, or a down that came first). Settles with `armed`. */
  readonly caughtUp: Promise<CatchUpOutcome>;
  /**
   * POUR AGAIN, once the arm ran and the waves in flight drained: the catch-up runs over the whole root once more and answers
   * as it ran. A wiki minted after the arm (a `wiki init` on the face already worn, whose wear remounts nothing) pours here,
   * so a settled wear reads the pour as it stands now. A down that came first answers why nothing ran.
   */
  pourAgain(): Promise<CatchUpOutcome>;
  /** A wiki stands that this root's files waited for: each waiting file rides the next wave, as an edit of it would. */
  wikiStands(slug: string): void;
  /**
   * THE WATCH STOPS HEARING: the watcher closes and the final wave drains (the whole root once where no event confirmed the
   * backend); the commit seam waits for `down`. A teardown hushes its producers first and seals the sitting once the shore's
   * flush wrote what the islands held, so the sitting that made an edit commits it. A second call answers the first's.
   */
  hush(): Promise<void>;
  /** The hush, then the commit seam. A second call answers the first's reading and runs nothing again. */
  down(close: SittingClose): Promise<SeamReading>;
  /**
   * THE HUSH, WITH THE COMMIT FOLLOWING BY ITSELF: a face that turns waits on no history. The words rest already, in the store and in
   * these files, so a vessel that dies before the commit ends loses none: the pool's next close commits them, and the next start looks at
   * each file, since no commit vouches for them yet. `sittingsSealed` waits the commits out.
   */
  leave(close: SittingClose): Promise<void>;
}

/** What an arm's catch-up did: it ran and poured (its reading, null where the ports count nothing), or it failed, by its words. */
export type CatchUpOutcome = { readonly ran: true; readonly reading: PourReading | null } | { readonly ran: false; readonly why: string };

/**
 * ARM THE WATCH over the worn face's pool. Hands back at once: nothing here blocks the composition that arms it. Its first step
 * off the boot path founds the pool's git tree where none stands (with `owner` named: `ensurePoolTree`), then tends the pool's
 * ignore block (`tendPoolExclude`), so no wave and no sitting's close reads a rule the house
 * added since the pool stood. A fault of the catch-up or a wave names itself in the log and the watch stands.
 */
export function armFacePoolWatch(o: FacePoolWatchOptions): FacePoolWatch {
  const git = o.git ?? runGit;
  return armSeat({
    root: o.pool, ports: o.ports,
    log: o.log ?? ((line: string) => console.log(`[faces] ${line}`)),
    ...(o.watch ? { watch: o.watch } : {}), ...(o.cookie ? { cookie: o.cookie } : {}),
    accepts: (rel) => {
      const own = facePrivatePlaceOf(rel);
      return own !== null ? own.layer === "personal" && rel.length > facePrivateRel(own).length : WATCHED_PLANES.some((at) => rel.startsWith(`${at}/`) && rel.length > at.length + 1);
    },
    prepare: (log) => {
      if (o.owner !== undefined) { const founded = poolTreeLine(ensurePoolTree(o.pool, { face: o.owner })); if (founded !== null) log(founded); }
      const line = tendingLine("the face pool", tendPoolExclude(o.pool, [], git)); if (line !== null) log(line);
    },
    commit: o.ports.commit ?? ((c: SittingClose) => { const settled = o.settled?.(); return oneAtATime(o.pool, () => poolCommitSeam(o.pool, c, git, settled)); }),
    covers: [...WATCHED_PLANES, "<realm>/wikis/<wiki>/personal"].join(", "),
  });
}

// ── a shared wiki's workspace as a pool ────────────────────────────────────────────────────────────────────────

/**
 * A SHARED WIKI'S WORKSPACE SERVES AS A POOL (cabal-realm#/the-working-layer). A wiki's workspace mirror rests in ONE folder whichever
 * face wears: `<root>/realms/<realm pet name>/wikis/<slug>/` in the realm that holds it, or the workspace its share entry names (`<root>/workspaces/<name>`, bound by
 * the host shim: `workspace=<name>=<dir>`, `LARES_WORKSPACES`). The vessel holds the face pool's seat over that folder: the whole
 * folder watched, each settle an unattended INGEST wave in the wiki's own working layer, the commit seam at each sitting's close.
 *
 * THE SEAT FOUNDS NO HISTORY. The folder's history rests in the ONE tree of the entity root holding it: a realm wiki folder's realm
 * root (`realms/<realm pet name>/`, founded as the mount lays a folder in it and at each re-stand's heal: `ensurePoolTree`,
 * `healPoolTrees`), or a bound workspace's own top (`lares surface init`); the seat reads that tree where it stands, and commits
 * the folder's own paths alone. Where none stands the folder serves as a plain
 * mirror: the waves still land, and the seam reads `no-pool-history` by name. Several faces share the copy, so the seam's subject names no face.
 */

/** The top folders a workspace holds that ride no wave and no commit: `recovery/`, the temp layer. */
export const WORKSPACE_SKIP: readonly string[] = ["recovery", "rendered", TEMP_LAYER_DIR];

/** The subject a workspace's sitting closes under: a `lar:` subject that names the close and never a face. */
export const WORKSPACE_CLOSE_PREFIX = "lar:///workspace.closes.the-sitting/";

/** The pathspecs a workspace's seam stages: the whole folder but its skipped tops. A top the tree's own excludes already ignore
 *  takes no pathspec: git refuses an `add` that names an ignored path, even to exclude it. */
const workspacePaths = (dir: string, git: GitRun): string[] =>
  [".", ...WORKSPACE_SKIP.filter((d) => git(["check-ignore", "-q", "--no-index", `${d}/x`], dir).code !== 0).map((d) => `:(exclude)${d}`)];

/**
 * THE WORKSPACE'S COMMIT SEAM: the tree at `tree` (the entity root holding the folder: the realm root, or the folder's own top)
 * takes the folder as it stands (but its skipped tops), its own paths alone, under `lar:///workspace.closes.the-sitting/<close>`,
 * authored by the tree's local author. Nothing staged commits nothing. Where no history stands at `tree` it commits nothing, by
 * name: no tree stands there yet, or the folder rests inside another history (a workspace bound in the checkout), which the vessel
 * never commits into. The tree's own hooks run: never `--no-verify`.
 */
export async function workspaceCommitSeam(dir: string, close: SittingClose, git: GitRun = runGit, tree: string = dir, settled: readonly SettledMark[] = []): Promise<SeamReading> {
  if (!poolHistoryStands(tree)) return { committed: false, why: "no-pool-history" };
  const { added, paths, out, left: shut } = stageOpen(git, dir, workspacePaths(dir, git)), left = shut.length > 0 ? { left: shut } : {};
  if (added.code !== 0) return { committed: false, why: "commit-refused", detail: firstLine(added.stderr), ...left };
  const subject = `${WORKSPACE_CLOSE_PREFIX}${close} — the sitting closes at ${close}; the workspace commits as it stands`;
  if (git(["diff", "--cached", "--quiet", "--", ...paths], dir).code === 0) return { ...await nameUnmoved(subject, dir, ["."], settled, git, out), ...left };
  const done = await commitBeside(git, ["commit", "-q", ...closeMessage(subject, dir, settled), "--", ...paths], dir);
  if (done.code !== 0) return { committed: false, why: "commit-refused", detail: firstLine(done.stderr || done.stdout), ...left };
  return { committed: true, sha: git(["rev-parse", "HEAD"], dir).stdout.trim(), ...left };
}

export interface WorkspaceWatchOptions {
  /** The workspace folder: `<root>/realms/<realm pet name>/wikis/<slug>`, or `<root>/workspaces/<name>` where a share entry names one. */
  readonly workspace: string;
  /** How the log names the folder: the workspace's name, or the wiki's slug for a default workspace. */
  readonly name: string;
  /** The entity root whose one tree holds the folder's history: a realm wiki folder's realm root. Absent: the folder's own top
   *  (a bound workspace). */
  readonly tree?: string;
  /** As {@link FacePoolWatchOptions.settled}. */
  readonly settled?: () => readonly SettledMark[];
  readonly ports: FacePoolPorts;
  readonly log?: (line: string) => void;
  readonly watch?: FacePoolWatchOptions["watch"];
  readonly cookie?: FacePoolWatchOptions["cookie"];
  readonly git?: GitRun;
}

/**
 * ARM THE WATCH over a shared wiki's workspace folder, the same seat a face pool takes. Hands back at once; off the boot path it
 * reads whether the folder's tree stands (naming a plain mirror where none does) and tends its ignore block, then the watch, the cookie and the catch-up.
 * Every file of the folder wakes a wave but the house's ignore list, its skipped tops and editor litter. The down runs the final
 * wave, then the workspace's commit seam.
 */
export function armWorkspaceWatch(o: WorkspaceWatchOptions): FacePoolWatch {
  const git = o.git ?? runGit;
  const tree = o.tree ?? o.workspace;
  const log = o.log ?? ((line: string) => console.log(`[workspaces] ${line}`));
  return armSeat({
    root: o.workspace, ports: o.ports, log,
    ...(o.watch ? { watch: o.watch } : {}), ...(o.cookie ? { cookie: o.cookie } : {}),
    accepts: (rel) => !(rel.includes("/") && WORKSPACE_SKIP.includes(rel.split("/")[0] ?? "")),
    prepare: () => {
      if (!poolHistoryStands(tree)) { log(`${o.name}: no git tree stands at ${tree} (\`lares surface init\` founds one); it serves as a plain mirror, and its seam commits nothing`); return; }
      const line = tendingLine(o.name, tendPoolExclude(tree, tree === o.workspace ? WORKSPACE_EXCLUDE_LINES : REALM_EXCLUDE_LINES, git));
      if (line !== null) log(line);
    },
    commit: o.ports.commit ?? ((c: SittingClose) => { const settled = o.settled?.(); return oneAtATime(tree, () => workspaceCommitSeam(o.workspace, c, git, tree, settled)); }),
    covers: `the workspace ${o.name}`,
  });
}

// ── a household's checkout as a pool ───────────────────────────────────────────────────────────────────────────

/**
 * THE CHECKOUT KEEPS ITS OWN HISTORY: the vessel never commits into a repository checkout. Its git diff carries each disk edit's
 * signature, and the person's own commit records it; every checkout seam (the canon source, each `wikis/<slug>`) reads this.
 */
export const CHECKOUT_SEAM: SeamReading = { committed: false, why: "checkout-history" };

export interface CheckoutWatchOptions {
  /** The canon source standing in a checkout: its `bags/`, one holding folder per slug. */
  readonly bags: string;
  readonly ports: FacePoolPorts;
  readonly log?: (line: string) => void;
  readonly watch?: FacePoolWatchOptions["watch"];
  readonly cookie?: FacePoolWatchOptions["cookie"];
}

/**
 * ARM THE WATCH over a household's canon source (floor-design §4: a disk event only hints), the same seat a face pool takes. Hands
 * back at once; off the boot path the watch, the cookie and the catch-up run, so an edit made while no vessel watched reaches the
 * floor before the watch reads live. Every file under a holding folder hints but the house's ignore list and editor litter. The
 * down runs the final pass, then the checkout seam, which commits nothing (`CHECKOUT_SEAM`).
 */
export function armCheckoutWatch(o: CheckoutWatchOptions): FacePoolWatch {
  return armSeat({
    root: o.bags, ports: o.ports,
    log: o.log ?? ((line: string) => console.log(`[checkout] ${line}`)),
    ...(o.watch ? { watch: o.watch } : {}), ...(o.cookie ? { cookie: o.cookie } : {}),
    accepts: (rel) => rel.includes("/"),
    commit: o.ports.commit ?? (async () => CHECKOUT_SEAM),
    covers: "the checkout's canon source",
  });
}

/**
 * THE FLOOR STANDS BEFORE A POUR COMPARES AGAINST IT (what "same" means at ingest): a file equal to the record the floor answers
 * beneath an empty layer writes nothing, so a pour that reads before the floor moves beneath it writes that file live, and the
 * live entry outlasts the cut. These ports hold the catch-up and every wave behind `floor` (the checkout floor's catch-up cut).
 * The catch-up waits inside the seat's one queue, so a wave hinted meanwhile buffers and drains after it. A floor that failed frees them all the same: they then compare against what stands.
 */
export function pourBehindFloor<P extends Pick<FacePoolPorts, "catchUp" | "wave">>(ports: P, floor: Promise<unknown>): P {
  const stood = floor.then(() => undefined, () => undefined);
  return { ...ports, catchUp: async () => { await stood; return ports.catchUp(); }, wave: async (files: readonly string[]) => { await stood; return ports.wave(files); } };
}

// ── the one seat both hosts take ───────────────────────────────────────────────────────────────────────────────

interface SeatOptions {
  readonly root: string;
  readonly ports: FacePoolPorts;
  readonly log: (line: string) => void;
  readonly watch?: FacePoolWatchOptions["watch"];
  readonly cookie?: FacePoolWatchOptions["cookie"];
  /** Whether a path (posix, relative to the root, already past the house's noise) opens a wave. */
  readonly accepts: (rel: string) => boolean;
  /** The first step off the boot path, before every wave: the pool's exclude block re-reads the house's list here. */
  readonly prepare?: (log: (line: string) => void) => void;
  readonly commit: (close: SittingClose) => Promise<SeamReading>;
  /** What the live line names the watch stands over. */
  readonly covers: string;
}

function armSeat(o: SeatOptions): FacePoolWatch {
  const log = o.log;
  let state: WatchState = "arming";
  let watcher: TreeWatch | null = null;
  let hushing: Promise<void> | null = null;
  let downing: Promise<SeamReading> | null = null;
  /** Whether an event ever echoed the cookie: the proof that this backend names what moves. */
  let echoed = false;
  const cookieStop = new AbortController();
  const fault = (what: string) => (e: unknown): void => log(`${what} faulted: ${e instanceof Error ? e.message : String(e)}`);
  const seat = drainSeat({ wave: (files) => o.ports.wave(files), onFault: fault("a wave") });

  const onEvent: WatchListener<string> = (_event, filename) => {
    if (!filename || state === "down") return;
    const rel = filename.toString().split(sep).join("/");
    if (isWatchNoise(rel) || !o.accepts(rel)) return;
    seat.hint(isAbsolute(rel) ? rel : join(o.root, ...rel.split("/")));
  };

  let caught: CatchUpOutcome = { ran: false, why: `the watch over ${o.root} stood down before its catch-up ran` };

  const armed = (async (): Promise<WatchState> => {
    // Off the boot path: the arm's caller already holds its handle when this first step runs.
    await Promise.resolve();
    if (o.prepare) { try { o.prepare(log); } catch (e) { fault("the tend of the pool's ignore block")(e); } }
    // `state` moves under a down that lands mid-arm: each step reads it afresh.
    const now = (): WatchState => state;
    if (now() === "down") return now();
    // THE COOKIE ANSWERS WHEN AN EVENT ANSWERS IT, and the arm never waits on it: the catch-up reads the whole tree either
    // way. An echo confirms the backend; the watcher's error or close names it dead; silence leaves it `unechoed`.
    let stood = false;
    try {
      mkdirSync(o.root, { recursive: true });
      const stale = clearStaleCookies(o.root);
      if (stale > 0) log(`cleared ${stale} watch cookie(s) an earlier life left under ${o.root}`);
      watcher = o.watch ? o.watch(o.root, { recursive: true }, onEvent) : watchFolders(o.root, onEvent, (name) => name === ".git" || name.startsWith(".lararium-projection"));
      watcher.on("error", (e: Error) => { if (now() !== "down") { state = "inotify-dead"; log(`inotify-dead: the watch over ${o.root} failed (${e.message}); no poll stands, and the seam reads the whole pool once`); } });
      stood = true;
      const armedWatcher = watcher;
      void (o.cookie ?? ((d, w, stop) => cookieSelfTest(d, w, stop, o.watch && ((at) => o.watch!(at, { recursive: false }, () => {})))))(o.root, armedWatcher, cookieStop.signal).then((live) => {
        if (now() === "down") return;
        if (live) { echoed = true; if (now() === "unechoed") { state = "live"; log(`the watch over ${o.root} echoed its cookie: its backend names what moves`); } return; }
        if (watcher === armedWatcher) { watcher.close(); watcher = null; }
        if (now() !== "inotify-dead") log(`inotify-dead: the watch over ${o.root} closed before any event echoed (WSL2 /mnt emits none: keep the house on ext4); no poll stands, and the seam reads the whole pool once`);
        state = "inotify-dead";
      }, (e: unknown) => fault("the watch's cookie")(e));
      // An injected or already-answered cookie lands before the catch-up starts.
      await Promise.resolve(); await Promise.resolve();
    } catch (e) {
      log(`the watch over ${o.root} would not stand (${e instanceof Error ? e.message : String(e)})`);
    }
    if (now() === "down") return now();
    if (!stood) {
      watcher?.close();
      watcher = null;
      state = "inotify-dead";
    } else if (now() !== "inotify-dead") state = "catching-up";
    // The arm's catch-up rides the seat's one queue: an event during it buffers, and its wave drains after.
    try { caught = { ran: true, reading: (await seat.exclusive(() => o.ports.catchUp())) ?? null }; }
    catch (e) { caught = { ran: false, why: e instanceof Error ? e.message : String(e) }; fault("the wear's catch-up")(e); }
    // A CATCH-UP THAT FAILED NEVER READS AS A POUR: the watch stands for the waves to come, and its line and its `caughtUp`
    // both name the failure, so a founding that asks what poured reads it.
    if (now() === "catching-up") {
      state = echoed ? "live" : "unechoed";
      const echo = echoed ? "" : "; no event has echoed its cookie yet, so the close reads the whole pool once unless one does";
      log(caught.ran ? `the watch stands over ${o.root} (${o.covers})${echo}` : `the watch stands over ${o.root} (${o.covers}), but its catch-up poured nothing: ${caught.why}${echo}`);
    }
    return now();
  })();

  const hush = (): Promise<void> => (hushing ??= (async (): Promise<void> => {
    const stood = await armed.catch(() => "inotify-dead" as const);
    state = "down";
    cookieStop.abort();
    watcher?.close();
    watcher = null;
    seat.close();
    // THE FINAL WAVE, behind every wave and re-pour ahead of it in the one queue: what stands buffered drains; where no
    // event could name what moved, the whole pool reads once.
    // A backend no event ever confirmed names nothing it missed, so its close reads the whole pool as a dead one's does.
    if (stood === "inotify-dead" || !echoed) { await seat.flush(); try { await seat.exclusive(() => o.ports.catchUp()); } catch (e) { fault("the final catch-up")(e); } }
    else await seat.flush();
  })());

  return {
    state: () => state,
    armed,
    caughtUp: armed.then(() => caught, (e: unknown): CatchUpOutcome => ({ ran: false, why: e instanceof Error ? e.message : String(e) })),
    pourAgain() {
      // THE RE-POUR RIDES THE ONE QUEUE: it starts once the waves ahead of it drain, and no wave and no stand-down starts
      // until it ends; a second ask queues behind the first and runs its own over what then stands.
      return armed.catch(() => undefined).then(() => seat.flush().catch(() => undefined)).then(() => seat.exclusive(async (): Promise<CatchUpOutcome> => {
        if (state === "down") return { ran: false, why: `the watch over ${o.root} stood down before the pour ran again` };
        try { return { ran: true, reading: (await o.ports.catchUp()) ?? null }; }
        catch (e) { fault("the pour run again")(e); return { ran: false, why: e instanceof Error ? e.message : String(e) }; }
      }));
    },
    wikiStands(slug) { if (state !== "down") for (const file of o.ports.waitingFor?.(slug) ?? []) seat.hint(file); },
    hush,
    async down(close) { await hush(); return seal(close); },
    async leave(close) { await hush(); void seal(close); },
  };

  function seal(close: SittingClose): Promise<SeamReading> {
    return (downing ??= (async (): Promise<SeamReading> => {
      const reading = await o.commit(close).catch((e: unknown): SeamReading =>
        ({ committed: false, why: "commit-refused", detail: e instanceof Error ? e.message : String(e) }));
      log(reading.committed ? `the sitting closes at ${close}: the pool commits ${reading.sha.slice(0, 12)}`
        : reading.why === "commit-refused" ? `the sitting closes at ${close}: the pool's commit refused (${reading.detail})`
        : `the sitting closes at ${close}: the pool commits nothing (${reading.why})`);
      for (const l of reading.left ?? []) log(`stays out of the pool's commit: ${l.file} (${l.why})`);
      return reading;
    })());
  }
}

// The vessel's ports over the worn face's pool stand beside the ingest machinery (`poolIngestPorts`, `ingest-scan`): each wave
// lands as an unattended INGEST wave, and a conflict, a vanish and a personal-layer file go to the disk shore's look.
