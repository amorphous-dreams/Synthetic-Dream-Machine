#!/usr/bin/env node
// THE HAND RUNS A RELEASE, NOT THE TREE. `pnpm run build:host` ends here: the built tree lands whole under
// $LARES_HOUSE/cli/<content hash>, answers a smoke, and `cli/current` moves to it by one rename. The release carries
// the code Node loads; its `.checkout` link keeps every data read (bags, tools, git, the shim) on the tree.
// ROLLBACK, in $LARES_HOUSE/cli: ln -sfn "$(readlink previous)" next && mv -T next current
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { surfaceValue } from "./host-house.mjs";

export const KEEP = 3;
const BIN = "packages/lares-cli/bin/lares.mjs";
// What never runs, by path inside the checkout: each package's own sources (`dist/src` DOES run), tests, and the web surface.
const SKIP = (path) => /(^|\/)(node_modules|tests|\.git)$|^packages\/(lararium-web|[^/]+\/src)$|\.tsbuildinfo$/.test(path);

/**
 * The host house root, as the shim reads it (tools/host-house.mjs `surfaceValue`): `LARES_HOUSE` from the environment, else
 * the last plain line of the surface env file under `home`; null where neither names an absolute path.
 */
export function houseRoot(env = process.env, home = env.HOME) {
  const named = surfaceValue("LARES_HOUSE", { ...env, HOME: home });
  return named.startsWith("/") ? named : null;
}

function digest(root, tops) {
  const hash = createHash("sha256").update(root);
  const walk = (path) => {
    const stat = lstatSync(path);
    hash.update(`\0${relative(root, path)}\0`);
    if (stat.isSymbolicLink()) hash.update(readlinkSync(path));
    else if (stat.isFile()) hash.update(readFileSync(path));
    else for (const name of readdirSync(path).sort()) if (!SKIP(relative(root, join(path, name)))) walk(join(path, name));
  };
  for (const top of tops) walk(join(root, top));
  return hash.digest("hex").slice(0, 16);
}

// A RELEASE CARRIES WHAT NODE LOADS, never a tool's cache: vitest and vite keep theirs under node_modules, and a hard link
// there pins each cache file the tool later replaces, so the release would hold every stale byte (2.7G at 837964641f3ce7ca).
const MODULE_CACHES = [".vitest-cache", ".vite", ".cache"];

/** Every `node_modules` the workspace holds, relative to the checkout. */
const moduleDirs = (root) => ["", ...readdirSync(join(root, "packages")).map((p) => `packages/${p}`), "TiddlyWiki5"]
  .map((d) => join(d, "node_modules")).filter((d) => existsSync(join(root, d)));

// Hard links cost no disk and are safe for files an installer or git REPLACES. `dist` gets real copies: tsc rewrites in place.
function link(from, to) {
  try { execFileSync("cp", ["-al", from, to], { stdio: "ignore" }); }
  catch { rmSync(to, { recursive: true, force: true }); execFileSync("cp", ["-a", from, to]); }
}

/**
 * The release answers `help` from a scratch home before `current` moves. The wait ends on that process's own exit and no
 * clock cuts it: a release that never answers holds the cut open, and `current` stays where it stood.
 */
export function smoke(release, run = execFileSync) {
  const scratch = mkdtempSync(join(tmpdir(), "lares-smoke-"));
  try {
    run(process.execPath, [join(release, BIN), "help"], { env: { ...process.env, HOME: scratch, LAR_ROOT: scratch }, stdio: ["ignore", "ignore", "pipe"] });
  } finally { rmSync(scratch, { recursive: true, force: true }); }
}

/** Move the link `name` onto `target` by one rename, so a reader finds the prior release or the new one. */
function point(cli, name, target) {
  const next = join(cli, `.${name}-${process.pid}`);
  rmSync(next, { force: true });
  symlinkSync(target, next);
  renameSync(next, join(cli, name));
}

const linked = (path) => { try { return readlinkSync(path); } catch { return null; } };

