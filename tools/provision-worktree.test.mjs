import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, realpathSync, cpSync, existsSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { assertDestination, defaultRun, provision, provisionExisting, provisionSourceOnly } from './provision-worktree.mjs';

const noGuard = () => {};

function fixture() {
  const base = mkdtempSync(join(tmpdir(), 'provision-test-'));
  const source = join(base, 'source'), destination = join(base, 'target');
  const put = (path, body = 'x') => { const full = join(source, path); mkdirSync(join(full, '..'), { recursive: true }); writeFileSync(full, body); };
  put('node_modules/.bin/tsc', 'bin');
  put('node_modules/.bin/tsx', 'bin');
  put('packages/tree-sitter-memetic-wikitext/src/parser.c', 'c');
  put('packages/lararium-web/package.json', JSON.stringify({ name: '@lararium/web', dependencies: { '@lararium/mesh': 'workspace:*' } }));
  put('packages/lararium-mesh/package.json', JSON.stringify({ name: '@lararium/mesh' }));
  put('packages/lararium-mesh/tsconfig.build.json', '{}');
  put('packages/lararium-tw5/package.json', JSON.stringify({ name: '@lararium/tw5', dependencies: { '@lararium/mesh': 'workspace:*' } }));
  put('packages/lararium-tw5/tsconfig.build.json', '{}');
  put('tools/stamp-build.mjs', '// tool');
  const calls = [], logs = [];
  const run = (cmd, args, cwd) => {
    calls.push([cmd, args, cwd]);
    if (cmd === 'git' && args.includes('config')) return 'false\n';
    if (cmd === 'git' && args.includes('worktree') && args.includes('add')) {
      mkdirSync(destination);
      cpSync(join(source, 'packages'), join(destination, 'packages'), { recursive: true, filter: path => !path.endsWith('.wasm') && !path.endsWith('/node_modules') });
      mkdirSync(join(destination, 'tools')); writeFileSync(join(destination, 'tools/stamp-build.mjs'), '// tool');
      return '';
    }
    if (cmd === 'git' && args.includes('submodule')) {
      mkdirSync(join(destination, 'TiddlyWiki5'), { recursive: true });
      writeFileSync(join(destination, 'TiddlyWiki5/tiddlywiki.js'), 'pinned');
      mkdirSync(join(destination, 'mempalace'), { recursive: true });
      writeFileSync(join(destination, 'mempalace/pinned.txt'), 'pinned');
      return '';
    }
    if (cmd === 'git' && args.includes('remove')) { rmSync(destination, { recursive: true, force: true }); return ''; }
    if (cmd === 'git' && args.includes('rev-parse')) return 'a'.repeat(40);
    if (cmd === 'node' && args.some(a => a.endsWith('build-cache.mjs')) && args.includes('vendor')) {
      mkdirSync(join(destination, 'packages/lararium-tw5/tw5-core'), { recursive: true });
      writeFileSync(join(destination, 'packages/lararium-tw5/tw5-core/tiddlywikicore-5.5.0-prerelease.js'), 'rendered');
    }
    if (cmd === 'npm' && cwd.endsWith('lararium-web')) {
      mkdirSync(join(destination, 'packages/lararium-web/dist'), { recursive: true });
      writeFileSync(join(destination, 'packages/lararium-web/dist/index.html'), 'built');
      mkdirSync(join(destination, '.pronaos-build'), { recursive: true });
      writeFileSync(join(destination, '.pronaos-build/pronaos-artifact.json'), '{}');
    }
    return '';
  };
  return { base, source, destination, calls, logs, run, put, close: () => rmSync(base, { recursive: true, force: true }) };
}

test('refuses overlap, occupied destination and symlink escape', () => {
  const f = fixture();
  try {
    assert.throws(() => assertDestination(f.source, f.source), /overlaps/);
    mkdirSync(f.destination); writeFileSync(join(f.destination, 'occupied'), 'x');
    assert.throws(() => assertDestination(f.source, f.destination), /empty/);
    const link = join(f.base, 'link'); symlinkSync(f.source, link);
    assert.throws(() => assertDestination(f.source, join(link, 'nested')), /overlaps/);
  } finally { f.close(); }
});

