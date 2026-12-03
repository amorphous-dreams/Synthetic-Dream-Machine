#!/usr/bin/env node
/** Prepare a detached checkout from inputs, then compile its generated package outputs. */
import { copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readlinkSync, readdirSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { assertDisk } from './disk-guard.mjs';
import { stampWasm, wasmStampBody } from './stamp-build.mjs';
import { treeSharedInodes } from './module-inodes.mjs';
import { enterFloor } from './floor-held.mjs';

export const USAGE_EXISTING = 'usage: provision-worktree.mjs --existing <worktree>';
export const USAGE_SOURCE_ONLY = 'usage: provision-worktree.mjs --source-only <empty-dir> [--branch <name>] [--base <ref>]';
export const USAGE = `usage: provision-worktree.mjs <empty-dir>  |  ${USAGE_EXISTING}  (an existing branch worktree: submodules, its own offline frozen pnpm install, then the grammar wasm and the TW5 vendor)  |  ${USAGE_SOURCE_ONLY}  (a tasked spirit's bench: the tracked tree alone)`;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WASM = 'tree-sitter-memetic-wikitext';
const canNest = (a, b) => b === a || b.startsWith(a + sep);

function physicalDestination(path) {
  let parent = path;
  const tail = [];
  while (!existsSync(parent)) { tail.unshift(dirname(parent) === parent ? '' : pathPart(parent)); parent = dirname(parent); }
  return resolve(realpathSync(parent), ...tail);
}
function pathPart(path) { return path.slice(dirname(path).length + (dirname(path) === '/' ? 0 : 1)); }

export function assertDestination(source, destination) {
  const src = realpathSync(source);
  const dst = physicalDestination(resolve(destination));
  if (canNest(src, dst) || canNest(dst, src)) throw new Error('destination overlaps the source tree');
  if (existsSync(destination)) {
    if (!statSync(destination).isDirectory()) throw new Error('destination is not a directory');
    if (readdirSync(destination).length) throw new Error('destination must be empty');
  }
  return resolve(destination);
}

function defaultRun(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')}: ${(result.stderr || result.stdout || result.error?.message || result.status).trim()}`);
  return result.stdout;
}
function copy(source, destination, rel, log, options = {}) {
  const from = join(source, rel), to = join(destination, rel);
  if (!existsSync(from)) throw new Error(`required input absent: ${from}`);
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to, { recursive: true, force: true, dereference: false, ...options });
  log(`COPIED ${rel} from ${from}`);
}
/** Mirror a tree with COPIED files: each lane file holds its own inode, so a write in one tree never reaches another. */
function copyTree(from, to) {
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const a = join(from, entry.name), b = join(to, entry.name);
    if (entry.isSymbolicLink()) symlinkSync(readlinkSync(a), b);
    else if (entry.isDirectory()) copyTree(a, b);
    else copyFileSync(a, b);
  }
}
/** A lane shares no writable inode with the store, the main checkout or another lane: a regular file under a module farm
 *  carrying a second link refuses by name (the one walk the test door and the launcher also run). */
