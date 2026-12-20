#!/usr/bin/env node
/**
 * build-cache — an incremental build cache on the bench volume, keyed by each package's source hash.
 *
 *   node tools/build-cache.mjs build [--host] [--repo <dir>]        build every workspace package (`--host`: the web package aside), a
 *                                                    package whose sources did not move restoring from the cache
 *   node tools/build-cache.mjs vendor                the TW5 vendor render, restored where the submodule's bytes did not move
 *
 * THE KEY. One package's key folds its own tracked bytes (every file `git ls-files` names under it, plus its TW5 vendor blob,
 * the one untracked input a build reads), the keys of the workspace packages it depends on (a dependent's dist reads its
 * upstream's dist), the lockfile, the node version and this tool's own format. A moved byte anywhere upstream moves every key
 * downstream, so a hit names a dist built from exactly these inputs.
 *
 * THE CACHE. `$LARES_BUILD_CACHE`, else `$LARES_HOUSE/cache/build` (the surface env file names LARES_HOUSE), else none: with
 * no cache named every package builds plain, as before. An entry holds the package's output dirs (`OUT_DIRS`) and every tracked file its build
 * rewrote, saved by COPY once on a miss. A hit seats `dist/` by COPY too, never by hardlink: a body that runs its compiler
 * in place outside this tool (`tsc -p`, `pnpm -r build`) rewrites a linked file through its shared inode and poisons the
 * entry for every later bench (2026-12-14: a mesh entry served a cap-burned dist to sources still carrying the caps). The
 * files its build rewrote replay by copy, so the tracked tree carries them as a build would have left them. A MISS removes
 * `dist/` BEFORE the build runs, so its own rewrite lands on fresh files.
 *
 * THE KEEP. Each write trims its package's entries to the `KEEP` its USE LEDGER names first (lar:///ha.ka.ba/kina/forge-build-cache-never-evicts:
 * 83 tw5 entries once held 2.0 GB). The ledger (`.uses` in the package's entry dir) lists keys in the order the cache last
 * used them: a write and a hit each move their key to its front, so causal use orders the keep, never a clock (no-global-now:
 * an mtime an attacker sets moves nothing). The entry a write just made always stays; an entry the ledger never named sorts
 * last. A temp entry another build still writes stays out of the count.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { surfaceValue } from "./host-house.mjs";

export const FORMAT = "build-cache/keyed-by-source+root-outs+out-dirs";

/**
 * The untracked dirs a package build writes, each seated and saved whole. `dist-plugin/` holds the tw5 skins' module manifests, which
 * `build:heleuma` reads after a hit: while an entry held `dist/` alone, every landing that hit the tw5 cache refused at its bake
 * (2026-12-20, `[skin-windows] MISSING`).
 */
export const OUT_DIRS = ["dist", "dist-plugin"];
/** Outputs a package build writes outside its own directory: the web build's Pronaos receipt rides its entry, so a hit seats it beside `dist/`. */
export const ROOT_OUTS = { "lararium-web": [".pronaos-build/pronaos-artifact.json"] };
const TOOLS = dirname(fileURLToPath(import.meta.url));

/** The cache root the environment names, or null where none stands. */
export function cacheRoot(env = process.env) {
  const named = env.LARES_BUILD_CACHE?.trim();
  if (named) return resolve(named);
  const house = surfaceValue("LARES_HOUSE", env);
  return house ? join(house, "cache", "build") : null;
}

const git = (cwd, args) => spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 1 << 28 });

/**
 * THE TREE A KEY READS. A key folds bytes a tree holds; the tree reads either a checkout's disk (`worktreeOf`) or a commit in
 * a git dir (`headTreeOf`), so trunk's head computes its keys through the same key function a bench does. Each reader answers
 * `packageDirs()`, `read(rel)` (bytes, or a throw where the tree holds none), `tracked(prefix)` (the sorted tracked paths),
 * `vendorFiles(dir)` (the rendered TW5 vendor's names, or null) and `submodule()` (the TiddlyWiki5 commit, or null).
 */