test('fresh source builds pinned TW5 and web outputs, then stamps workspace', () => {
  const f = fixture();
  try {
    provision({ guard: noGuard, source: f.source, destination: f.destination, run: f.run, log: line => f.logs.push(line) });
    assert.equal(readFileSync(join(f.destination, 'TiddlyWiki5/tiddlywiki.js'), 'utf8'), 'pinned');
    assert.equal(readFileSync(join(f.destination, 'mempalace/pinned.txt'), 'utf8'), 'pinned');
    assert.equal(readFileSync(join(f.destination, 'packages/lararium-tw5/tw5-core/tiddlywikicore-5.5.0-prerelease.js'), 'utf8'), 'rendered');
    assert.equal(readFileSync(join(f.destination, 'packages/lararium-web/dist/index.html'), 'utf8'), 'built');
    assert.equal(existsSync(join(f.destination, '.pronaos-build/pronaos-artifact.json')), true);
    assert.equal(f.logs.some(line => /wasm/.test(line)), false);
    assert.equal(f.logs.some(line => /COPIED provenance packages\/lararium-web\/dist/.test(line)), false);
    assert.equal(f.logs.some(line => /COPIED.*dist-plugin/.test(line)), false);
    const builds = f.calls.filter(([cmd, args]) => cmd === 'npm' || cmd.endsWith('/tsc') || (cmd === 'node' && args.includes('vendor')));
    assert.deepEqual(builds.map(([, , cwd]) => cwd.slice(cwd.lastIndexOf('/') + 1)), ['lararium-tw5', 'lararium-mesh', 'lararium-tw5', 'lararium-web']);
    assert.equal(f.calls.filter(([, args]) => args.includes('--pkg')).length, 2);
    assert.deepEqual(f.calls.at(-1)[1], [join(f.destination, 'tools/stamp-build.mjs'), f.destination]);
    assert.equal(f.logs.some(line => /BUILT.*lararium-tw5.*attestation/.test(line)), true);
  } finally { f.close(); }
});

test('copied module links target the destination, while external links stay external', () => {
  const f = fixture();
  try {
    const rootModules = join(f.source, 'node_modules');
    mkdirSync(join(rootModules, '@lararium'), { recursive: true });
    symlinkSync(join(f.source, 'packages/lararium-mesh'), join(rootModules, '@lararium/mesh'));
    symlinkSync('../@lararium/mesh', join(rootModules, '.bin/mesh'));
    const packageModules = join(f.source, 'packages/lararium-tw5/node_modules');
    mkdirSync(join(packageModules, '@lararium'), { recursive: true });
    symlinkSync(join(f.source, 'packages/lararium-mesh'), join(packageModules, '@lararium/mesh'));
    const outside = join(f.base, 'outside');
    writeFileSync(outside, 'outside');
    symlinkSync(outside, join(rootModules, 'external'));

    provision({ guard: noGuard, source: f.source, destination: f.destination, run: f.run, log: line => f.logs.push(line) });
    for (const rel of ['node_modules/@lararium/mesh', 'node_modules/.bin/mesh', 'packages/lararium-tw5/node_modules/@lararium/mesh']) {
      const link = join(f.destination, rel);
      assert.equal(readlinkSync(link), relative(join(link, '..'), join(f.destination, 'packages/lararium-mesh')));
    }
    assert.equal(readlinkSync(join(f.destination, 'node_modules/external')), outside);
    assert.equal(f.logs.some(line => /RELINKED 3 node_modules symlinks/.test(line)), true);
  } finally { f.close(); }
});

test('a module link that names its own parent directory relinks to ".", never an empty target', () => {
  const f = fixture();
  try {
    const rootModules = join(f.source, 'node_modules');
    symlinkSync(rootModules, join(rootModules, 'node_modules'));
    provision({ guard: noGuard, source: f.source, destination: f.destination, run: f.run, log: line => f.logs.push(line) });
    assert.equal(readlinkSync(join(f.destination, 'node_modules/node_modules')), '.');
  } finally { f.close(); }
});

test('refuses to finish when a later step leaves a link into the source', () => {
  const f = fixture();
  try {
    const run = (...args) => {
      const result = f.run(...args);
      if (args[0] === process.execPath && args[1]?.[0] === join(f.destination, 'tools/stamp-build.mjs') && args[1]?.length === 2) {
        symlinkSync(join(f.source, 'packages/lararium-mesh'), join(f.destination, 'late-source-link'));
      }
      return result;
    };
    assert.throws(() => provision({ guard: noGuard, source: f.source, destination: f.destination, run, log: () => {} }), /destination symlink.*source tree/);
    assert.equal(existsSync(f.destination), false);
  } finally { f.close(); }
});

test('failed build stops before its stamp', () => {
  const f = fixture();
  try {
    const run = (...args) => { if (String(args[0]).endsWith('/tsc')) throw new Error('build failed'); return f.run(...args); };
    assert.throws(() => provision({ guard: noGuard, source: f.source, destination: f.destination, run, log: () => {} }), /build failed/);
    assert.equal(f.calls.some(([, args]) => args.includes('--pkg')), false);
    assert.equal(f.calls.some(([, args]) => args.includes('remove')), true);
    assert.equal(existsSync(f.destination), false);
  } finally { f.close(); }
});

