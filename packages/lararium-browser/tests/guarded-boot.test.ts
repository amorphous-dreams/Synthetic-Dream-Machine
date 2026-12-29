/**
 * A boot that throws AFTER it stood a Repo, a relay adapter, a holder port or a daemon worker tears down what it stood
 * BEFORE the store lock goes back; and a boot that cannot tear down keeps the lock and says so by name. Otherwise a retry
 * opens a second Repo and a second adapter on the same IndexedDB store.
 */
import { describe, expect, test } from "vitest";
// `?raw` because this suite runs in a browser: the weld reads the boot's own source, never through `node:fs`.
import bootSrc from "../src/open-browser-vessel.ts?raw";
import { guardedBoot, BootTeardownRefusal, type BootHold, type TeardownWait } from "../src/guarded-boot.js";
import type { VesselLockHold } from "../src/vessel-lock.js";

function hold(log: string[]): BootHold {
  const lock: VesselLockHold = { name: "lares:vessel", held: true, release: async () => { log.push("lock released"); } };
  return { lock, stood: [] };
}

describe("a boot that throws after it stood things", () => {
  test("every stood thing comes down, newest first, BEFORE the lock is released", async () => {
    const log: string[] = [];
    const held = hold(log);
    await expect(guardedBoot(held, async () => {
      held.stood.push({ what: "repo", down: () => { log.push("repo down"); } });
      held.stood.push({ what: "relay adapter", down: async () => { log.push("adapter down"); } });
      held.stood.push({ what: "daemon worker", down: () => { log.push("daemon down"); } });
      throw new Error("the boot refused after the repo stood");
    })).rejects.toThrow("the boot refused after the repo stood");
    expect(log).toEqual(["daemon down", "adapter down", "repo down", "lock released"]);
    expect(held.stood).toEqual([]);
  });

  test("a thing that will not come down keeps the lock and refuses by name, the original fault beside it", async () => {
    const log: string[] = [];
    const held = hold(log);
    const err = await guardedBoot(held, async () => {
      held.stood.push({ what: "repo", down: () => { log.push("repo down"); } });
      held.stood.push({ what: "relay adapter", down: () => { throw new Error("socket stuck"); } });
      throw new Error("the original fault");
    }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(BootTeardownRefusal);
    expect((err as BootTeardownRefusal).failed).toEqual(["relay adapter"]);
    expect(String((err as BootTeardownRefusal).cause)).toContain("the original fault");
    expect(log).toEqual(["repo down"]);                         // the rest still came down; the lock stayed held
    expect(log).not.toContain("lock released");
  });

  test("RED: a step that never settles names its wait and its blocker; the person's end keeps the lock and refuses by name (lar:///waits.end-by-a-hand/teardown)", async () => {
    const log: string[] = [];
    const waits: (Omit<TeardownWait, "end"> | null)[] = [];
    let standing: TeardownWait | null = null;
    const held: BootHold = { ...hold(log), onWait: (wait) => { standing = wait; waits.push(wait && { what: wait.what, waitsOn: wait.waitsOn }); } };
    const refused = guardedBoot(held, async () => {
      held.stood.push({ what: "relay adapter", down: () => { log.push("adapter down"); } });
      // A Repo whose store open another connection blocks: its flush awaits an event that never comes.
      held.stood.push({ what: "repo", down: () => new Promise<never>(() => {}), waitsOn: () => "the IndexedDB open of \"s:replica\" stands blocked" });
      throw new Error("the original fault");
    }).catch((e: unknown) => e);
    for (let i = 0; i < 50 && standing === null; i++) await Promise.resolve();
    expect(waits, "the teardown names the step it waits on and the blocker the step reads").toEqual([{ what: "repo", waitsOn: "the IndexedDB open of \"s:replica\" stands blocked" }]);
    let settled = false;
    void refused.then(() => { settled = true; });
    for (let i = 0; i < 50; i++) await Promise.resolve();
    expect(settled, "nothing but the person ends the wait").toBe(false);
    standing!.end();
    const err = await refused;
    expect(err).toBeInstanceOf(BootTeardownRefusal);
    expect((err as BootTeardownRefusal).failed).toEqual(["repo"]);
    expect(log, "the steps after it still come down, and the lock stays held").toEqual(["adapter down"]);
    expect(waits.at(-1), "the named wait clears once the teardown ends").toBeNull();
  });

  test("RED: the person's end reaches a wedged step's own stop (the daemon island's dispose), and the step still reads as one that would not come down (lar:///waits.end-by-a-hand/island)", async () => {
    const log: string[] = [];
    let standing: TeardownWait | null = null;
    const held: BootHold = { ...hold(log), onWait: (wait) => { standing = wait; } };
    const refused = guardedBoot(held, async () => {
      // An island wedged alive never acks its teardown; its dispose stops the worker from outside.
      held.stood.push({ what: "daemon worker", down: () => new Promise<never>(() => {}), waitsOn: () => "the island's teardown ack", end: () => { log.push("island disposed"); } });
      throw new Error("the original fault");
    }).catch((e: unknown) => e);
    for (let i = 0; i < 50 && standing === null; i++) await Promise.resolve();
    expect(standing!.waitsOn).toBe("the island's teardown ack");
    expect(log, "nothing stops the island before the person's word").toEqual([]);
    standing!.end();
    const err = await refused;
    expect((err as BootTeardownRefusal).failed).toEqual(["daemon worker"]);
    expect(log).toEqual(["island disposed"]);
  });

  test("a boot that stands and returns keeps everything, lock included", async () => {
    const log: string[] = [];
    const held = hold(log);
    await expect(guardedBoot(held, async () => { held.stood.push({ what: "repo", down: () => { log.push("repo down"); } }); return "booted"; })).resolves.toBe("booted");
    expect(log).toEqual([]);
  });

  test("WELD: the browser boot registers what it stands and runs under the guard", () => {
    const src = bootSrc;
    expect(src).toMatch(/guardedBoot\(held,/);
    for (const what of ["repo", "relay adapter", "the wikis' bindings"]) expect(src, what).toContain(`what: "${what}"`);
  });
});