function assertNoSharedInodes(destination) {
  const refusal = treeSharedInodes(destination);
  if (refusal) throw new Error(refusal);
}
function* linksUnder(path) {
  if (!existsSync(path)) return;
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    const child = join(path, entry.name);
    if (entry.isSymbolicLink()) yield child;
    else if (entry.isDirectory()) yield* linksUnder(child);
  }
}
function linkTarget(link) {
  const target = resolve(dirname(link), readlinkSync(link));
  try { return realpathSync(target); }
  catch { return target; } // A dangling link still carries a target that may name the source.
}
function sourceLinks(source, destination) {
  return [...linksUnder(destination)].filter(link => canNest(source, linkTarget(link)));
}
function assertNoSourceLinks(source, destination) {
  const leaks = sourceLinks(source, destination);
  if (leaks.length) throw new Error(`${leaks.length} destination symlink(s) still resolve into source tree: ${leaks.map(link => relative(destination, link)).join(', ')}`);
}
function relinkModules(source, destination, rel) {
  let rewritten = 0;
  for (const link of linksUnder(join(destination, rel))) {
    const target = linkTarget(link);
    if (!canNest(source, target)) continue;
    const mapped = join(destination, relative(source, target));
    rmSync(link);
    symlinkSync(relative(dirname(link), mapped) || '.', link); // a link naming its own parent maps to '.', never ''
    rewritten++;
  }
  return rewritten;
}
function packageOrder(destination) {
  const base = join(destination, 'packages');
  const packages = readdirSync(base).filter(name => existsSync(join(base, name, 'tsconfig.build.json')));
  const byName = new Map(packages.map(dir => [JSON.parse(readFileSync(join(base, dir, 'package.json'), 'utf8')).name, dir]));
  const ordered = [], visiting = new Set(), visited = new Set();
  function visit(dir) {
    if (visited.has(dir)) return;
    if (visiting.has(dir)) throw new Error(`workspace dependency cycle at ${dir}`);
    visiting.add(dir);
    const pkg = JSON.parse(readFileSync(join(base, dir, 'package.json'), 'utf8'));
    for (const name of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) {
      const dep = byName.get(name);
      if (dep) visit(dep);
    }
    visiting.delete(dir); visited.add(dir); ordered.push(dir);
  }
  for (const dir of packages.sort()) visit(dir);
  return ordered;
}

/** Seat the two submodules a build reads. `protocol.file.allow=always` lets git clone from the local module objects (git refuses the
 *  `file` transport by default, which leaves a bare `git worktree add` bench without TiddlyWiki5 and so without `pnpm install`). */
function initSubmodules({ source, destination, run, log }) {
  // Borrow the objects the source already holds (its own .git, or the common dir when the source is a linked tree),
  // so a new tree does not clone them again.
  let common = join(source, '.git');
  try { common = resolve(source, run('git', ['-C', source, 'rev-parse', '--git-common-dir'], source).trim()); } catch { /* the plain .git stands in */ }
  for (const name of ['TiddlyWiki5', 'mempalace']) {
    // A submodule checked out with its own .git directory (mempalace in the main checkout) holds its objects there, not under modules/.
    const objects = [join(source, '.git/modules', name), join(common, 'modules', name), join(source, name, '.git'), join(dirname(common), name, '.git')].find(dir => existsSync(join(dir, 'objects')));
    const plain = ['-c', 'protocol.file.allow=always', '-C', destination, 'submodule', 'update', '--init', '--', name];
    if (!objects) {
      log(`SUBMODULE ${name}: no local module objects stand; the clone dials the network`);
      run('git', plain, destination);
      continue;
    }
    try {
      run('git', ['-c', 'protocol.file.allow=always', '-C', destination, 'submodule', 'update', '--init', '--reference', objects, '--', name], destination);
      log(`SUBMODULE ${name}: cloned against ${objects}`);
    } catch (error) {
      // A reference clone can still dial the network for objects the reference lacks; name it, retry plain, never fail on it.
      log(`SUBMODULE ${name}: reference clone refused (${error.message.split('\n')[0]}); retrying plain, which dials the network`);
      run('git', plain, destination);
    }
  }
}

/** Where a tree's pnpm links must stay its own: a symlinked node_modules reaches into another tree (main's), and a write through it lands there. */
function modulePathsOf(tree) {
  const paths = ['node_modules', 'tests/node_modules', 'TiddlyWiki5/node_modules'];
  const base = join(tree, 'packages');
  if (existsSync(base)) for (const name of readdirSync(base)) paths.push(`packages/${name}/node_modules`);
  return paths;
}
function assertNoLinkedModules(tree) {
  for (const rel of modulePathsOf(tree)) {
    let stat = null;
    try { stat = lstatSync(join(tree, rel)); } catch { /* absent */ }
    if (stat?.isSymbolicLink()) throw new Error(`${rel} is a symlink to ${readlinkSync(join(tree, rel))}: a write through it lands in another tree. Remove it (\`rm ${join(tree, rel)}\`) and run \`node tools/provision-worktree.mjs --existing ${tree}\` again`);
  }
}

