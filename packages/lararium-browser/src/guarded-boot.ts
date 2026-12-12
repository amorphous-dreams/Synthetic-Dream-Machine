/**
 * guarded-boot — the browser boot's lock keeps pace with what the boot stood.
 *
 * A boot takes the store lock first and stands a Repo, a relay adapter and a daemon worker over the
 * one IndexedDB store after it. A lock given back with all of that still up would let a retry in the same page open a second Repo and a
 * second adapter on the same store, so the boot REGISTERS each thing it stands,
 * and a throw tears them down, newest first, BEFORE the lock goes back. A thing that will not come down keeps the lock and
 * the boot refuses by name (`BootTeardownRefusal`): the store stays held by the half-stood boot rather than opened twice.
 *
 * A PERSON ENDS A TEARDOWN THAT HANGS (clockless pattern P). A step ends on its own settle, and some never settle: a Repo over a
 * store whose IndexedDB open stands `blocked` (another connection holds it, and `blocked` may yet clear) awaits a flush no
 * event ends. So the teardown names each step it waits on (`onWait`), with the blocker where the step can read one
 * (`waitsOn`), and hands the person that step's `end`. An ended step reads as one that would not come down: the lock stays
 * held and the boot refuses by name. No clock ends a step.
 */
import type { VesselLockHold } from "./vessel-lock.js";

/** One thing a boot stood: its name, its teardown, and what holds that teardown where the thing can read a blocker. */
export interface StoodThing {
  readonly what: string;
  readonly down: () => unknown;
  readonly waitsOn?: () => string | null;
  /** What the person's end does to the thing itself, beyond ending the wait (a worker wedged alive gets terminated, so it stops
   *  holding what it holds); the step still reads as one that would not come down. */
  readonly end?: () => void;
}

/** The teardown step that stands waiting: its name, its blocker where it reads one, and the person's end for it. */
export interface TeardownWait {
  readonly what: string;
  readonly waitsOn: string | null;
  /** End this step's wait: it reads as a step that would not come down. */
  readonly end: () => void;
}

/** What a boot holds while it stands: the store lock, what it stood beneath it, and where it names a teardown wait. */
export interface BootHold {
  lock: VesselLockHold | null;
  readonly stood: StoodThing[];
  /** Hears each teardown step as it starts waiting, and null once the teardown ends. */
  readonly onWait?: (wait: TeardownWait | null) => void;
}

/** A failed boot could not take down what it stood, so the store lock stays held. */
export class BootTeardownRefusal extends Error {
  readonly failed: readonly string[];
  override readonly cause: unknown;
  constructor(failed: readonly string[], cause: unknown) {
    super(`[openBrowserVessel] the boot failed (${cause instanceof Error ? cause.message : String(cause)}) and could not take down ${failed.join(", ")}; the store lock stays held so a retry cannot open a second copy over the same store`);
    this.name = "BootTeardownRefusal";
    this.failed = failed;
    this.cause = cause;
  }
}

/** Take down what a boot stood, newest first, each on its own settle or the person's end; answers what would not come down
 *  (a step that throws, or one a person ended while it waited). */
export async function takeDownBoot(held: BootHold): Promise<string[]> {
  const failed: string[] = [];
  for (const thing of [...held.stood].reverse()) {
    let end = (): void => {};
    const ended = new Promise<never>((_, reject) => { end = () => { try { thing.end?.(); } finally { reject(new Error(`a person ended ${thing.what}'s teardown while it waited`)); } }; });
    ended.catch(() => { /* read by the race below */ });
    held.onWait?.({ what: thing.what, waitsOn: thing.waitsOn?.() ?? null, end });
    try { await Promise.race([Promise.resolve().then(() => thing.down()), ended]); } catch { failed.push(thing.what); }
  }
  held.stood.length = 0;
  held.onWait?.(null);
  return failed;
}

/** Run `boot`; on a throw, take down what it stood (newest first), then give the lock back, or keep it and refuse by name. */
export async function guardedBoot<T>(held: BootHold, boot: () => Promise<T>): Promise<T> {
  try {
    return await boot();
  } catch (error) {
    const failed = await takeDownBoot(held);
    if (failed.length > 0) throw new BootTeardownRefusal(failed, error);
    await held.lock?.release().catch(() => undefined);
    throw error;
  }
}