export function worktreeOf(repo) {
  return {
    packageDirs: () => readdirSync(join(repo, "packages"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name),
    read: (rel) => readFileSync(join(repo, rel)),
    tracked: (prefix) => { const listed = git(repo, ["ls-files", "-z", "--", prefix]); return listed.status === 0 ? listed.stdout.split("\0").filter(Boolean).sort() : []; },
    vendorFiles: (dir) => { const at = join(repo, "packages", dir, "tw5-core"); return existsSync(at) ? readdirSync(at).sort() : null; },
    submodule: () => { const sub = git(repo, ["-C", "TiddlyWiki5", "rev-parse", "HEAD"]); return sub.status === 0 ? sub.stdout.trim() : null; },
  };
}
/** A commit's tree in a git dir (a bare mirror serves): its blobs read through one `cat-file --batch` per prefix; the TW5
 *  vendor, untracked in every tree, reads from the cache's own vendor entry for the commit's vendor key (`vendorRoot`). */
export function headTreeOf(gitDir, rev, { vendorRoot = null } = {}) {
  const g = (args, input) => spawnSync("git", ["--git-dir", gitDir, ...args], { input, maxBuffer: 1 << 30 });
  const parsed = g(["rev-parse", "--verify", "-q", `${rev}^{commit}`]);
  if (parsed.status !== 0) throw new Error(`${rev} names no commit in ${gitDir}`);
  const commit = parsed.stdout.toString().trim();
  const listed = g(["ls-tree", "-r", "-z", "--full-tree", commit]);
  if (listed.status !== 0) throw new Error(`the tree of ${commit} will not list in ${gitDir}`);
  const entries = new Map();
  for (const line of listed.stdout.toString("utf8").split("\0").filter(Boolean)) {
    const tab = line.indexOf("\t"), [, type, sha] = line.slice(0, tab).split(" ");
    entries.set(line.slice(tab + 1), { type, sha });
  }
  const blobs = new Map();
  const load = (paths) => {
    const want = paths.filter((p) => !blobs.has(p) && entries.get(p)?.type === "blob");
    if (want.length === 0) return;
    const out = g(["cat-file", "--batch"], want.map((p) => `${entries.get(p).sha}\n`).join(""));
    if (out.status !== 0) throw new Error(`the blobs of ${commit} will not read in ${gitDir}`);
    let at = 0;
    for (const p of want) {
      const nl = out.stdout.indexOf(10, at);
      const size = Number(out.stdout.subarray(at, nl).toString().split(" ")[2]);
      blobs.set(p, out.stdout.subarray(nl + 1, nl + 1 + size));
      at = nl + 1 + size + 1;
    }
  };
  let vendorDir;
  const tree = {
    commit,
    packageDirs: () => [...new Set([...entries.keys()].filter((p) => p.startsWith("packages/")).map((p) => p.split("/")[1]))],
    read: (rel) => {
      const vendor = /^packages\/([^/]+)\/tw5-core\/([^/]+)$/.exec(rel);
      if (vendor && tree.vendorFiles(vendor[1])) return readFileSync(join(vendorDir, vendor[2]));
      load([rel]);
      if (!blobs.has(rel)) throw new Error(`${rel} rests in no blob of ${commit}`);
      return blobs.get(rel);
    },
    tracked: (prefix) => { const under = [...entries.keys()].filter((p) => p.startsWith(`${prefix}/`) && entries.get(p).type === "blob").sort(); load(under); return under; },
    vendorFiles: (dir) => {
      if (dir !== "lararium-tw5" || !vendorRoot) return null;
      vendorDir ??= join(vendorRoot, "tw5-vendor", vendorKey(tree), "tw5-core");
      return existsSync(vendorDir) ? readdirSync(vendorDir).sort() : null;
    },
    submodule: () => (entries.get("TiddlyWiki5")?.type === "commit" ? entries.get("TiddlyWiki5").sha : null),
  };
  return tree;
}
const treeOf = (repo) => (typeof repo === "string" ? worktreeOf(repo) : repo);

/** Every workspace package under `packages/` that carries a build script: { dir, name, deps: [dir...] }, in a build order
 *  (a package after every workspace package it depends on). `repo` names a checkout, or a tree reader stands in its place. */
export function workspacePackages(repo, { host = false } = {}) {
  const tree = treeOf(repo);
  const all = [];
  for (const dir of tree.packageDirs()) {
    let pkg;
    try { pkg = JSON.parse(tree.read(`packages/${dir}/package.json`).toString("utf8")); } catch { continue; }
    if (typeof pkg.name !== "string") continue;
    all.push({ dir, name: pkg.name, build: pkg.scripts?.build ?? null, wants: Object.keys({ ...pkg.dependencies, ...pkg.devDependencies, ...pkg.optionalDependencies, ...pkg.peerDependencies }) });
  }
  const byName = new Map(all.map((p) => [p.name, p]));
  const withDeps = all.map((p) => ({ ...p, deps: p.wants.filter((n) => byName.has(n)).map((n) => byName.get(n).dir) }));
  const ordered = [], seen = new Set();
  const visit = (p, trail) => {
    if (seen.has(p.dir)) return;
    if (trail.includes(p.dir)) throw new Error(`build-cache: a workspace dependency cycle through ${[...trail, p.dir].join(" -> ")}`);
    for (const d of p.deps) visit(withDeps.find((q) => q.dir === d), [...trail, p.dir]);
    seen.add(p.dir); ordered.push(p);
  };
  for (const p of [...withDeps].sort((a, b) => (a.dir < b.dir ? -1 : 1))) visit(p, []);
  return ordered.filter((p) => p.build && !(host && p.name === "@lararium/web"));
}

/** The digest of one package's own inputs: path and bytes of every tracked file under it, plus its vendor blob. */
export function ownDigest(repo, dir) {
  const tree = treeOf(repo);
  const h = createHash("sha256");
  const add = (rel) => { try { h.update(rel); h.update("\0"); h.update(tree.read(rel)); h.update("\0"); } catch { h.update(`${rel}:absent\0`); } };
  for (const f of tree.tracked(`packages/${dir}`)) add(f);
  for (const f of tree.vendorFiles(dir) ?? []) add(`packages/${dir}/tw5-core/${f}`);
  return h.digest("hex");
}

/** Every package's key, folding its upstream keys; `packages` come in build order. */
export function keysOf(repo, packages, { node = process.version, own = ownDigest } = {}) {
  let lock = "";
  try { lock = createHash("sha256").update(treeOf(repo).read("pnpm-lock.yaml")).digest("hex"); } catch { /* none */ }
  const keys = {};
  for (const p of packages) {
    const h = createHash("sha256");
    h.update(`${FORMAT}\0${node}\0${lock}\0${p.dir}\0${p.build}\0${own(repo, p.dir)}\0`);
    for (const d of p.deps) if (keys[d]) h.update(`dep:${d}:${keys[d]}\0`);
    keys[p.dir] = h.digest("hex");
  }
  return keys;
}

/** The files under a package a build moved or made, outside dist, node_modules and the vendor blob: tracked files it rewrote,
 *  new files, and the IGNORED generated sources a typecheck later reads (`src/*.generated.ts` and the like). */
export function movedFiles(repo, dir) {
  const r = git(repo, ["status", "--porcelain", "-z", "--untracked-files=all", "--ignored=matching", "--", `packages/${dir}`]);
  if (r.status !== 0) return [];
  const outs = (ROOT_OUTS[dir] ?? []).filter((f) => existsSync(join(repo, f)));
  return outs.concat(r.stdout.split("\0").filter(Boolean).map((l) => l.slice(3)).filter((f) => !/(^|\/)(dist|dist-plugin|node_modules|tw5-core)\//.test(f) && !f.endsWith("/") && existsSync(join(repo, f))));
}

const entryOf = (root, dir, key) => join(root, dir, key);

/** The entries each package keeps: enough for the benches standing at once on nearby heads, few enough to stay small. */
export const KEEP = 4;

/** The use ledger's file in a package's entry dir: its keys, the latest use first. */
export const USES = ".uses";
/** The keys a package's ledger names, the latest use first; an absent or broken ledger names none. */
export function usesOf(dir) {
  try { const uses = JSON.parse(readFileSync(join(dir, USES), "utf8")); return Array.isArray(uses) ? uses.filter((k) => typeof k === "string") : []; } catch { return []; }
}
/** Move a key to the ledger's front, written whole by rename; two builds racing lose at most one move, and a lost move costs a
 *  rebuild, never a byte the cache alone holds. */
export function used(dir, key) {
  try {
    mkdirSync(dir, { recursive: true });
    const tmp = join(dir, `${USES}.tmp-${process.pid}`);
    writeFileSync(tmp, JSON.stringify([key, ...usesOf(dir).filter((k) => k !== key)]));
    renameSync(tmp, join(dir, USES));
  } catch { /* an unwritable ledger orders nothing new; the trim still keeps the fresh entry */ }
}
/** Trim one package's entry dir to the `keep` entries its use ledger names first, `fresh` (the entry just written) always among
 *  them, an entry the ledger never named last; returns the names removed. */
export function trim(dir, keep = KEEP, fresh = null) {
  let names;
  try { names = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.includes(".tmp-")).map((e) => e.name); } catch { return []; }
  const order = usesOf(dir), rank = (name) => (name === fresh ? -1 : order.includes(name) ? order.indexOf(name) : order.length);
  names.sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1));
  const gone = names.slice(keep);
  for (const name of gone) rmSync(join(dir, name), { recursive: true, force: true });
  return gone;
}