test('cleanup retries with --force when plain remove refuses over submodules, and reports both when both refuse', () => {
  const f = fixture();
  try {
    const run = (...args) => {
      if (String(args[0]).endsWith('/tsc')) throw new Error('build failed');
      if (args[0] === 'git' && args[1].includes('remove') && !args[1].includes('--force')) throw new Error('working trees containing submodules cannot be removed');
      return f.run(...args);
    };
    assert.throws(() => provision({ guard: noGuard, source: f.source, destination: f.destination, run, log: () => {} }), /build failed/);
    assert.equal(f.calls.some(([, args]) => args.includes('--force')), true);
    assert.equal(existsSync(f.destination), false);
  } finally { f.close(); }
  const g = fixture();
  try {
    const run = (...args) => {
      if (String(args[0]).endsWith('/tsc')) throw new Error('build failed');
      if (args[0] === 'git' && args[1].includes('remove')) throw new Error('remove refused');
      return g.run(...args);
    };
    assert.throws(() => provision({ guard: noGuard, source: g.source, destination: g.destination, run, log: () => {} }), /build failed.*remove refused.*--force refused/s);
  } finally { g.close(); }
});

test('a reference clone that refuses retries plain and names the network dial; no reference names it too', () => {
  const f = fixture();
  try {
    mkdirSync(join(f.source, '.git/modules/TiddlyWiki5/objects'), { recursive: true });
    const run = (cmd, args, cwd) => { if (cmd === 'git' && args.includes('--reference')) throw new Error('fatal: reference repository bad'); return f.run(cmd, args, cwd); };
    provision({ guard: noGuard, source: f.source, destination: f.destination, run, log: line => f.logs.push(line) });
    assert.equal(f.logs.some(line => /SUBMODULE TiddlyWiki5: reference clone refused.*dials the network/.test(line)), true);
    assert.equal(f.logs.some(line => /SUBMODULE mempalace: its mirror refused.*dials the network/.test(line)), true);
  } finally { f.close(); }
});

test('older source build bytes never enter the destination', () => {
  const f = fixture();
  try {
    f.put('packages/lararium-tw5/tw5-core/tiddlywikicore-5.5.0-prerelease.js', 'old core');
    f.put('packages/lararium-web/dist/index.html', 'old web');
    f.put('.pronaos-build/pronaos-artifact.json', 'old record');
    provision({ guard: noGuard, source: f.source, destination: f.destination, run: f.run, log: () => {} });
    assert.equal(readFileSync(join(f.destination, 'packages/lararium-tw5/tw5-core/tiddlywikicore-5.5.0-prerelease.js'), 'utf8'), 'rendered');
    assert.equal(readFileSync(join(f.destination, 'packages/lararium-web/dist/index.html'), 'utf8'), 'built');
    assert.equal(readFileSync(join(f.destination, '.pronaos-build/pronaos-artifact.json'), 'utf8'), '{}');
  } finally { f.close(); }
});

test('web build failure removes the added worktree before a workspace stamp', () => {
  const f = fixture();
  try {
    const run = (...args) => {
      if (args[0] === 'npm' && args[2].endsWith('lararium-web')) throw new Error('web failed');
      return f.run(...args);
    };
    assert.throws(() => provision({ guard: noGuard, source: f.source, destination: f.destination, run, log: () => {} }), /web failed/);
    assert.equal(existsSync(f.destination), false);
    assert.equal(f.calls.some(([, args]) => args.length === 2 && args[0]?.endsWith('stamp-build.mjs')), false);
  } finally { f.close(); }
});

test('the disk guard runs before git worktree add, and a refusal stops the add', () => {
  const f = fixture();
  try {
    const order = [];
    const run = (cmd, args, cwd) => { if (cmd === 'git' && args.includes('add')) order.push('add'); return f.run(cmd, args, cwd); };
    assert.throws(() => provision({ guard: () => { order.push('guard'); throw new Error('disk-guard refuses: C: has 59.0G available, under the 60G floor'); }, source: f.source, destination: f.destination, run, log: () => {} }), /disk-guard refuses.*C:/);
    assert.deepEqual(order, ['guard']);
    assert.equal(existsSync(f.destination), false);
    provision({ guard: () => { order.push('guard'); }, source: f.source, destination: f.destination, run, log: () => {} });
    assert.deepEqual(order, ['guard', 'guard', 'add']);
  } finally { f.close(); }
});

