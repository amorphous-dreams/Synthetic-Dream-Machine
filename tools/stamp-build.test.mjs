// stamp-build's writer never follows a planted link: test-door code may write node_modules/.lares-build, so an unwalled
// build or CLI gate writing a stamp there must leave a link's target alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { packageStampPath, sourceDigest, stampPackage, stampWasm, wasmStampBody, wasmStampPath, writeStamp } from './stamp-build.mjs';

function scratch() {
  const root = mkdtempSync(join(tmpdir(), 'stamp-build-'));
  const repo = join(root, 'repo'), outside = join(root, 'outside');
  mkdirSync(join(repo, 'packages', 'a', 'src'), { recursive: true }); mkdirSync(outside);
  writeFileSync(join(repo, 'packages', 'a', 'package.json'), '{"name":"a"}');
  writeFileSync(join(repo, 'packages', 'a', 'src', 'x.ts'), 'export const x = 1;\n');
  writeFileSync(join(outside, 'target'), 'precious\n');
  return { root, repo, outside };
}

test('CONTROL: a stamp lands as a regular file holding the digest', (t) => {
  const x = scratch(); t.after(() => rmSync(x.root, { recursive: true, force: true }));
  const digest = stampPackage(x.repo, 'a');
  assert.equal(digest, sourceDigest(join(x.repo, 'packages', 'a')));
  assert.equal(readFileSync(packageStampPath(x.repo, 'a'), 'utf8'), digest);
  assert.ok(lstatSync(packageStampPath(x.repo, 'a')).isFile());
  assert.deepEqual(readdirSync(join(x.repo, 'node_modules', '.lares-build', 'pkg')), ['a'], 'no temp file stays behind');
});

test('RED: a symlink planted at the stamp name stays untouched; its target keeps its bytes and the stamp replaces the link', (t) => {
  const x = scratch(); t.after(() => rmSync(x.root, { recursive: true, force: true }));
  mkdirSync(join(x.repo, 'node_modules', '.lares-build', 'pkg'), { recursive: true });
  symlinkSync(join(x.outside, 'target'), packageStampPath(x.repo, 'a'));
  const digest = stampPackage(x.repo, 'a');
  assert.equal(readFileSync(join(x.outside, 'target'), 'utf8'), 'precious\n', 'the link target keeps its bytes');
  assert.ok(lstatSync(packageStampPath(x.repo, 'a')).isFile()); assert.equal(readFileSync(packageStampPath(x.repo, 'a'), 'utf8'), digest);
});

test('RED: a symlinked dir on the stamp path refuses by name and writes nothing through it', (t) => {
  const x = scratch(); t.after(() => rmSync(x.root, { recursive: true, force: true }));
  mkdirSync(join(x.repo, 'node_modules', '.lares-build'), { recursive: true });
  symlinkSync(x.outside, join(x.repo, 'node_modules', '.lares-build', 'pkg'));
  assert.throws(() => stampPackage(x.repo, 'a'), /stamp path .*\/pkg is not a real directory/);
  assert.deepEqual(readdirSync(x.outside), ['target']);
  assert.throws(() => writeStamp(x.repo, join(x.root, 'elsewhere', 'stamp'), 'x'), /a stamp lives under/);
});


test('a swapped stamp directory cannot redirect the write', (t) => {
  const x = scratch(); t.after(() => rmSync(x.root, { recursive: true, force: true }));
  const dir = join(x.repo, 'node_modules', '.lares-build', 'pkg');
  mkdirSync(dir, { recursive: true });
  writeStamp(x.repo, packageStampPath(x.repo, 'a'), 'digest', { afterWalk() {
    renameSync(dir, `${dir}-held`); symlinkSync(x.outside, dir);
  }});
  assert.deepEqual(readdirSync(x.outside), ['target']);
});