/** Seat a hit: `dist/` copied (an inode the bench owns alone), the rewritten files replayed. */
export function restore(repo, dir, entry) {
  for (const out of OUT_DIRS) {
    const seat = join(repo, "packages", dir, out);
    rmSync(seat, { recursive: true, force: true });
    if (existsSync(join(entry, out))) cpSync(join(entry, out), seat, { recursive: true });
  }
  const manifest = join(entry, "files.json");
  for (const f of existsSync(manifest) ? JSON.parse(readFileSync(manifest, "utf8")) : []) {
    const to = join(repo, f);
    mkdirSync(dirname(to), { recursive: true });
    cpSync(join(entry, "files", f), to);
  }
}

/** Save a miss's output by copy, into a temp name renamed whole so a half-written entry never reads as a hit. */
export function save(repo, dir, entry, moved) {
  const tmp = `${entry}.tmp-${process.pid}`;
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  for (const out of OUT_DIRS) {
    const made = join(repo, "packages", dir, out);
    if (existsSync(made)) cpSync(made, join(tmp, out), { recursive: true });
  }
  for (const f of moved) { mkdirSync(dirname(join(tmp, "files", f)), { recursive: true }); cpSync(join(repo, f), join(tmp, "files", f)); }
  writeFileSync(join(tmp, "files.json"), JSON.stringify(moved));
  rmSync(entry, { recursive: true, force: true });
  renameSync(tmp, entry);
}