test('a pnpm offline frozen install fills node_modules, and the source node_modules never copies', () => {
  const f = fixture();
  try {
    f.put('node_modules/source-only-marker', 'marker');
    const run = (cmd, args, cwd) => {
      if (cmd === 'pnpm') {
        for (const bin of ['tsc', 'tsx']) { mkdirSync(join(f.destination, 'node_modules/.bin'), { recursive: true }); writeFileSync(join(f.destination, 'node_modules/.bin', bin), 'bin'); }
      }
      return f.run(cmd, args, cwd);
    };
    provision({ guard: noGuard, source: f.source, destination: f.destination, run, log: line => f.logs.push(line) });
    const install = f.calls.filter(([cmd]) => cmd === 'pnpm');
    assert.deepEqual(install.map(([, args, cwd]) => [args, cwd]), [[['install', '--offline', '--frozen-lockfile', '--package-import-method=copy'], f.destination]]);
    assert.equal(existsSync(join(f.destination, 'node_modules/source-only-marker')), false);
    assert.equal(f.logs.some(line => /INSTALLED node_modules by pnpm install .*--package-import-method=copy/.test(line)), true);
  } finally { f.close(); }
});

test('an install that leaves a node_modules file sharing an inode refuses by name and removes the worktree; CONTROL a copy install passes', () => {
  for (const shared of [true, false]) {
    const f = fixture();
    try {
      f.put('node_modules/pkg/index.js', 'main checkout bytes');
      const run = (cmd, args, cwd) => {
        if (cmd === 'pnpm') {
          for (const bin of ['tsc', 'tsx']) { mkdirSync(join(f.destination, 'node_modules/.bin'), { recursive: true }); writeFileSync(join(f.destination, 'node_modules/.bin', bin), 'bin'); }
          mkdirSync(join(f.destination, 'packages/lararium-mesh/node_modules/pkg'), { recursive: true });
          const into = join(f.destination, 'packages/lararium-mesh/node_modules/pkg/index.js');
          if (shared) linkSync(join(f.source, 'node_modules/pkg/index.js'), into); // a hardlink import from a shared store
          else writeFileSync(into, 'main checkout bytes');
        }
        return f.run(cmd, args, cwd);
      };
      const go = () => provision({ guard: noGuard, source: f.source, destination: f.destination, run, log: line => f.logs.push(line) });
      if (shared) {
        assert.throws(go, /1 node_modules file\(s\) share an inode .*packages\/lararium-mesh\/node_modules\/pkg\/index\.js/);
        assert.equal(existsSync(f.destination), false, 'the refused worktree is removed');
      } else {
        go();
        assert.equal(statSync(join(f.destination, 'packages/lararium-mesh/node_modules/pkg/index.js')).nlink, 1);
      }
    } finally { f.close(); }
  }
});

test('when pnpm cannot install offline, node_modules copies from the source (no shared inode) and links still relink', () => {
  const f = fixture();
  try {
    f.put('node_modules/real-file.js', 'shared');
    const rootModules = join(f.source, 'node_modules');
    symlinkSync(join(f.source, 'packages/lararium-mesh'), join(rootModules, 'mesh-link'));
    const run = (cmd, args, cwd) => { if (cmd === 'pnpm') throw new Error('ERR_PNPM_NO_OFFLINE_TARBALL'); return f.run(cmd, args, cwd); };
    provision({ guard: noGuard, source: f.source, destination: f.destination, run, log: line => f.logs.push(line) });
    const copied = join(f.destination, 'node_modules/real-file.js'), original = join(rootModules, 'real-file.js');
    assert.notEqual(statSync(copied).ino, statSync(original).ino, 'the lane file holds its own inode');
    assert.equal(statSync(original).nlink, 1, 'the main checkout file gained no link');
    writeFileSync(copied, 'lane rewrite');
    assert.equal(readFileSync(original, 'utf8'), 'shared', 'CONTROL: the main checkout file still reads its original bytes');
    assert.equal(f.logs.some(line => /COPIED node_modules from/.test(line)), true);
    assert.equal(readlinkSync(join(f.destination, 'node_modules/mesh-link')), relative(join(f.destination, 'node_modules'), join(f.destination, 'packages/lararium-mesh')));
    assert.equal(f.logs.some(line => /pnpm offline install refused.*ERR_PNPM_NO_OFFLINE_TARBALL/.test(line)), true);
  } finally { f.close(); }
});

test('submodules clone against the main checkout objects where its module directory stands, else against the mirror module store', () => {
  const f = fixture();
  try {
    mkdirSync(join(f.source, '.git/modules/TiddlyWiki5/objects'), { recursive: true });
    provision({ guard: noGuard, source: f.source, destination: f.destination, run: f.run, log: () => {} });
    const updates = f.calls.filter(([cmd, args]) => cmd === 'git' && args.includes('submodule')).map(([, args]) => args.slice(args.indexOf('submodule')));
    assert.deepEqual(updates[0], ['submodule', 'update', '--init', '--reference', join(f.source, '.git/modules/TiddlyWiki5'), '--', 'TiddlyWiki5']);
    // No local objects for mempalace: its own mirror seeds once (a mirror clone) and the bench borrows it.
    const seed = f.calls.find(([cmd, args]) => cmd === 'git' && args[0] === 'clone' && args.includes('--mirror'));
    assert.ok(seed, 'the submodule seeds its own mirror');
    assert.deepEqual(updates[1].slice(0, 4), ['submodule', 'update', '--init', '--reference']);
    assert.equal(updates[1][4], seed[1].at(-1));
  } finally { f.close(); }
});

