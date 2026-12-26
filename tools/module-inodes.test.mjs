import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, linkSync, renameSync, symlinkSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { sharedModuleFiles, benchStore } from './module-inodes.mjs';

test('a swapped directory never steers the inode walk outside', t => {
  const root = mkdtempSync(join(tmpdir(), 'inode-walk-')); t.after(() => rmSync(root, { recursive: true, force: true }));
  const farm = join(root, 'farm'), child = join(farm, 'child'), outside = join(root, 'outside');
  mkdirSync(child, { recursive: true }); mkdirSync(outside);
  writeFileSync(join(outside, 'file'), 'x'); linkSync(join(outside, 'file'), join(root, 'link'));
  let count = 0;
  try { count = sharedModuleFiles([{ rel: 'node_modules', dir: farm }], 5, { beforeDescend(path) {
    if (path === child) { renameSync(child, `${child}-held`); symlinkSync(outside, child); }
  }}).count; } catch (error) { assert.ok(['ELOOP', 'ENOTDIR'].includes(error.code)); }
  assert.equal(count, 0);
  assert.equal(sharedModuleFiles([{ rel: 'outside', dir: outside }]).count, 1);
});

test('RED: a link into the bench store reads as the store file, never foreign; any other multiply-linked file still counts', t => {
  const root = mkdtempSync(join(tmpdir(), 'inode-store-')); t.after(() => rmSync(root, { recursive: true, force: true }));
  const store = join(root, 'store', 'v11', 'files', 'ab'), farm = join(root, 'bench', 'node_modules', 'pkg'), foreign = join(root, 'main');
  mkdirSync(store, { recursive: true }); mkdirSync(farm, { recursive: true }); mkdirSync(foreign);
  writeFileSync(join(store, 'blob'), 'x'); linkSync(join(store, 'blob'), join(farm, 'index.js'));
  const farms = [{ rel: 'node_modules', dir: join(root, 'bench', 'node_modules') }];
  assert.equal(sharedModuleFiles(farms, 5, { store: join(root, 'store') }).count, 0);
  assert.equal(sharedModuleFiles(farms, 5, { store: null }).count, 1, 'CONTROL: with no store named, the link stays shared');
  writeFileSync(join(foreign, 'f'), 'y'); linkSync(join(foreign, 'f'), join(farm, 'other.js'));
  const seen = sharedModuleFiles(farms, 5, { store: join(root, 'store') });
  assert.deepEqual(seen, { count: 1, sample: ['node_modules/pkg/other.js'] });
});

test('links whose names all sit inside the farms pass; one name outside refuses every inside name', t => {
  const root = mkdtempSync(join(tmpdir(), 'inode-own-')); t.after(() => rmSync(root, { recursive: true, force: true }));
  const a = join(root, 'node_modules', 'a'), b = join(root, 'packages', 'p', 'node_modules', 'b');
  mkdirSync(a, { recursive: true }); mkdirSync(b, { recursive: true });
  writeFileSync(join(a, 'bin'), 'x'); linkSync(join(a, 'bin'), join(b, 'bin'));
  const farms = [{ rel: 'node_modules', dir: join(root, 'node_modules') }, { rel: 'packages/p/node_modules', dir: join(root, 'packages', 'p', 'node_modules') }];
  assert.equal(sharedModuleFiles(farms, 5, { store: null }).count, 0);
  linkSync(join(a, 'bin'), join(root, 'elsewhere'));
  assert.deepEqual(sharedModuleFiles(farms, 5, { store: null }), { count: 2, sample: ['node_modules/a/bin', 'packages/p/node_modules/b/bin'] });
});

test('the store defaults to pnpm_config_store_dir, then the bench volume store', () => {
  assert.equal(benchStore({ pnpm_config_store_dir: '/x/store' }), '/x/store');
  assert.equal(benchStore({}), '/forge/benches/.pnpm-store');
});