/**
 * The build: each package, in order, restored on a hit and built (then saved) on a miss. `exec(p)` runs one package's build and
 * returns an exit code; the result lists what each package did. A red package stops the run.
 */
export function buildAll({ repo, packages, root, exec, say = console.log, keys = keysOf(repo, packages) }) {
  const did = [];
  for (const p of packages) {
    const entry = root ? entryOf(root, p.dir, keys[p.dir]) : null;
    // AN ENTRY WITH NO `dist/` NAMES NO BUILD: a tree that left mid-build once saved one, and every later cut seated nothing (2026-12-20).
    if (entry && existsSync(join(entry, "files.json")) && existsSync(join(entry, "dist"))) {
      restore(repo, p.dir, entry);
      used(join(root, p.dir), keys[p.dir]);
      say(`build-cache: ${p.name} HIT ${keys[p.dir].slice(0, 12)} (sources did not move; build skipped)`);
      did.push({ dir: p.dir, hit: true, code: 0 });
      continue;
    }
    for (const out of OUT_DIRS) rmSync(join(repo, "packages", p.dir, out), { recursive: true, force: true });
    say(`build-cache: ${p.name} MISS ${keys[p.dir].slice(0, 12)}${root ? "" : " (no cache named)"}`);
    const code = exec(p);
    did.push({ dir: p.dir, hit: false, code });
    if (code !== 0) return { code, did };
    if (!existsSync(join(repo, "packages", p.dir, "dist"))) {
      say(`build-cache: ${p.name} answered green and left no dist/ (its tree may have left under it); nothing saved`);
      return { code: 1, did };
    }
    if (entry) {
      try { save(repo, p.dir, entry, movedFiles(repo, p.dir)); used(join(root, p.dir), keys[p.dir]); } catch (err) { say(`build-cache: ${p.name} not saved (${err.message})`); }
      const gone = trim(join(root, p.dir), KEEP, keys[p.dir]);
      if (gone.length) say(`build-cache: ${p.name} trimmed ${gone.length} entr${gone.length === 1 ? "y" : "ies"} its use ledger names past the keep (keeps ${KEEP})`);
    }
  }
  return { code: 0, did };
}