test('a submodule whose objects live in its own .git directory serves as the reference', () => {
  const f = fixture();
  try {
    mkdirSync(join(f.source, 'mempalace/.git/objects'), { recursive: true });
    provision({ guard: noGuard, source: f.source, destination: f.destination, run: f.run, log: () => {} });
    const updates = f.calls.filter(([cmd, args]) => cmd === 'git' && args.includes('submodule')).map(([, args]) => args.slice(args.indexOf('submodule')));
    assert.deepEqual(updates[1], ['submodule', 'update', '--init', '--reference', join(f.source, 'mempalace/.git'), '--', 'mempalace']);
  } finally { f.close(); }
});

function existingFixture() {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'provision-existing-')));
  const worktree = join(base, 'bench'); mkdirSync(join(worktree, 'packages/a'), { recursive: true });
  const grammar = join(worktree, 'packages/tree-sitter-memetic-wikitext');
  mkdirSync(join(grammar, 'src'), { recursive: true }); writeFileSync(join(grammar, 'src/parser.c'), 'c');
  mkdirSync(join(worktree, 'packages/lararium-tw5'), { recursive: true });
  const calls = [];
  const run = (cmd, args, cwd) => {
    calls.push([cmd, args, cwd]);
    if (cmd === 'git' && args.includes('--show-toplevel')) return worktree + '\n';
    if (cmd === 'git' && args.includes('--git-common-dir')) return join(base, 'main/.git') + '\n';
    if (cmd === 'pnpm' && args[0] === 'install') mkdirSync(join(worktree, 'node_modules/.bin'), { recursive: true });
    if (cmd === 'node' && args.some(a => a.endsWith('build-cache.mjs')) && args.includes('vendor')) { mkdirSync(join(worktree, 'packages/lararium-tw5/tw5-core'), { recursive: true }); writeFileSync(join(worktree, 'packages/lararium-tw5/tw5-core/tiddlywikicore.js'), 'rendered'); }
    return '';
  };
  return { base, worktree, calls, run, close: () => rmSync(base, { recursive: true, force: true }) };
}

test('an existing branch worktree takes the submodules with the file transport allowed, then its own offline frozen install', () => {
  const f = existingFixture();
  try {
    provisionExisting({ worktree: f.worktree, guard: noGuard, run: f.run, log: () => {}, store: null });
    const git = f.calls.filter(([cmd, args]) => cmd === 'git' && args.includes('submodule')).map(([, args]) => args);
    assert.equal(git.length, 2);
    for (const args of git) assert.deepEqual(args.slice(0, 2), ['-c', 'protocol.file.allow=always']);
    const install = f.calls.filter(([cmd, args]) => cmd === 'pnpm' && args[0] === 'install');
    assert.deepEqual(install.map(([, args, cwd]) => [args, cwd]), [[['install', '--frozen-lockfile', '--offline', '--package-import-method=copy'], f.worktree]]);
  } finally { f.close(); }
});

test('RED: the first bench seeds the volume store from the image once; a later bench finds it and copies nothing', () => {
  const f = existingFixture(); const logs = [];
  try {
    const seed = join(f.base, 'image-store'); mkdirSync(join(seed, 'v11/files/aa'), { recursive: true }); writeFileSync(join(seed, 'v11/files/aa/blob'), 'x');
    const store = join(f.base, 'benches/.pnpm-store');
    provisionExisting({ worktree: f.worktree, guard: noGuard, run: f.run, log: (l) => logs.push(l), store, storeSeed: seed });
    assert.equal(readFileSync(join(store, 'v11/files/aa/blob'), 'utf8'), 'x');
    assert.equal(logs.some(l => /SEEDED .*\.pnpm-store from /.test(l)), true);
    writeFileSync(join(store, 'marker'), 'kept');
    provisionExisting({ worktree: f.worktree, guard: noGuard, run: f.run, log: (l) => logs.push(l), store, storeSeed: seed });
    assert.equal(readFileSync(join(store, 'marker'), 'utf8'), 'kept');
    assert.equal(logs.filter(l => /SEEDED/.test(l)).length, 1);
    assert.deepEqual(readdirSync(join(f.base, 'benches')), ['.pnpm-store']);
    // A shell inside the forge names the image's store as its own: the install reads it there, and no copy forms beside it.
    provisionExisting({ worktree: f.worktree, guard: noGuard, run: f.run, log: (l) => logs.push(l), store: seed, storeSeed: seed });
    assert.deepEqual([logs.filter(l => /SEEDED/.test(l)).length, readdirSync(seed)], [1, ['v11']]);
  } finally { f.close(); }
});

