import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { mkdirSync, mkdtempSync, readdirSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DOOR_KEEPS, bootOf, shedTmpBeforeBoot } from './forge-tmp-shed.mjs';

test('RED the forge boot clears each /tmp entry that rested before its boot, keeping the socket dirs and every entry born since', () => {
  const dir = mkdtempSync(join(tmpdir(), 'forge-tmp-shed-'));
  for (const name of ['bench-copy', 'aftermath-cli-1', 'born-after', ...DOOR_KEEPS]) mkdirSync(join(dir, name));
  writeFileSync(join(dir, 'bench-copy', 'blob'), 'x'.repeat(2048));
  writeFileSync(join(dir, 'probe.json'), '{}');
  const said = [];
  // Every entry here reads born before a boot set past them, save `born-after`, whose own times the read reports newer.
  const born = (name) => (name === 'born-after' ? 2e12 : 1e12);
  const r = shedTmpBeforeBoot({ dir, boot: 1.5e12, born, say: (l) => said.push(l) });
  assert.deepEqual(readdirSync(dir).sort(), ['born-after', ...DOOR_KEEPS].sort());
  assert.equal(r.cleared, 3);
  assert.equal(said.length, 1);
  assert.match(said[0], /forge: the boot cleared 3 \/tmp entr(y|ies) older than the boot \(\d+(\.\d+)? MB freed\)/);
});

test('RED an unknown boot clears nothing and says why; a dir with nothing old says nothing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'forge-tmp-shed-'));
  mkdirSync(join(dir, 'scratch'));
  const said = [];
  assert.equal(shedTmpBeforeBoot({ dir, boot: null, say: (l) => said.push(l) }).cleared, 0);
  assert.deepEqual(readdirSync(dir), ['scratch']);
  assert.match(said[0], /boot reads unknown/);
  said.length = 0;
  assert.equal(shedTmpBeforeBoot({ dir, boot: 0, say: (l) => said.push(l) }).cleared, 0);
  assert.deepEqual(said, []);
});

test('the boot reads off the kernel: pid 1 start tick over the boot second', () => {
  const read = (p) => (p === '/proc/stat' ? 'cpu 1 2 3\nbtime 1700000000\nprocesses 9\n' : '1 (node) S 0 1 1 0 -1 4194560 1 0 0 0 0 0 0 0 20 0 1 0 12345 100 10\n');
  assert.equal(bootOf({ read }), 1700000000 * 1000 + 123450);
  assert.equal(bootOf({ read: () => { throw Error('no proc'); } }), null);
});
