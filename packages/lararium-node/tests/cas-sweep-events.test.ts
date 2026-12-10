/**
 * cas-sweep-events — the CAS sweep wakes on the realm's own change, never on a clock.
 *
 * The sweep once probed the realm's clock on a sixty-second interval. Now each change of the document that carries the
 * realm's clock wakes one read of the pace, and the roll it reads decides whether a sweep runs. Reads and sweeps run one at
 * a time; a change that lands mid-sweep owes exactly one more read.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sha256HexBytesSync, utf8Bytes } from "@lararium/mesh/crypto";
import { installCasSweep, makeRealmPaceCell, sweepCadenceRolls, writeCasEntriesFs, type CasSweepVerbResult } from "../src/node-cas.js";

type Handler = (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
const fakeRegistry = (): { register(name: string, h: Handler): void; verbs: Map<string, Handler> } => {
  const verbs = new Map<string, Handler>();
  return { verbs, register: (name, h) => { verbs.set(name, h); } };
};
const clockAt = (effectiveEpoch: number) => ({ maintainers: [], maintainerCount: 0, effectiveEpoch, trailingEpoch: 0, spread: 0, leadingCount: 0 });
const blob = (text: string): { cid: string; bytes: Uint8Array } => { const bytes = utf8Bytes(text); return { cid: sha256HexBytesSync(bytes), bytes }; };

let casDir: string;
beforeEach(() => { casDir = mkdtempSync(join(tmpdir(), "cas-sweep-events-")); });
afterEach(() => { rmSync(casDir, { recursive: true, force: true }); });

function install(over: { epoch: () => number; references?: () => Promise<never[]>; onSweep?: (r: CasSweepVerbResult) => void }) {
  let wake: () => void = () => {};
  let unsubscribed = false;
  const paceCell = makeRealmPaceCell();
  const installed = installCasSweep({
    registry: fakeRegistry(), casDir, paceCell,
    references: over.references ?? (async () => []), protect: new Set(), pins: () => [], currentLife: () => "life-1",
    realmClock: () => clockAt(over.epoch()),
    onRealmChange: (w) => { wake = w; return () => { unsubscribed = true; }; },
    ...(over.onSweep ? { onSweep: over.onSweep } : {}),
    log: () => {},
  });
  return { installed, paceCell, change: () => wake(), unsubscribed: () => unsubscribed };
}

describe("the CAS sweep wakes on the realm's change", () => {
  test("RED: no interval stands, and quiet time with no roll sweeps nothing", async () => {
    const intervals = vi.spyOn(globalThis, "setInterval");
    const orphan = blob("an orphan no roll has aged");
    writeCasEntriesFs([orphan], casDir);
    const sweeps: CasSweepVerbResult[] = [];
    const { installed, change } = install({ epoch: () => 2, onSweep: (r) => sweeps.push(r) });
    await installed.settled();
    expect(intervals).not.toHaveBeenCalled();
    intervals.mockRestore();
    expect(sweeps.length, "the subscription reads the current roll once as it stands").toBe(1);
    // Changes that carry no roll wake a read and no sweep.
    change(); change();
    await installed.settled();
    expect(sweeps.length).toBe(1);
    expect(existsSync(join(casDir, orphan.cid))).toBe(true);
    installed.stop();
  });

  test("RED: a roll past the cadence, heard as a change, sweeps the orphan past its grace and moves the pace cell", async () => {
    const orphan = blob("an orphan the realm's rolls age out");
    writeCasEntriesFs([orphan], casDir);
    let epoch = 2;
    const rolls: number[] = [];
    const { installed, paceCell, change } = install({ epoch: () => epoch });
    paceCell.onRoll((pace) => rolls.push(pace));
    await installed.settled();
    epoch = 2 + Math.max(sweepCadenceRolls(), 40);
    change();
    await installed.settled();
    expect(existsSync(join(casDir, orphan.cid))).toBe(false);
    expect(rolls.at(-1)).toBe(paceCell.read());
    expect(rolls.length).toBeGreaterThanOrEqual(1);
    installed.stop();
  });

  test("a change that lands mid-sweep owes one more read; no two sweeps overlap; references reread at each sweep", async () => {
    let epoch = 2;
    let running = 0, most = 0, reads = 0;
    let release: () => void = () => {};
    let gate: Promise<void> | null = null;
    const references = async (): Promise<never[]> => {
      reads++; running++; most = Math.max(most, running);
      if (gate) await gate;
      running--;
      return [];
    };
    const { installed, change } = install({ epoch: () => epoch, references });
    await installed.settled();
    const before = reads;
    gate = new Promise<void>((res) => { release = res; });
    epoch += sweepCadenceRolls();
    change();
    await new Promise<void>((res) => setImmediate(res));
    // Mid-sweep: three more changes land with a further roll; they owe ONE more read.
    epoch += sweepCadenceRolls();
    change(); change(); change();
    // A sweep by hand queues behind the running one.
    const byHand = installed.sweep(true);
    gate = null; release();
    await byHand;
    await installed.settled();
    expect(most).toBe(1);
    expect(reads - before).toBe(3);   // the held sweep, the hand's dry run, the one owed sweep
    installed.stop();
  });

  test("stop ends the subscription, and a late change wakes nothing", async () => {
    let epoch = 2;
    const sweeps: CasSweepVerbResult[] = [];
    const { installed, change, unsubscribed } = install({ epoch: () => epoch, onSweep: (r) => sweeps.push(r) });
    await installed.settled();
    installed.stop();
    expect(unsubscribed()).toBe(true);
    epoch += 100;
    change();
    await installed.settled();
    expect(sweeps.length).toBe(1);
  });
});