/** The seed's identity: a digest over each store version's index (pnpm keeps every package's record there), so a rebuilt
 *  image that fetched more packages reads as a different seed. */
function seedIdentity(storeSeed) {
  const hash = createHash('sha256');
  for (const name of readdirSync(storeSeed).filter((n) => /^v\d+$/.test(n)).sort()) {
    const index = join(storeSeed, name, 'index.db');
    hash.update(`${name}\0`);
    if (existsSync(index)) hash.update(readFileSync(index));
  }
  return hash.digest('hex');
}

const SEED_STAMP = '.forge-seed';

/** The bench volume holds one pnpm store beside the benches, so every bench installs by hardlink from it. A provision copies the
 *  image's store there (a hardlink cannot cross from the image layer) and stamps it with the seed's identity; a later one finds
 *  the stamp matching and copies nothing. A store whose stamp differs or stands absent (pnpm minted it bare on an offline
 *  refusal, or an older image seeded it) takes the seed whole: a hardlinked bench keeps its inodes when the old store leaves.
 *  The copy lands under a private name and renames in, so two benches racing for the seed leave one whole store. */
function seatVolumeStore({ store, storeSeed, log }) {
  if (!store || !storeSeed || !existsSync(storeSeed)) return false;
  const identity = seedIdentity(storeSeed);
  const stamp = join(store, SEED_STAMP);
  if (existsSync(stamp) && readFileSync(stamp, 'utf8').trim() === identity) return false;
  mkdirSync(dirname(store), { recursive: true });
  const staging = `${store}.seeding-${process.pid}`;
  const stale = `${store}.stale-${process.pid}`;
  rmSync(staging, { recursive: true, force: true });
  cpSync(storeSeed, staging, { recursive: true });
  writeFileSync(join(staging, SEED_STAMP), `${identity}\n`);
  const replacing = existsSync(store);
  try {
    if (replacing) renameSync(store, stale);
    renameSync(staging, store);
  } catch (error) { rmSync(staging, { recursive: true, force: true }); if (!existsSync(store)) throw error; return false; }
  rmSync(stale, { recursive: true, force: true });
  log(`SEEDED ${store} from ${storeSeed} (the volume store the benches hardlink from${replacing ? '; the unstamped or older store left' : ''})`);
  return true;
}

/** Provision a branch worktree that already exists (`git worktree add`): seat its submodules, fill its OWN node_modules from the
 *  pnpm store, offline and frozen, then seat the grammar wasm and the TW5 vendor its first build reads. It refuses a
 *  node_modules that links elsewhere, and it never hand-links another tree's modules. */
export function provisionExisting({ worktree, run = defaultRun, log = console.log, guard = assertDisk, grammarSeed = process.env.LARES_FORGE_GRAMMAR?.trim() || '/opt/forge-grammar', store = process.env.pnpm_config_store_dir?.trim() || null, storeSeed = process.env.LARES_FORGE_STORE_SEED?.trim() || '/opt/forge-pnpm-store' }) {
  if (!worktree) throw new Error(USAGE_EXISTING);
  if (!existsSync(worktree) || !statSync(worktree).isDirectory()) throw new Error(`${worktree} is no directory; create it first: git worktree add <path> -b <branch> origin/develop`);
  worktree = realpathSync(worktree);
  const top = realpathSync(run('git', ['-C', worktree, 'rev-parse', '--show-toplevel'], worktree).trim());
  if (top !== worktree) throw new Error(`${worktree} is no git worktree root (git reports ${top})`);
  assertNoLinkedModules(worktree);
  guard();
  const common = resolve(worktree, run('git', ['-C', worktree, 'rev-parse', '--git-common-dir'], worktree).trim());
  initSubmodules({ source: dirname(common), destination: worktree, run, log });
  // The default import method hardlinks out of the volume store (same filesystem as the bench): each bench shares inodes with
  // that store by design, so no shared-inode refusal stands here.
  if (store?.startsWith('/') || store?.includes(sep)) seatVolumeStore({ store, storeSeed, log });
  run('pnpm', ['install', '--frozen-lockfile', '--offline'], worktree);
  log('INSTALLED node_modules by pnpm install --frozen-lockfile --offline (hardlinks from the store)');
  assertNoLinkedModules(worktree);
  if (!existsSync(join(worktree, 'node_modules'))) throw new Error('pnpm install left no root node_modules');
  seatBuildInputs({ tree: worktree, run, log, grammarSeed });
  return { worktree };
}