test('RED: a volume store the seed never filled (pnpm minted it bare, or an older image seeded it) takes the seed whole; a stamped one stays', () => {
  const f = existingFixture(); const logs = [];
  try {
    const seed = join(f.base, 'image-store'); mkdirSync(join(seed, 'v11/files/aa'), { recursive: true });
    writeFileSync(join(seed, 'v11/files/aa/blob'), 'x'); writeFileSync(join(seed, 'v11/index.db'), 'index-one');
    const store = join(f.base, 'benches/.pnpm-store');
    mkdirSync(join(store, 'v11/files'), { recursive: true }); writeFileSync(join(store, 'v11/index.db'), 'bare');
    provisionExisting({ worktree: f.worktree, guard: noGuard, run: f.run, log: (l) => logs.push(l), store, storeSeed: seed });
    assert.equal(readFileSync(join(store, 'v11/files/aa/blob'), 'utf8'), 'x');
    assert.equal(readFileSync(join(store, 'v11/index.db'), 'utf8'), 'index-one');
    writeFileSync(join(store, 'marker'), 'kept');
    provisionExisting({ worktree: f.worktree, guard: noGuard, run: f.run, log: (l) => logs.push(l), store, storeSeed: seed });
    assert.equal(readFileSync(join(store, 'marker'), 'utf8'), 'kept');
    writeFileSync(join(seed, 'v11/index.db'), 'index-two');
    provisionExisting({ worktree: f.worktree, guard: noGuard, run: f.run, log: (l) => logs.push(l), store, storeSeed: seed });
    assert.equal(existsSync(join(store, 'marker')), false);
    assert.equal(readFileSync(join(store, 'v11/index.db'), 'utf8'), 'index-two');
    assert.equal(logs.filter(l => /SEEDED/.test(l)).length, 2);
    assert.deepEqual(readdirSync(join(f.base, 'benches')), ['.pnpm-store']);
  } finally { f.close(); }
});

test('RED: no seed in the image leaves the store to pnpm (it fills the volume store from the lockfile cache or refuses offline)', () => {
  const f = existingFixture();
  try {
    const store = join(f.base, 'benches/.pnpm-store');
    provisionExisting({ worktree: f.worktree, guard: noGuard, run: f.run, log: () => {}, store, storeSeed: join(f.base, 'absent') });
    assert.equal(existsSync(store), false);
  } finally { f.close(); }
});

test('RED: a hardlink import from the volume store still passes the provisioner own check (the launcher law refuses shared inodes at seat time)', () => {
  const f = existingFixture();
  try {
    const run = (cmd, args, cwd) => {
      const out = f.run(cmd, args, cwd);
      if (cmd === 'pnpm' && args[0] === 'install') { writeFileSync(join(f.base, 'blob'), 'x'); linkSync(join(f.base, 'blob'), join(f.worktree, 'node_modules/dep.js')); }
      return out;
    };
    provisionExisting({ worktree: f.worktree, guard: noGuard, run, log: () => {}, store: join(f.base, 'benches/.pnpm-store'), storeSeed: null });
  } finally { f.close(); }
});

test('RED: an existing floor bench renders the TW5 vendor after its install and runs no build:wasm; the committed wasm stays untouched', () => {
  const f = existingFixture();
  const logs = [];
  try {
    const wasm = join(f.worktree, 'packages/tree-sitter-memetic-wikitext/tree-sitter-memetic_wikitext.wasm');
    writeFileSync(wasm, 'committed');
    provisionExisting({ worktree: f.worktree, guard: noGuard, run: f.run, log: (line) => logs.push(line), store: null });
    const steps = f.calls.filter(([cmd]) => cmd === 'pnpm' || cmd === 'npm' || cmd === 'node').map(([cmd, args, cwd]) => `${cmd} ${cmd === 'node' ? args[1] : args[0] === 'run' ? args[1] : args[0]} @ ${relative(f.worktree, cwd) || '.'}`);
    assert.deepEqual(steps, ['pnpm install @ .', 'node vendor @ packages/lararium-tw5', 'node build @ .']);
    assert.equal(readFileSync(wasm, 'utf8'), 'committed');
    assert.equal(existsSync(join(f.worktree, 'packages/lararium-tw5/tw5-core')), true);
    assert.equal(logs.some(line => /wasm/.test(line)), false);
  } finally { f.close(); }
});

test('RED: the full copy provision seats no grammar wasm and runs no build:wasm, whether or not the source holds one', () => {
  const f = fixture();
  try {
    provision({ guard: noGuard, source: f.source, destination: f.destination, run: f.run, log: line => f.logs.push(line) });
    assert.equal(f.calls.some(([, args]) => args.includes('build:wasm')), false);
    assert.equal(f.logs.some(line => /wasm/.test(line)), false);
  } finally { f.close(); }
});

