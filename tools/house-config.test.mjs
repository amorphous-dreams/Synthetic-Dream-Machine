// house-config — a tool with no house standing reads a setting from the house's config home, its default from the
// shipped shadow source, and never from a home directory or an environment name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { HouseRootUnnamed, configFileName, configNumber, readHouseConfig, readTalosEra, readTrunk, shippedConfig, TALOS_ERA_TITLE, TRUNK_TITLE } from './house-config.mjs';
import { configHouse } from './floor-test-kit.mjs';

const RADIUS = '$:/config/lares/carriage/radius';
const MAX_GB = '$:/config/lares/forge/broker-max-gb';

test('the shipped default reads off the tracked shadow source', () => {
  assert.equal(shippedConfig(MAX_GB), '10');
  assert.equal(shippedConfig('$:/config/lares/persona/slots'), '');
  assert.equal(configFileName(MAX_GB), 'config-forge-broker-max-gb.tid');
});

test('RED an unnamed or blank house root refuses; HOME and env names decide nothing', () => {
  const home = mkdtempSync(join(tmpdir(), 'house-config-home-'));
  try {
    mkdirSync(join(home, '.lares', 'config'), { recursive: true });
    writeFileSync(join(home, '.lares', 'config', configFileName(MAX_GB)), `title: ${MAX_GB}\n\n99\n`);
    assert.throws(() => readHouseConfig(MAX_GB, { HOME: home }), HouseRootUnnamed);
    assert.throws(() => readHouseConfig(MAX_GB, { HOME: home, LAR_ROOT: '  ' }), HouseRootUnnamed);
    assert.throws(() => readHouseConfig(MAX_GB, { HOME: home, LARES_BROKER_MAX_GB: '99' }), HouseRootUnnamed);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('the config home overrides; a blank or foreign file leaves the default', () => {
  assert.deepEqual(readHouseConfig(MAX_GB, { LAR_ROOT: configHouse({}) }), { text: '10', source: 'default', note: null });
  assert.deepEqual(readHouseConfig(MAX_GB, { LAR_ROOT: configHouse({ [MAX_GB]: '3' }) }), { text: '3', source: 'live', note: null });
  assert.equal(configNumber(MAX_GB, readHouseConfig(MAX_GB, { LAR_ROOT: configHouse({ [MAX_GB]: '0.5' }) })), 0.5);
  assert.equal(readHouseConfig(MAX_GB, { LAR_ROOT: configHouse({ [MAX_GB]: '' }) }).source, 'default');
  const root = configHouse({});
  writeFileSync(join(root, 'config', configFileName(RADIUS)), 'title: $:/config/lares/else\n\n9\n');
  const foreign = readHouseConfig(RADIUS, { LAR_ROOT: root });
  assert.equal(foreign.text, '1');
  assert.match(foreign.note, /holds no \$:\/config\/lares\/carriage\/radius tiddler/);
  assert.throws(() => configNumber(MAX_GB, { text: 'lots' }), /broker-max-gb must read a non-negative number/);
});

test('the talos era reads alpha by default and beta where the config home flips it', () => {
  const root = mkdtempSync(join(tmpdir(), 'house-config-era-'));
  try {
    assert.equal(readTalosEra({ LAR_ROOT: root }), 'alpha');
    mkdirSync(join(root, 'config'), { recursive: true });
    writeFileSync(join(root, 'config', configFileName(TALOS_ERA_TITLE)), `title: ${TALOS_ERA_TITLE}\n\nbeta\n`);
    assert.equal(readTalosEra({ LAR_ROOT: root }), 'beta');
    assert.throws(() => readTalosEra({}), HouseRootUnnamed);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('the trunk reads develop by default and the config home names another', () => {
  const root = mkdtempSync(join(tmpdir(), 'house-config-trunk-'));
  try {
    assert.equal(readTrunk({ LAR_ROOT: root }), 'develop');
    mkdirSync(join(root, 'config'), { recursive: true });
    writeFileSync(join(root, 'config', configFileName(TRUNK_TITLE)), `title: ${TRUNK_TITLE}\n\nmain\n`);
    assert.equal(readTrunk({ LAR_ROOT: root }), 'main');
    assert.throws(() => readTrunk({}), HouseRootUnnamed);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
