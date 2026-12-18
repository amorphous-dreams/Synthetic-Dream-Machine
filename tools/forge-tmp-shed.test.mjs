import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { mkdirSync, mkdtempSync, readdirSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DOOR_KEEPS, SHED_MARK, restingTmp, shedRested } from './forge-tmp-shed.mjs';

const FUTURE = new Date('2999-01-01T00:00:00Z'), PAST = new Date('1971-01-01T00:00:00Z');

test('RED the life sheds exactly the /tmp listing it found, the socket dirs aside, whatever clock its entries carry', () => {
  const dir = mkdtempSync(join(tmpdir(), 'forge-tmp-shed-'));
  for (const name of ['bench-copy', 'aftermath-cli-1', ...DOOR_KEEPS]) mkdirSync(join(dir, name));
  writeFileSync(join(dir, 'bench-copy', 'blob'), 'x'.repeat(2048));
  writeFileSync(join(dir, 'probe.json'), '{}');
  // An attacker's clock: one found entry reads born in the far future, another in the far past; neither moves the shed.
  utimesSync(join(dir, 'bench-copy'), FUTURE, FUTURE);
  utimesSync(join(dir, 'probe.json'), PAST, PAST);
  const env = {};
  const rested = restingTmp({ dir, env });
  // This life writes after its listing, its clock set into the past: it never reads in the listing, so it stays.
  mkdirSync(join(dir, 'born-after'));
  utimesSync(join(dir, 'born-after'), PAST, PAST);
  const said = [];
  const r = shedRested({ dir, rested, say: (l) => said.push(l) });
  assert.deepEqual(readdirSync(dir).sort(), ['born-after', ...DOOR_KEEPS].sort());
  assert.equal(r.cleared, 3);
  assert.equal(said.length, 1);
  assert.match(said[0], /forge: the life shed 3 \/tmp entr(y|ies) it found before it staged anything \(\d+(\.\d+)? MB freed\)/);
});

test('RED a re-exec inside one life takes no listing: its env carries the mark, so a cap\'s live scratch stays', () => {
  const dir = mkdtempSync(join(tmpdir(), 'forge-tmp-shed-'));
  const env = {};
  assert.deepEqual(restingTmp({ dir, env }), []);
  assert.equal(env[SHED_MARK], 'listed');
  mkdirSync(join(dir, 'cap-scratch'));
  utimesSync(join(dir, 'cap-scratch'), PAST, PAST);
  const again = restingTmp({ dir, env: { ...env } });
  assert.equal(again, null);
  const said = [];
  assert.equal(shedRested({ dir, rested: again, say: (l) => said.push(l) }).cleared, 0);
  assert.deepEqual(readdirSync(dir), ['cap-scratch']);
  assert.deepEqual(said, []);
});