test('an existing worktree whose node_modules is a symlink refuses by name before any submodule or install runs', () => {
  const f = existingFixture();
  try {
    mkdirSync(join(f.base, 'main/node_modules'), { recursive: true });
    symlinkSync(join(f.base, 'main/node_modules'), join(f.worktree, 'node_modules'));
    assert.throws(() => provisionExisting({ worktree: f.worktree, guard: noGuard, run: f.run, log: () => {} }), /node_modules is a symlink to .*Remove it/);
    assert.equal(f.calls.some(([cmd, args]) => cmd === 'pnpm' || args.includes('submodule')), false);
    rmSync(join(f.worktree, 'node_modules')); mkdirSync(join(f.worktree, 'packages/a/node_modules'), { recursive: true }); rmSync(join(f.worktree, 'packages/a/node_modules'), { recursive: true });
    symlinkSync(join(f.base, 'main/node_modules'), join(f.worktree, 'packages/a/node_modules'));
    assert.throws(() => provisionExisting({ worktree: f.worktree, guard: noGuard, run: f.run, log: () => {} }), /packages\/a\/node_modules is a symlink/);
  } finally { f.close(); }
});

test('an existing-worktree call names a missing directory and a path that is no worktree root', () => {
  const f = existingFixture();
  try {
    assert.throws(() => provisionExisting({ worktree: join(f.base, 'absent'), guard: noGuard, run: f.run }), /is no directory; create it first: git worktree add/);
    assert.throws(() => provisionExisting({ worktree: join(f.worktree, 'packages'), guard: noGuard, run: f.run }), /no git worktree root/);
  } finally { f.close(); }
});

// RED-FIRST (floor-warden, mandate/floor-gate-1): a tasked spirit's bench holds the tracked tree, its modules linked.
test('RED: --source-only adds the worktree on a new branch after the disk guard, and runs no submodule, install or build', () => {
  const base = mkdtempSync(join(tmpdir(), 'provision-source-only-'));
  const source = join(base, 'source'); mkdirSync(source);
  const calls = []; let guarded = false;
  const run = (cmd, args) => { calls.push([cmd, ...args].join(' ')); return cmd === 'git' && args.includes('rev-parse') ? 'abc123\n' : ''; };
  const out = provisionSourceOnly({ source, destination: join(base, 'bench'), branch: 'spirit/x', run, log: () => {}, guard: () => { guarded = true; } });
  assert.equal(guarded, true, 'the disk guard reads before the worktree lands');
  assert.equal(out.head, 'abc123');
  assert.ok(calls.some((c) => c === `git -C ${realpathSync(source)} worktree add -b spirit/x ${join(base, 'bench')} origin/develop`), calls.join('\n'));
  assert.ok(!calls.some((c) => /pnpm|npm|submodule|tsc|build/.test(c)), `a source-only bench ran: ${calls.join(' | ')}`);
});

test('--source-only links the source node_modules (root and each package) into the bench, copies none, and warns on a differing lockfile', () => {
  const base = mkdtempSync(join(tmpdir(), 'provision-source-only-'));
  const source = join(base, 'source');
  for (const d of ['node_modules/typescript', 'packages/a/node_modules/vitest', 'packages/b']) mkdirSync(join(source, d), { recursive: true });
  writeFileSync(join(source, 'pnpm-lock.yaml'), 'lock: 1\n');
  const bench = join(base, 'bench');
  // The fake `git worktree add` lays the tracked tree: both package dirs, the lockfile, no modules.
  const run = (cmd, args) => {
    if (args.includes('worktree')) { for (const d of ['packages/a', 'packages/b']) mkdirSync(join(bench, d), { recursive: true }); writeFileSync(join(bench, 'pnpm-lock.yaml'), 'lock: 2\n'); }
    return 'abc\n';
  };
  const lines = [];
  const out = provisionSourceOnly({ source, destination: bench, branch: 'spirit/x', run, log: (l) => lines.push(l), guard: noGuard });
  assert.deepEqual(out.linked, ['node_modules', join('packages', 'a', 'node_modules')]);
  assert.equal(lstatSync(join(bench, 'node_modules')).isSymbolicLink(), true);
  assert.equal(readlinkSync(join(bench, 'packages/a/node_modules')), join(realpathSync(source), 'packages/a/node_modules'));
  assert.equal(existsSync(join(bench, 'packages/b/node_modules')), false, 'a package with no modules in the source links none');
  assert.ok(lines.some((l) => /WARN: .*pnpm-lock\.yaml differs.*lares floor run -- node tools\/provision-worktree\.mjs/.test(l)), lines.join('\n'));
});

