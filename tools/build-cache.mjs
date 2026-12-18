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
 * no cache named every package builds plain, as before. An entry holds the package's `dist/` and every tracked file its build
 * rewrote, saved by COPY once on a miss. A hit seats `dist/` by COPY too, never by hardlink: a body that runs its compiler
 * in place outside this tool (`tsc -p`, `pnpm -r build`) rewrites a linked file through its shared inode and poisons the
 * entry for every later bench (2026-12-14: a mesh entry served a cap-burned dist to sources still carrying the caps). The
 * files its build rewrote replay by copy, so the tracked tree carries them as a build would have left them. A MISS removes
 * `dist/` BEFORE the build runs, so its own rewrite lands on fresh files.
 *
 * THE KEEP. Each write trims its package's entries to the newest `KEEP` (lar:///ha.ka.ba/kina/forge-build-cache-never-evicts:
 * 83 tw5 entries once held 2.0 GB). An entry's mtime orders them, never a deadline: the write sets it, a hit renews it, and the
 * entry a write just made always stays. A temp entry another build still writes stays out of the count.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { surfaceValue } from "./host-house.mjs";

export const FORMAT = "build-cache/keyed-by-source+root-outs";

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

/** Every workspace package under `packages/` that carries a build script: { dir, name, deps: [dir...] }, in a build order
 *  (a package after every workspace package it depends on). */