/** The TW5 vendor render, restored where the submodule's bytes (and the render script) did not move. */
export function vendorKey(repo) {
  const tree = treeOf(repo);
  const h = createHash("sha256");
  h.update(`${FORMAT}\0vendor\0${process.version}\0`);
  h.update(tree.submodule() ?? "no-submodule-rev");
  for (const rel of ["packages/lararium-tw5/scripts/build-tw5-vendor.ts", "packages/lararium-tw5/package.json"]) { try { h.update(tree.read(rel)); } catch { /* absent */ } }
  return h.digest("hex");
}
export function vendor({ repo, root, exec, say = console.log }) {
  const tw5 = join(repo, "packages", "lararium-tw5");
  const key = vendorKey(repo);
  const entry = root ? join(root, "tw5-vendor", key) : null;
  const outs = ["tw5-core"], files = ["src/generated-tw5-version.ts"];
  if (entry && existsSync(join(entry, "done"))) {
    rmSync(join(tw5, "tw5-core"), { recursive: true, force: true });
    cpSync(join(entry, "tw5-core"), join(tw5, "tw5-core"), { recursive: true });
    for (const f of files) cpSync(join(entry, f), join(tw5, f));
    used(join(root, "tw5-vendor"), key);
    say(`build-cache: tw5 vendor HIT ${key.slice(0, 12)} (the submodule did not move; render skipped)`);
    return 0;
  }
  rmSync(join(tw5, "tw5-core"), { recursive: true, force: true });
  say(`build-cache: tw5 vendor MISS ${key.slice(0, 12)}${root ? "" : " (no cache named)"}`);
  const code = exec();
  if (code === 0 && entry && existsSync(join(tw5, "tw5-core"))) {
    try {
      const tmp = `${entry}.tmp-${process.pid}`;
      rmSync(tmp, { recursive: true, force: true });
      for (const o of outs) cpSync(join(tw5, o), join(tmp, o), { recursive: true });
      for (const f of files) { mkdirSync(dirname(join(tmp, f)), { recursive: true }); cpSync(join(tw5, f), join(tmp, f)); }
      writeFileSync(join(tmp, "done"), "1");
      rmSync(entry, { recursive: true, force: true });
      renameSync(tmp, entry);
      used(join(root, "tw5-vendor"), key);
    } catch (err) { say(`build-cache: tw5 vendor not saved (${err.message})`); }
    const gone = trim(join(root, "tw5-vendor"), KEEP, key);
    if (gone.length) say(`build-cache: tw5 vendor trimmed ${gone.length} entr${gone.length === 1 ? "y" : "ies"} its use ledger names past the keep (keeps ${KEEP})`);
  }
  return code;
}