test('RED: --source-only with no branch adds a detached tree at the base; a bad branch name refuses before git runs', () => {
  const base = mkdtempSync(join(tmpdir(), 'provision-source-only-'));
  const source = join(base, 'source'); mkdirSync(source);
  const calls = [];
  const run = (cmd, args) => { calls.push([cmd, ...args].join(' ')); return 'f00\n'; };
  provisionSourceOnly({ source, destination: join(base, 'a'), base: 'HEAD', run, log: () => {}, guard: noGuard });
  assert.ok(calls[0].includes('worktree add --detach'), calls[0]);
  assert.throws(() => provisionSourceOnly({ source, destination: join(base, 'b'), branch: 'bad name', run: () => { throw new Error('git ran'); }, log: () => {}, guard: noGuard }), /--branch wants/);
});

test('a built tree stands at the base it names: the house CLI builds at the served revision, not the source HEAD', () => {
  const f = fixture();
  const rev = 'a'.repeat(40);
  try { provision({ source: f.source, destination: f.destination, base: rev, run: f.run, log: () => {}, guard: noGuard }); } catch { /* the fixture's later steps may refuse; the add reads first */ }
  const add = f.calls.find(([cmd, args]) => cmd === 'git' && args.includes('worktree') && args.includes('add'));
  assert.deepEqual(add[1].slice(-3), ['--detach', f.destination, rev]);
});

test('forge existing provision builds host workspace after install and vendor; a failed build propagates', () => {
  const f = existingFixture();
  try {
    provisionExisting({ worktree: f.worktree, guard: noGuard, store: null, run: f.run, log: () => {} });
    const vendor = f.calls.findIndex(([cmd, args]) => cmd === 'node' && args.includes('vendor'));
    const build = f.calls.findIndex(([cmd, args, cwd]) => cmd === 'node' && args.some(a => a.endsWith('build-cache.mjs')) && args.includes('build') && args.includes('--host') && args.includes('--repo') && args.includes(f.worktree) && cwd === f.worktree);
    assert.ok(build > vendor, 'host build follows vendor');
    assert.throws(() => provisionExisting({ worktree: f.worktree, guard: noGuard, store: null, log: () => {}, run: (cmd, args, cwd) => {
      if (cmd === 'node' && args.includes('build')) throw new Error('build failed');
      return f.run(cmd, args, cwd);
    } }), /build failed/);
  } finally { f.close(); }
});

test('a failed bench build names itself: the package that stood red, its words, and the bench it leaves installed', () => {
  const f = existingFixture();
  try {
    const run = (cmd, args, cwd) => {
      if (cmd === 'node' && args.includes('build')) throw new Error('node build-cache.mjs build: build-cache: @lararium/mesh HIT abc\nbuild-cache: @lares/cli MISS def123\nerror TS2307: Cannot find module @lararium/node');
      return f.run(cmd, args, cwd);
    };
    assert.throws(() => provisionExisting({ worktree: f.worktree, guard: noGuard, store: null, log: () => {}, run }), (error) => /^bench-build-failed: @lares\/cli /.test(error.message) && /TS2307/.test(error.message) && /stands installed and unbuilt$/.test(error.message) && !/nothing launches/.test(error.message));
  } finally { f.close(); }
});

test('a failing command speaks both streams, stdout last, where tsc names its red', () => {
  assert.throws(() => defaultRun(process.execPath, ['-e', 'console.error("$ tsc"); console.log("error TS2379"); process.exit(1)'], '.'), /\$ tsc\nerror TS2379$/);
});

test('a failed bench install names itself the same way', () => {
  const f = existingFixture();
  try {
    const run = (cmd, args, cwd) => { if (cmd === 'pnpm' && args[0] === 'install') throw new Error('ERR_PNPM_NO_OFFLINE_TARBALL'); return f.run(cmd, args, cwd); };
    assert.throws(() => provisionExisting({ worktree: f.worktree, guard: noGuard, store: null, log: () => {}, run }), /^Error: bench-install-failed: .*ERR_PNPM_NO_OFFLINE_TARBALL/);
  } finally { f.close(); }
});

test('a forge mirror seats each fork as its sibling mirror, named as the forge names it', async () => {
  const { mirrorNameOf } = await import('./provision-worktree.mjs');
  const { mirrorNameOf: forgeName } = await import('./forge-launch.mjs');
  for (const url of ['git@github.com:amorphous-dreams/TiddlyWiki5.git', 'https://github.com/amorphous-dreams/TiddlyWiki5', 'git@github.com:joshuafontany/VSCode-TW5-Syntax.git'])
    assert.equal(mirrorNameOf(url), forgeName(url));
  assert.equal(mirrorNameOf('git@github.com:amorphous-dreams/TiddlyWiki5.git'), 'amorphous-dreams-TiddlyWiki5.git');
});