test('RED: a grammar wasm stamp lives beside its package, tracked, and stampWasm writes it there', (t) => {
  const x = scratch(); t.after(() => rmSync(x.root, { recursive: true, force: true }));
  writeFileSync(join(x.repo, 'packages', 'a', 'g.wasm'), 'wasm-bytes');
  const body = stampWasm(x.repo, 'a');
  assert.equal(wasmStampPath(x.repo, 'a'), join(x.repo, 'packages', 'a', 'wasm.stamp'));
  assert.equal(readFileSync(wasmStampPath(x.repo, 'a'), 'utf8'), body);
  assert.equal(wasmStampBody(x.repo, 'a', 'g.wasm'), body);
});

// THE SOURCE DIGEST READS SOURCE ALONE. A build writes gitignored `.ts`/`.json` beside the source it reads (the tw5 package's
// `dist-plugin/*.json`, `src/tw5-docs.generated.ts`); a digest that hashed them moved across every build, so a stamp written after
// the build never matched the digest read before it, and every head handed over to a fresh rite once.
function gitScratch() {
  const root = mkdtempSync(join(tmpdir(), 'stamp-source-'));
  const repo = join(root, 'repo'), pkg = join(repo, 'packages', 'a');
  mkdirSync(join(pkg, 'src'), { recursive: true });
  writeFileSync(join(pkg, '.gitignore'), 'dist-plugin/\nsrc/*.generated.ts\n'); // the package's own ignore file, as the tw5 package keeps
  writeFileSync(join(pkg, 'package.json'), '{"name":"a"}');
  writeFileSync(join(pkg, 'src', 'x.ts'), 'export const x = 1;\n');
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { stdio: 'pipe' });
  git('init', '-q'); git('add', '-A');
  return { root, repo, pkg, git };
}

test('RED: a build that rewrites its gitignored outputs leaves the digest unmoved; a source edit moves it', (t) => {
  const x = gitScratch(); t.after(() => rmSync(x.root, { recursive: true, force: true }));
  const before = sourceDigest(join(x.repo, 'packages'));
  mkdirSync(join(x.pkg, 'dist-plugin', 'lararium'), { recursive: true });
  writeFileSync(join(x.pkg, 'dist-plugin', 'lares.json'), '{"built":1}');
  writeFileSync(join(x.pkg, 'dist-plugin', 'lararium', 'module-manifest.json'), '{"built":1}');
  writeFileSync(join(x.pkg, 'src', 'docs.generated.ts'), 'export const docs = [];\n');
  assert.equal(sourceDigest(join(x.repo, 'packages')), before, 'the build outputs leave the workspace digest unmoved');
  assert.equal(sourceDigest(x.pkg), sourceDigest(x.pkg), 'a per-package digest reads stable');
  writeFileSync(join(x.pkg, 'dist-plugin', 'lares.json'), '{"built":2}');
  assert.equal(sourceDigest(join(x.repo, 'packages')), before, 'a rebuild that rewrites them leaves it unmoved too');
  writeFileSync(join(x.pkg, 'src', 'x.ts'), 'export const x = 2;\n');
  assert.notEqual(sourceDigest(join(x.repo, 'packages')), before, 'a source edit moves the digest');
});

test('a tracked file under an ignore pattern still reads as source; a tree outside git reads every carrier', (t) => {
  const x = gitScratch(); t.after(() => rmSync(x.root, { recursive: true, force: true }));
  writeFileSync(join(x.pkg, 'src', 'tracked.generated.ts'), 'export const t = 1;\n');
  x.git('add', '-f', 'packages/a/src/tracked.generated.ts');
  const before = sourceDigest(join(x.repo, 'packages'));
  writeFileSync(join(x.pkg, 'src', 'tracked.generated.ts'), 'export const t = 2;\n');
  assert.notEqual(sourceDigest(join(x.repo, 'packages')), before, 'a tracked file moves the digest whatever the ignore file says');
  const loose = mkdtempSync(join(tmpdir(), 'stamp-loose-')); t.after(() => rmSync(loose, { recursive: true, force: true }));
  writeFileSync(join(loose, 'a.json'), '{}');
  const bare = sourceDigest(loose);
  writeFileSync(join(loose, 'a.json'), '{"moved":1}');
  assert.notEqual(sourceDigest(loose), bare, 'outside a repo no ignore file reads, so every carrier counts');
});
