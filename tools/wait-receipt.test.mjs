import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, utimesSync, symlinkSync, statSync, readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { waitForReceipt } from './wait-receipt.mjs';
import { RECEIPT_CAP_MS, RECEIPT_SILENCE_MS, DOOR_SILENCE_MS, DOOR_RUN_MAX_MS, RELAY_PAUSE_MS, claimName, openClaim } from './relay-claim.mjs';
import { openHeldSync } from './held-dir.mjs';

const relayDir = () => mkdtempSync(join(tmpdir(), 'receipt-wait-'));
const touch = (p) => { const t = new Date(); try { utimesSync(p, t, t); } catch { writeFileSync(p, '{}'); } };

test('waitForReceipt reads its own answer, completes a read begun before the broker finished writing, and reads one already there', async () => {
  const dir = relayDir();
  try {
    const file = join(dir, 'res-001.json');
    const pending = waitForReceipt(file, { silenceMs: 1000, capMs: 2000 });
    writeFileSync(file, ''); // creation can precede a completed broker write
    writeFileSync(join(dir, 'res-002.json'), '{}');
    const timer = setTimeout(() => writeFileSync(file, '{"ok":true}'), 30);
    try { assert.deepEqual(await pending, { ok: true }); } finally { clearTimeout(timer); }
    assert.deepEqual(await waitForReceipt(file), { ok: true }, 'CONTROL already arrived');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});






test('the CLI takes exactly the receipt path: a bound argument refuses', () => {
  const cli = fileURLToPath(new URL('./wait-receipt.mjs', import.meta.url));
  const r = spawnSync(process.execPath, [cli, join(tmpdir(), 'res-001.json'), '120000'], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /usage: wait-receipt\.mjs <res-id\.json>$/m);
});

test('openClaim: the broker writes its claim inside the held relay, stirs it, and clears it; RED: a lead-planted symlink claim never moves the file it points at', () => {
  const dir = relayDir(), outside = relayDir();
  try {
    const held = openHeldSync(dir, dir);
    try {
      const claim = openClaim(held, '001');
      assert.ok(existsSync(join(dir, claimName('001'))), 'the claim stands at pickup');
      const before = statSync(join(dir, claimName('001'))).mtimeMs;
      claim.beat({ now: before + 10_000 });
      assert.ok(statSync(join(dir, claimName('001'))).mtimeMs > before, 'a beat stirs the claim');
      claim.clear();
      assert.ok(!existsSync(join(dir, claimName('001'))), 'the claim clears after the answer');

      const target = join(outside, 'victim');
      writeFileSync(target, 'keep');
      const old = new Date(0); utimesSync(target, old, old);
      symlinkSync(target, join(dir, claimName('002')));
      const planted = openClaim(held, '002');
      planted.beat({ now: Date.now() + 10_000 });
      planted.clear();
      assert.equal(readFileSync(target, 'utf8'), 'keep');
      assert.equal(statSync(target).mtimeMs, 0, 'the beat never follows the planted link');
      assert.ok(!existsSync(join(dir, claimName('002'))), 'clear removes the link itself');
    } finally { held.close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); rmSync(outside, { recursive: true, force: true }); }
});


test('RED (blind read F2): a directory the lead plants at the claim name never crashes the broker: beat and clear stay best-effort', () => {
  const dir = relayDir();
  try {
    const held = openHeldSync(dir, dir);
    try {
      mkdirSync(join(dir, claimName('003')));
      const claim = openClaim(held, '003');
      assert.doesNotThrow(() => claim.beat({ now: Date.now() + RELAY_PAUSE_MS * 2 }));
      assert.doesNotThrow(() => claim.clear());
    } finally { held.close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('openClaim stirs at once when forced, past the pacing: the relay stirs before each long synchronous check (blind read F4)', () => {
  const dir = relayDir();
  try {
    const held = openHeldSync(dir, dir);
    try {
      const claim = openClaim(held, '004', { now: 1_000 });
      assert.equal(claim.beat({ now: 1_001, force: true }), true);
      claim.clear();
    } finally { held.close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