export function workspacePackages(repo, { host = false } = {}) {
  const root = join(repo, "packages");
  const all = [];
  for (const e of readdirSync(root, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    let pkg;
    try { pkg = JSON.parse(readFileSync(join(root, e.name, "package.json"), "utf8")); } catch { continue; }
    if (typeof pkg.name !== "string") continue;
    all.push({ dir: e.name, name: pkg.name, build: pkg.scripts?.build ?? null, wants: Object.keys({ ...pkg.dependencies, ...pkg.devDependencies, ...pkg.optionalDependencies, ...pkg.peerDependencies }) });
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
  const h = createHash("sha256");
  const listed = git(repo, ["ls-files", "-z", "--", `packages/${dir}`]);
  const files = listed.status === 0 ? listed.stdout.split("\0").filter(Boolean).sort() : [];
  const add = (rel) => { try { h.update(rel); h.update("\0"); h.update(readFileSync(join(repo, rel))); h.update("\0"); } catch { h.update(`${rel}:absent\0`); } };
  for (const f of files) add(f);
  const vendor = join(repo, "packages", dir, "tw5-core");
  if (existsSync(vendor)) for (const f of readdirSync(vendor).sort()) add(relative(repo, join(vendor, f)));
  return h.digest("hex");
}

/** Every package's key, folding its upstream keys; `packages` come in build order. */
export function keysOf(repo, packages, { node = process.version, own = ownDigest } = {}) {
  let lock = "";
  try { lock = createHash("sha256").update(readFileSync(join(repo, "pnpm-lock.yaml"))).digest("hex"); } catch { /* none */ }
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
  return outs.concat(r.stdout.split("\0").filter(Boolean).map((l) => l.slice(3)).filter((f) => !/(^|\/)(dist|node_modules|tw5-core)\//.test(f) && !f.endsWith("/") && existsSync(join(repo, f))));
}

const entryOf = (root, dir, key) => join(root, dir, key);

/** The entries each package keeps: enough for the benches standing at once on nearby heads, few enough to stay small. */
export const KEEP = 4;

/** Trim one package's entry dir to its newest `keep` entries by mtime, `fresh` (the entry just written) always among them; returns the names removed. */
export function trim(dir, keep = KEEP, fresh = null) {
  let aged;
  try {
    aged = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.includes(".tmp-")).map((e) => {
      try { return [e.name, statSync(join(dir, e.name)).mtimeMs]; } catch { return null; }
    }).filter(Boolean);
  } catch { return []; }
  aged.sort((a, b) => (a[0] === fresh ? -1 : b[0] === fresh ? 1 : b[1] - a[1] || (a[0] < b[0] ? 1 : -1)));
  const gone = aged.slice(keep).map(([name]) => name);
  for (const name of gone) rmSync(join(dir, name), { recursive: true, force: true });
  return gone;
}
/** A hit renews its entry's place in the keep order; an entry another trim just took reads as no renewal. */
const renew = (entry) => { try { const now = new Date(); utimesSync(entry, now, now); } catch { /* gone: the restore already read it */ } };

/** Seat a hit: `dist/` copied (an inode the bench owns alone), the rewritten files replayed. */
export function restore(repo, dir, entry) {
  const dist = join(repo, "packages", dir, "dist");
  rmSync(dist, { recursive: true, force: true });
  if (existsSync(join(entry, "dist"))) cpSync(join(entry, "dist"), dist, { recursive: true });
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
  const dist = join(repo, "packages", dir, "dist");
  if (existsSync(dist)) cpSync(dist, join(tmp, "dist"), { recursive: true });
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
    if (entry && existsSync(join(entry, "files.json"))) {
      restore(repo, p.dir, entry);
      renew(entry);
      say(`build-cache: ${p.name} HIT ${keys[p.dir].slice(0, 12)} (sources did not move; build skipped)`);
      did.push({ dir: p.dir, hit: true, code: 0 });
      continue;
    }
    rmSync(join(repo, "packages", p.dir, "dist"), { recursive: true, force: true });
    say(`build-cache: ${p.name} MISS ${keys[p.dir].slice(0, 12)}${root ? "" : " (no cache named)"}`);
    const code = exec(p);
    did.push({ dir: p.dir, hit: false, code });
    if (code !== 0) return { code, did };
    if (entry) {
      try { save(repo, p.dir, entry, movedFiles(repo, p.dir)); } catch (err) { say(`build-cache: ${p.name} not saved (${err.message})`); }
      const gone = trim(join(root, p.dir), KEEP, keys[p.dir]);
      if (gone.length) say(`build-cache: ${p.name} trimmed ${gone.length} older entr${gone.length === 1 ? "y" : "ies"} (keeps ${KEEP})`);
    }
  }
  return { code: 0, did };
}

/** The TW5 vendor render, restored where the submodule's bytes (and the render script) did not move. */
export function vendorKey(repo) {
  const h = createHash("sha256");
  h.update(`${FORMAT}\0vendor\0${process.version}\0`);
  const sub = git(repo, ["-C", "TiddlyWiki5", "rev-parse", "HEAD"]);
  h.update(sub.status === 0 ? sub.stdout.trim() : "no-submodule-rev");
  for (const rel of ["packages/lararium-tw5/scripts/build-tw5-vendor.ts", "packages/lararium-tw5/package.json"]) { try { h.update(readFileSync(join(repo, rel))); } catch { /* absent */ } }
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
    renew(entry);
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
    } catch (err) { say(`build-cache: tw5 vendor not saved (${err.message})`); }
    const gone = trim(join(root, "tw5-vendor"), KEEP, key);
    if (gone.length) say(`build-cache: tw5 vendor trimmed ${gone.length} older entr${gone.length === 1 ? "y" : "ies"} (keeps ${KEEP})`);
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
 * vendor key name the entries a build there would hit; each package's newest write stays too (trunk's head, which no bench
 * stands on, builds the newest). Every other entry leaves; a temp entry another build still writes stays. One line names
 * what left. A tree whose keys will not read keeps every entry (no key set reads whole).
 */
export function evictUnheld({ root, trees, say = console.log }) {
  if (!root || !existsSync(root)) return { evicted: 0, bytes: 0 };
  const held = new Set();
  for (const tree of trees) {
    try {
      for (const key of Object.values(keysOf(tree, workspacePackages(tree)))) held.add(key);
      held.add(vendorKey(tree));
    } catch (err) { say(`build-cache: every entry stays (the keys of ${tree} will not read: ${err.message})`); return { evicted: 0, bytes: 0 }; }
  }
  let evicted = 0, bytes = 0;
  for (const pkg of readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory())) {
    const dir = join(root, pkg.name);
    const entries = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.includes(".tmp-")).map((e) => {
      try { return [e.name, statSync(join(dir, e.name)).mtimeMs]; } catch { return null; }
    }).filter(Boolean).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1));
    for (const [name] of entries.slice(1)) {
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