/** The forge image carries the grammar wasm built once on a glibc that fits the tree-sitter CLI (Dockerfile.forge, stage
 *  forge-grammar), with the stamp body that binds it to the grammar's C sources. A bench whose own sources digest to the same
 *  `src` line takes the wasm and stamps it, so provisioning never runs build:wasm; a bench that edited the grammar, or an
 *  image holding no seed, returns false and builds where its toolchain fits. */
function seatGrammarSeed({ tree, grammar, grammarSeed }) {
  if (!grammarSeed) return false;
  const seedWasm = join(grammarSeed, 'tree-sitter-memetic_wikitext.wasm');
  let seedStamp;
  try { seedStamp = readFileSync(join(grammarSeed, 'stamp'), 'utf8'); } catch { return false; }
  if (!existsSync(seedWasm)) return false;
  const target = join(tree, grammar, 'tree-sitter-memetic_wikitext.wasm');
  for (const name of readdirSync(join(tree, grammar)).filter(n => n.endsWith('.wasm'))) rmSync(join(tree, grammar, name), { force: true });
  copyFileSync(seedWasm, target);
  if (wasmStampBody(tree, WASM, 'tree-sitter-memetic_wikitext.wasm') !== seedStamp) { rmSync(target, { force: true }); return false; }
  stampWasm(tree, WASM);
  return true;
}

/** THE INPUTS A FIRST BUILD READS AND NO PACKAGE BUILD MAKES: the grammar wasm (kept where its stamp still binds it to the
 *  grammar's sources, built otherwise) and the TW5 vendor blob, rendered from the tree's own submodule. A floor bench
 *  provisioned whole then builds whole on its first run. */
function seatBuildInputs({ tree, run, log, grammarSeed }) {
  const grammar = `packages/${WASM}`;
  const stamp = join(tree, `node_modules/.lares-build/wasm/${WASM}`);
  const wasms = () => readdirSync(join(tree, grammar)).filter(name => name.endsWith('.wasm'));
  const standing = wasms();
  const stamped = standing.length === 1 && existsSync(stamp) && readFileSync(stamp, 'utf8') === wasmStampBody(tree, WASM, standing[0]);
  if (stamped) log(`KEPT ${grammar} wasm (its stamp binds it to the grammar's sources)`);
  else if (seatGrammarSeed({ tree, grammar, grammarSeed })) log(`SEATED ${grammar} wasm from the image's seed ${grammarSeed} (its stamp binds it to this tree's grammar sources); build:wasm skipped`);
  else {
    for (const name of standing) rmSync(join(tree, grammar, name), { force: true });
    run('pnpm', ['run', 'build:wasm'], join(tree, grammar));
    if (wasms().length !== 1) throw new Error('build:wasm left no single grammar wasm');
    log(`BUILT ${grammar} wasm (build:wasm)`);
  }
  const tw5 = join(tree, 'packages/lararium-tw5');
  rmSync(join(tw5, 'tw5-core'), { recursive: true, force: true });
  run('npm', ['run', 'build:tw5-vendor'], tw5);
  if (!existsSync(join(tw5, 'tw5-core'))) throw new Error('build:tw5-vendor left no packages/lararium-tw5/tw5-core');
  log('BUILT packages/lararium-tw5 TW5 vendor from the tree\'s own submodule');
}

