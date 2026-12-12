// host-house — a host tool reads the house root as the host shim reads it: LAR_ROOT where named, else LARES_HOUSE from
// the environment or the surface env file under HOME; nothing else stands in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { hostHouseRoot, surfaceEnvFile, surfaceValue } from './host-house.mjs';
import { HouseRootUnnamed, readHouseConfig } from './house-config.mjs';
import { readLimits } from './disk-guard.mjs';
import { configHouse } from './floor-test-kit.mjs';

const MAX_GB = '$:/config/lares/forge/broker-max-gb';
const homeWith = (lines) => {
  const home = mkdtempSync(join(tmpdir(), 'host-house-'));
  if (lines !== null) { mkdirSync(join(home, '.lares'), { recursive: true }); writeFileSync(join(home, '.lares', 'lares-surface.env'), lines); }
  return home;
};

test('LAR_ROOT names the house first; the surface file never reads over it', () => {
  const home = homeWith('LARES_HOUSE=/srv/house\n');
  try {
    assert.equal(hostHouseRoot({ LAR_ROOT: '/lar', HOME: home, LARES_HOUSE: '/elsewhere' }), '/lar');
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('RED a host shell with no LAR_ROOT reads LARES_HOUSE: the environment first, else the surface file\'s last plain line', () => {
  const home = homeWith('# LARES_HOUSE=/commented\nLARES_HOUSE=/srv/old\nOTHER=1\n  LARES_HOUSE=/srv/house \n');
  try {
    assert.equal(surfaceEnvFile({ HOME: home }), join(home, '.lares', 'lares-surface.env'));
    assert.equal(hostHouseRoot({ HOME: home }), '/srv/house');
    assert.equal(hostHouseRoot({ HOME: home, LARES_HOUSE: '/srv/env' }), '/srv/env');
    assert.equal(surfaceValue('OTHER', { HOME: home }), '1');
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('no house named reads null: no HOME reads no file, and a home without the file names nothing', () => {
  const bare = homeWith(null);
  try {
    assert.equal(surfaceEnvFile({}), null);
    assert.equal(hostHouseRoot({}), null);
    assert.equal(hostHouseRoot({ HOME: bare }), null);
    assert.equal(hostHouseRoot({ HOME: bare, LAR_ROOT: '  ' }), null);
  } finally { rmSync(bare, { recursive: true, force: true }); }
});

test('a LARES_HOUSE that reads relative refuses by name, as the shim refuses it', () => {
  assert.throws(() => hostHouseRoot({ LARES_HOUSE: 'house' }), /reads relative/);
});

test('RED the host tools\' config reader follows it: provision-worktree\'s disk limits read the host house, and no house still refuses', () => {
  const house = configHouse({ [MAX_GB]: '3', '$:/config/lares/disk/max-spirits': '4' });
  const home = homeWith(`LARES_HOUSE=${house}\n`);
  const bare = homeWith(null);
  try {
    assert.deepEqual(readHouseConfig(MAX_GB, { HOME: home }), { text: '3', source: 'live', note: null });
    assert.equal(readLimits({ HOME: home }).maxSpirits, 4);
    assert.throws(() => readHouseConfig(MAX_GB, { HOME: bare }), HouseRootUnnamed);
    assert.throws(() => readLimits({}), HouseRootUnnamed);
  } finally { rmSync(home, { recursive: true, force: true }); rmSync(bare, { recursive: true, force: true }); }
});