/** Every path a live process stands on (working directory, open files, argv); null where no /proc answers. */
function livePaths() {
  const read = (take) => { try { return take(); } catch { return []; } }; // a process that ended, or another user's
  if (!existsSync("/proc/self/cwd")) return null;
  return readdirSync("/proc").filter((pid) => /^\d+$/.test(pid)).flatMap((pid) => [
    linked(`/proc/${pid}/cwd`),
    ...read(() => readdirSync(`/proc/${pid}/fd`).map((fd) => linked(`/proc/${pid}/fd/${fd}`))),
    ...read(() => readFileSync(`/proc/${pid}/cmdline`, "utf8").split("\0")),
  ]).filter(Boolean);
}

export function cutRelease(checkout, house, { check = smoke, keep = KEEP } = {}) {
  const root = realpathSync(checkout), cli = join(house, "cli");
  const copied = ["packages", "package.json", "pnpm-workspace.yaml", "pnpm-lock.yaml"].filter((p) => existsSync(join(root, p)));
  const engine = existsSync(join(root, "TiddlyWiki5")) ? ["TiddlyWiki5"] : [];
  const name = digest(root, [...copied, ...engine]);
  const release = join(cli, name);
  if (!existsSync(release)) {
    mkdirSync(cli, { recursive: true });
    const staging = mkdtempSync(join(cli, ".staging-"));
    try {
      for (const top of copied) cpSync(join(root, top), join(staging, top), { recursive: true, verbatimSymlinks: true, filter: (from) => !SKIP(relative(root, from)) });
      for (const top of engine) { mkdirSync(join(staging, top)); for (const n of readdirSync(join(root, top))) if (!SKIP(`${top}/${n}`)) link(join(root, top, n), join(staging, top, n)); }
      for (const dir of moduleDirs(root)) if (existsSync(join(staging, dir, ".."))) link(join(root, dir), join(staging, dir));
      for (const dir of moduleDirs(root)) for (const cache of MODULE_CACHES) rmSync(join(staging, dir, cache), { recursive: true, force: true });
      symlinkSync(root, join(staging, ".checkout"));
      check(staging);
      renameSync(staging, release);
    } finally { rmSync(staging, { recursive: true, force: true }); }
  } else check(release);

  const was = linked(join(cli, "current"));
  if (was !== null && was !== name) point(cli, "previous", was);
  point(cli, "current", name);

  // The cut order rests in a file, so retention counts releases and reads no clock.
  const ledger = join(cli, "cuts");
  const cuts = [...(existsSync(ledger) ? readFileSync(ledger, "utf8").split("\n") : []).filter((n) => n && n !== name), name];
  // A release stays while `current`, `previous` or a live process holds it; the count may run past `keep` meanwhile.
  const previous = linked(join(cli, "previous")), live = livePaths(), home = realpathSync(cli);
  const held = (n) => n === name || n === previous || live === null || live.some((p) => `${p}/`.startsWith(`${join(home, n)}/`));
  while (cuts.length > keep) {
    const at = cuts.findIndex((n) => !held(n));
    if (at < 0) break;
    rmSync(join(cli, cuts.splice(at, 1)[0]), { recursive: true, force: true });
  }
  writeFileSync(ledger, `${cuts.join("\n")}\n`);
  return { name, release, previous };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const checkout = resolve(process.argv[2] ?? ".");
  const house = houseRoot();
  // A BENCH NEVER MOVES THE HAND: a linked worktree holds `.git` as a file, and only the main checkout cuts.
  const bench = existsSync(join(checkout, ".git")) && lstatSync(join(checkout, ".git")).isFile();
  if (bench || house === null) console.log(`[cli-release] no release cut: ${bench ? "a linked worktree never moves the operator's `lares`" : "no LARES_HOUSE named"}`);
  else {
    const { name, previous } = cutRelease(checkout, house);
    console.log(`[cli-release] ${join(house, "cli", "current")} -> ${name}${previous ? ` (previous ${previous})` : ""}`);
  }
}