/**
 * A SOURCE-ONLY BENCH (mandate/floor-gate-1, operator Q3): a tasked spirit edits, commits, pushes and checks its own work
 * with the light runs (tools/bench-guard.mjs: typecheck, `node --test` over named tool files, one package's named vitest
 * files), while builds and whole suites go through the floor; so its bench needs the tracked tree and the source tree's
 * modules: `git worktree add` (a new `branch` off `base`, default `origin/develop`, or a detached `base` with no branch named)
 * after the disk guard, then SYMLINKS to the source's `node_modules` (the root and each package's), never a copy. No
 * submodules, no install, no build: ~0.3G of source in place of ~0.5G of modules and 25-50k small files plus a whole build,
 * and no heavy write ever stands concurrent. It takes no floor lock, since it writes nothing heavy. The typecheck configs map
 * every workspace package to its `src` (tsconfig.base.json `paths`), so the linked third-party modules carry a typecheck; a
 * vitest run that imports a workspace package's dist wants a built bench (the floor: `lares floor run -- node
 * tools/provision-worktree.mjs <dir>`).
 */
export function provisionSourceOnly({ source = ROOT, destination, branch, base = 'origin/develop', run = defaultRun, log = console.log, guard = assertDisk }) {
  if (!destination) throw new Error(USAGE_SOURCE_ONLY);
  source = realpathSync(source);
  destination = assertDestination(source, destination);
  guard();
  if (branch !== undefined && !/^[A-Za-z0-9._/-]+$/.test(branch)) throw new Error(`--branch wants a branch name; got "${branch}"`);
  const args = branch ? ['-C', source, 'worktree', 'add', '-b', branch, destination, base] : ['-C', source, 'worktree', 'add', '--detach', destination, base];
  run('git', args, source);
  const head = run('git', ['-C', destination, 'rev-parse', 'HEAD'], destination).trim();
  const linked = linkSourceModules(source, destination, log);
  log(`SOURCE-ONLY bench at ${destination} (${branch ? `branch ${branch}` : 'detached'} off ${base}, HEAD ${head}): no submodules, no install, no build; ${linked.length} node_modules linked from the source; a spirit checks its own work (typecheck, named tool tests, named vitest files), and builds and whole suites go to the floor (node tools/bench-run.mjs -- <command>)`);
  return { destination, head, linked };
}

/** Symlink the source tree's `node_modules` (the root and each `packages/<dir>`) into a source-only bench: no byte copied.
 *  A lockfile that differs between the two trees warns, naming the cure (a built bench through the floor). */
export function linkSourceModules(source, destination, log = console.log) {
  if (!existsSync(destination)) return [];
  const linked = [];
  const link = (rel) => {
    const from = join(source, rel); const to = join(destination, rel);
    if (!existsSync(from) || !existsSync(dirname(to)) || existsSync(to)) return;
    symlinkSync(from, to, 'dir');
    linked.push(rel);
  };
  link('node_modules');
  const packages = join(source, 'packages');
  if (existsSync(packages)) for (const dir of readdirSync(packages).sort()) link(join('packages', dir, 'node_modules'));
  const lock = (root) => { try { return readFileSync(join(root, 'pnpm-lock.yaml'), 'utf8'); } catch { return null; } };
  if (linked.length && lock(source) !== lock(destination)) {
    log(`WARN: the bench's pnpm-lock.yaml differs from the source's, so its linked node_modules may read stale types; a built bench: lares floor run -- node tools/provision-worktree.mjs <dir>`);
  }
  return linked;
}