/** The bytes a dir holds, its subdirs summed; an unreadable entry counts nothing. */
function bytesUnder(path) {
  try {
    const st = statSync(path);
    if (!st.isDirectory()) return st.size;
    return readdirSync(path).reduce((n, name) => n + bytesUnder(join(path, name)), 0);
  } catch { return 0; }
}
/**
 * THE CACHE SHEDS WHAT NO STANDING HEAD CAN USE (kīnā forge-build-cache-never-evicts): each standing tree's package keys and
 * vendor key name the entries a build there would hit, and each trunk head (`heads`: `{ gitDir, rev }`, trunk's head in its
 * mirror, which no bench stands on) names its keys through the same key function, read off its commit (`headTreeOf`). Every
 * other entry leaves, whatever clock it carries; a temp entry another build still writes stays. One line names what left. A
 * tree or head whose keys will not read keeps every entry (no key set reads whole).
 */
export function evictUnheld({ root, trees, heads = [], say = console.log }) {
  if (!root || !existsSync(root)) return { evicted: 0, bytes: 0 };
  const held = new Set();
  const readers = [...trees.map((tree) => [tree, () => tree]), ...heads.map(({ gitDir, rev }) => [`${gitDir}@${rev}`, () => headTreeOf(gitDir, rev, { vendorRoot: root })])];
  for (const [name, open] of readers) {
    try {
      const tree = open();
      for (const key of Object.values(keysOf(tree, workspacePackages(tree)))) held.add(key);
      held.add(vendorKey(tree));
    } catch (err) { say(`build-cache: every entry stays (the keys of ${name} will not read: ${err.message})`); return { evicted: 0, bytes: 0 }; }
  }
  let evicted = 0, bytes = 0;
  for (const pkg of readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory())) {
    const dir = join(root, pkg.name);
    for (const name of readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.includes(".tmp-")).map((e) => e.name)) {
      if (held.has(name)) continue;
      bytes += bytesUnder(join(dir, name));
      rmSync(join(dir, name), { recursive: true, force: true });
      evicted++;
    }
  }
  if (evicted > 0) say(`build-cache: evicted ${evicted} entr${evicted === 1 ? "y" : "ies"} no standing head can use (${(bytes / 1048576).toFixed(1)} MB freed)`);
  return { evicted, bytes };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [verb, ...args] = process.argv.slice(2);
  const at = args.indexOf("--repo");
  const rest = at === -1 ? args : args.filter((_, i) => i !== at && i !== at + 1);
  const repo = at === -1 ? resolve(TOOLS, "..") : resolve(args[at + 1] ?? ".");
  const root = cacheRoot();
  const sh = (cmd, args, cwd) => spawnSync(cmd, args, { cwd, stdio: "inherit" }).status ?? 1;
  if (verb === "build") {
    const host = rest.includes("--host");
    const packages = workspacePackages(repo, { host });
    const r = buildAll({ repo, packages, root, exec: (p) => sh("pnpm", ["--filter", p.name, "build"], repo) });
    if (r.code !== 0) process.exit(r.code);
    process.exit(sh("node", [join(TOOLS, "stamp-build.mjs"), repo], repo));
  } else if (verb === "vendor") {
    process.exit(vendor({ repo, root, exec: () => sh("npm", ["run", "build:tw5-vendor"], join(repo, "packages", "lararium-tw5")) }));
  } else { console.error("usage: node tools/build-cache.mjs build [--host] | vendor"); process.exit(2); }
}
