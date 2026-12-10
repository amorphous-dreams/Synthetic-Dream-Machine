/**
 * floor-test-kit — TheFloorTestNeverSeesItsFloor: a test of the floor runs hermetic against injected readings, whatever
 * floor runs it (the bench gate's tool-tests leg runs these files INSIDE a live floor run, beside every other tool test,
 * on a loaded and niced box). The floor's tool tests share the two helpers here, so one tested definition holds each law.
 *
 *   exited(child)        the child's exit code, read off the child's OWN RECORD first. A bare `child.on('exit')` hung
 *                        the whole gate for 50 minutes (2026-11-26): a test awaited one holder's exit and only then
 *                        listened for the second's, the second had already gone, its event had fired with no listener,
 *                        and the promise never settled. node:test then keeps the process alive for a pending test while
 *                        another stands queued (its harness holds a TIMEOUT_MAX interval), so the file sat at 0% CPU
 *                        with no end. The record (`exitCode`, `signalCode`) outlives the event, so the order two
 *                        children exit in never decides.
 *   floorEnv(extra)      the environment a spawned floor tool reads: this process's own, less every mark a live floor
 *                        or a test runner hands down (the held run's key among them, so a test's child never reads
 *                        itself inside the run that runs the test); `LAR_ROOT` names a scratch house whose
 *                        C: floor reads 0, so the box's real C: never admits, holds or stops a test's run.
 *   configHouse(settings) a scratch house root carrying the given config tiddlers.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { configFileName } from './house-config.mjs';

/** The names a child must never inherit from the floor (or the test runner) that happens to run the test. */
export const FLOOR_MARKS = Object.freeze([
  'LARES_FLOOR_KEY', // the live floor run's key: a test's child stands outside it
  'LARES_BIN', // the live house's doors: a floor test's ledger lands in its mirror
  'LAR_ROOT', // the house whose config sets the disk limits: a test's floor reads its own scratch house
  'NODE_TEST_CONTEXT', // the runner's own mark: a `node --test` child that inherits it skips its files
]);

/**
 * A scratch house root whose config home carries the given `$:/config/lares/…` settings, one `.tid` each (the file a
 * person would edit by hand). The process removes it at exit.
 */
export function configHouse(settings = {}) {
  const root = mkdtempSync(join(tmpdir(), 'config-house-'));
  mkdirSync(join(root, 'config'));
  for (const [title, text] of Object.entries(settings)) {
    writeFileSync(join(root, 'config', configFileName(title)), `title: ${title}\ntype: text/vnd.tiddlywiki\n\n${text}\n`);
  }
  process.once('exit', () => rmSync(root, { recursive: true, force: true }));
  return root;
}

let house = null;
/** The one scratch house every floor test's child reads: its C: floor reads 0. */
const floorHouse = () => (house ??= configHouse({ '$:/config/lares/disk/min-c-gb': '0' }));

/** The hermetic environment for one test's floor: `extra` rides last. */
export function floorEnv(extra = {}, base = process.env) {
  const env = {};
  for (const [k, v] of Object.entries(base)) if (!FLOOR_MARKS.includes(k)) env[k] = v;
  return { ...env, LAR_ROOT: floorHouse(), ...extra };
}

/** True once the child has gone, by its own record (an exit code or the signal that ended it). */
export const gone = (child) => child.exitCode !== null || child.signalCode !== null;

/** The child's exit code (null where a signal ended it): off the record where it already went, else off the event. */
export const exited = (child) => new Promise((res) => { if (gone(child)) res(child.exitCode); else child.once('exit', (code) => res(code)); });