/** `run` receives (executable, argv, cwd); injection lets tests avoid git, npm and network. `guard` reads the disk before any bulk lands. */
export function provision({ source = ROOT, destination, run = defaultRun, log = console.log, guard = assertDisk }) {
  if (!destination) throw new Error(USAGE);
  source = realpathSync(source);
  destination = assertDestination(source, destination);
  guard();
  const bare = () => run('git', ['-C', source, 'config', '--get', 'core.bare'], source).trim();
  if (bare() !== 'false') throw new Error('core.bare must read false before worktree add');
  run('git', ['-C', source, 'worktree', 'add', '--detach', destination, 'HEAD'], source);
  try {
  if (bare() !== 'false') throw new Error('core.bare must read false after worktree add');
  const head = run('git', ['-C', destination, 'rev-parse', 'HEAD'], destination).trim();
  log(`HEAD ${head}`);
  initSubmodules({ source, destination, run, log });
  for (const name of ['TiddlyWiki5/tiddlywiki.js', 'mempalace']) {
    if (!existsSync(join(destination, name))) throw new Error(`required submodule input absent: ${name}`);
  }

  // Rebase pnpm links onto the destination before any build can read source packages or dist.
  const modulePaths = ['node_modules', 'tests/node_modules', 'TiddlyWiki5/node_modules'];
  for (const name of readdirSync(join(source, 'packages'))) {
    const rel = `packages/${name}/node_modules`;
    if (existsSync(join(source, rel))) modulePaths.push(rel);
  }
  let rewritten = 0;
  let installed = false;
  try {
    // The workspace's lockfile and the pnpm store already hold every package, so an offline frozen install fills the new
    // tree without the network. It COPIES out of the store: a hardlink import would leave every lane, the main checkout and
    // the store holding one owner-writable inode per file, so a write in any tree would rewrite the tooling of all of them.
    run('pnpm', ['install', '--offline', '--frozen-lockfile', '--package-import-method=copy'], destination);
    installed = existsSync(join(destination, 'node_modules'));
    if (installed) log('INSTALLED node_modules by pnpm install --offline --frozen-lockfile --package-import-method=copy (copies from the store)');
    else log('pnpm install left no root node_modules; falling back to a copy from the source');
  } catch (error) {
    log(`pnpm offline install refused: ${error.message.split('\n')[0]}; falling back to a copy from the source`);
  }
  if (!installed) {
    for (const rel of modulePaths) {
      rmSync(join(destination, rel), { recursive: true, force: true });
      if (!existsSync(join(source, rel))) continue;
      copyTree(join(source, rel), join(destination, rel));
      log(`COPIED ${rel} from ${join(source, rel)}`);
      const count = relinkModules(source, destination, rel);
      rewritten += count;
      log(`RELINKED ${count} symlinks in ${rel}`);
    }
  }
  log(`RELINKED ${rewritten} node_modules symlinks`);
  assertNoSourceLinks(source, destination);
  assertNoSharedInodes(destination);
  if (!existsSync(join(destination, 'node_modules'))) throw new Error('required input absent: root node_modules');
  for (const bin of ['tsc', 'tsx']) {
    if (!existsSync(join(destination, `node_modules/.bin/${bin}`)) && !existsSync(join(destination, `packages/lararium-tw5/node_modules/.bin/${bin}`))) {
      throw new Error(`required local build tool absent: ${bin} (refusing an implicit install)`);
    }
  }
  rmSync(join(destination, 'node_modules/.lares-build'), { recursive: true, force: true });

  const grammar = `packages/${WASM}`;
  const stamp = `node_modules/.lares-build/wasm/${WASM}`;
  const wasmFiles = readdirSync(join(source, grammar)).filter(name => name.endsWith('.wasm'));
  if (wasmFiles.length === 1) {
    const expected = wasmStampBody(source, WASM, wasmFiles[0]);
    if (!existsSync(join(source, stamp)) || readFileSync(join(source, stamp), 'utf8') !== expected) {
      throw new Error('grammar wasm provenance differs from source or stamp');
    }
    copy(source, destination, `${grammar}/${wasmFiles[0]}`, log);
    if (wasmStampBody(destination, WASM, wasmFiles[0]) !== expected) throw new Error('copied grammar wasm provenance differs from destination source');
    copy(source, destination, stamp, log);
    log(`COPIED provenance grammar wasm: ${expected.trim().replaceAll('\n', ' | ')}`);
  } else if (wasmFiles.length === 0) {
    // The source tree holds no grammar wasm: build it in the destination, which stamps its own provenance.
    run('pnpm', ['run', 'build:wasm'], join(destination, grammar));
    if (readdirSync(join(destination, grammar)).filter(name => name.endsWith('.wasm')).length !== 1) throw new Error('build:wasm left no single grammar wasm');
    log(`BUILT ${grammar} wasm (build:wasm; the source held none)`);
  } else throw new Error(`expected one grammar wasm; found ${wasmFiles.length}`);

  const tw5 = join(destination, 'packages/lararium-tw5');
  rmSync(join(tw5, 'tw5-core'), { recursive: true, force: true });
  run('npm', ['run', 'build:tw5-vendor'], tw5);
  log('BUILT packages/lararium-tw5 TW5 vendor from destination submodule');
  for (const dir of packageOrder(destination)) {
    const cwd = join(destination, 'packages', dir);
    if (dir === 'lararium-tw5') run('npm', ['run', 'build'], cwd);
    else run(join(destination, 'node_modules/.bin/tsc'), ['-p', 'tsconfig.build.json'], cwd);
    log(`BUILT packages/${dir}${dir === 'lararium-tw5' ? ' (plugin bundle, dist-plugin and attestation)' : ''}`);
    run(process.execPath, [join(destination, 'tools/stamp-build.mjs'), destination, '--pkg', dir], destination);
    log(`STAMPED packages/${dir}`);
  }
  rmSync(join(destination, 'packages/lararium-web/dist'), { recursive: true, force: true });
  rmSync(join(destination, '.pronaos-build/pronaos-artifact.json'), { force: true });
  run('npm', ['run', 'build'], join(destination, 'packages/lararium-web'));
  for (const rel of ['packages/lararium-web/dist', '.pronaos-build/pronaos-artifact.json']) {
    if (!existsSync(join(destination, rel))) throw new Error(`web build output absent: ${rel}`);
  }
  log('BUILT packages/lararium-web dist and Pronaos record');
  run(process.execPath, [join(destination, 'tools/stamp-build.mjs'), destination], destination);
  log('STAMPED workspace');
  assertNoSourceLinks(source, destination);
  return { destination, head };
  } catch (error) {
    try { run('git', ['-C', source, 'worktree', 'remove', destination], source); }
    catch (plainError) {
      // Git refuses a plain remove when the tree holds submodules; this tree is the one provision just added, so force is ours to use.
      try { run('git', ['-C', source, 'worktree', 'remove', '--force', destination], source); }
      catch (forceError) { throw new Error(`${error.message}; git worktree remove refused: ${plainError.message}; --force refused: ${forceError.message}`, { cause: error }); }
    }
    throw error;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  if (argv[0] === '--help') console.log(USAGE);
  else if (argv[0] === '--source-only') {
    const opt = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
    const positional = argv.slice(1).filter((w, i, all) => !w.startsWith('--') && !['--branch', '--base'].includes(all[i - 1]));
    if (positional.length !== 1) { console.error(USAGE_SOURCE_ONLY); process.exitCode = 1; }
    else try { provisionSourceOnly({ destination: positional[0], branch: opt('--branch'), ...(opt('--base') ? { base: opt('--base') } : {}) }); } catch (error) { console.error(error.message); process.exitCode = 1; }
  }
  // THE FLOOR (mandate/floor-gate-1): a built bench installs and builds, so it runs only on the work floor.
  else if (enterFloor('provision-worktree.mjs', argv) !== true) { /* enterFloor exits 64 with the cure */ }
  else if (process.argv[2] === '--existing') {
    try { provisionExisting({ worktree: process.argv[3] }); } catch (error) { console.error(error.message); process.exitCode = 1; }
  } else if (process.argv.length !== 3) { console.error(USAGE); process.exitCode = 1; }
  else try { provision({ destination: process.argv[2] }); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
