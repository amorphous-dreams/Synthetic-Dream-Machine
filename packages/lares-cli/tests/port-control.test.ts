/**
 * port-control.test.ts — `stopIncumbent` waits on the holder's REAL exit and no clock decides it, and
 * `waitForResource` waits on the resource's own answer.
 *
 * Proven:
 *   · a stop whose holder lets go only well after the signal keeps `stopIncumbent` PENDING until that exit: it never sends
 *     SIGKILL, never a second signal, and reports the signalled pids once, at the signal (`onSignalled`).
 *   · a port that frees resolves `{ stopped: true }` off one SIGTERM.
 *   · a held port with no discoverable owner FAILS LOUD before any signal sends.
 *   · `cut: true` IS the operator's own second signal: one SIGTERM to the pids the store claim names (the port already
 *     reads free), then the holder's real exit; never a SIGKILL, never a third signal.
 *   · `waitForResource` ends on the resource's answer or `until`, with no budget and no refusal by elapsed time.
 */
import { describe, expect, it, vi } from "vitest";
import { spawn } from "node:child_process";
import { stopIncumbent, waitForResource, type StopResult } from "../src/port-control.js";

const PORT = 54_321;

/**
 * `stopIncumbent`'s floor (`pidAlive`) signals the real global `process.kill(pid, 0)` — never a test seam
 * of its own. To drive a FAKE pid's liveness through tests that already mock `holderPids`/`probe`/`kill`
 * against a fictional process, spy `process.kill` itself: a signal-0 probe for `pid` reads alive while
 * `aliveFn(pid)` holds, and ESRCH once it does not. Every OTHER signal (the real SIGTERM sends, which ride
 * the door's own injected `kill` option, never `process.kill`) passes through untouched.
 */
function withPidAliveSpy<T>(aliveFn: (pid: number) => boolean, fn: () => Promise<T>): Promise<T> {
  const spy = vi.spyOn(process, "kill").mockImplementation(((pid: number, signal?: string | number) => {
    if (signal === 0) {
      if (!aliveFn(pid)) { const e = new Error("ESRCH") as NodeJS.ErrnoException; e.code = "ESRCH"; throw e; }
      return true;
    }
    return true;
  }) as typeof process.kill);
  return fn().finally(() => spy.mockRestore());
}

describe("stopIncumbent — the holder's real exit, never a forced one, never a clock's", () => {
  it("a port that frees resolves off one SIGTERM, no further waiting", async () => {
    const kill = vi.fn();
    let freed = false;
    const probe = async () => !freed;
    const result = await stopIncumbent(PORT, {
      pollMs: 1, probe, holderPids: () => [111], kill,
      onSignalled: () => { freed = true; },
    });
    expect(result).toEqual<StopResult>({ stopped: true });
    expect(kill).toHaveBeenCalledTimes(1);
    expect(kill).toHaveBeenCalledWith(111, "SIGTERM");
  });

  it("already free is a no-op — no signal sent", async () => {
    const kill = vi.fn();
    const result = await stopIncumbent(PORT, { probe: async () => false, holderPids: () => [111], kill });
    expect(result).toEqual<StopResult>({ stopped: false });
    expect(kill).not.toHaveBeenCalled();
  });

  it("a held port with no discoverable owner FAILS LOUD before any signal sends", async () => {
    const kill = vi.fn();
    await expect(stopIncumbent(PORT, { probe: async () => true, holderPids: () => [], kill }))
      .rejects.toThrow(/no owning PID found/);
    expect(kill).not.toHaveBeenCalled();
  });

  it("`cut: true` is the operator's own second signal: ONE SIGTERM to the store claim's holder though the port reads free, then its real exit", async () => {
    const kill = vi.fn();
    // The first stop closed the listener (main.ts's first teardown step): the port reads free while the holder still
    // tears down. The holder outlasts the cut by five of the door's looks, then lets go.
    let looks = 0;
    const held = (): boolean => kill.mock.calls.length === 0 || ++looks <= 5;
    const result = await withPidAliveSpy(() => held(), () => stopIncumbent(PORT, {
      pollMs: 1, cut: true, probe: async () => false, holderPids: () => [], cutPids: () => [4242], kill, holderAlive: async () => held(),
    }));
    expect(result).toEqual<StopResult>({ stopped: true });
    expect(kill).toHaveBeenCalledTimes(1);
    expect(kill).toHaveBeenCalledWith(4242, "SIGTERM");
    expect(kill).not.toHaveBeenCalledWith(expect.anything(), "SIGKILL");
  });

  it("without `cut`, a free port reads already free even where a store claim names a holder", async () => {
    const kill = vi.fn();
    const result = await stopIncumbent(PORT, { probe: async () => false, holderPids: () => [], cutPids: () => [4242], kill });
    expect(result).toEqual<StopResult>({ stopped: false });
    expect(kill).not.toHaveBeenCalled();
  });

  it("H5 RED→GREEN: waits on the HOLDER, not the port — `stopped:true` only once `holderAlive` lets go", async () => {
    // The port frees INSTANTLY (mirrors main.ts closing its http listener as the very first teardown
    // step), but the real holder (its UDS rendezvous claim, here mocked) keeps answering for a while
    // longer. A port-only reading would report `stopped: true` at once — the bug this closes.
    const kill = vi.fn();
    let looks = 0;
    const holderAlive = async () => ++looks <= 5;
    // Once `holderAlive` is wired, the loop never consults `probe` again — only the initial
    // "already free" guard does, so it must read HELD there to enter the wait at all.
    const result = await stopIncumbent(PORT, { pollMs: 1, probe: async () => true, holderPids: () => [999_999], kill, holderAlive });
    expect(result).toEqual<StopResult>({ stopped: true });
    expect(looks).toBe(6);   // it did NOT return the instant the port read free
  });

  it("H5: the signalled pids' own liveness is the unconditional FLOOR under `holderAlive`", async () => {
    // A flaky/premature `holderAlive` that answers "gone" from the very first poll must NOT resolve
    // `stopped: true` while the signalled pid still answers a signal-0 probe (mocked here via a
    // `process.kill` spy, independent of the `kill` option this door uses to SEND signals).
    const kill = vi.fn();
    let pidDead = false;
    let looksOfFloor = 0;
    const killSpy = vi.spyOn(process, "kill").mockImplementation(((pid: number, signal?: string | number) => {
      if (signal === 0 && pid === 777_777) {
        looksOfFloor += 1;
        if (pidDead) { const e = new Error("ESRCH") as NodeJS.ErrnoException; e.code = "ESRCH"; throw e; }
      }
      return true;
    }) as typeof process.kill);
    try {
      const holderAlive = async () => false;       // reads "gone" from the first poll onward
      const resultPromise = stopIncumbent(PORT, { pollMs: 1, probe: async () => true, holderPids: () => [777_777], kill, holderAlive });
      let resolved = false;
      void resultPromise.then(() => { resolved = true; });
      await vi.waitFor(() => expect(looksOfFloor).toBeGreaterThan(5));   // the door looked again and again
      expect(resolved).toBe(false);     // the floor kept it pending despite holderAlive saying "gone"
      pidDead = true;                   // now let the floor itself read "gone" too
      await expect(resultPromise).resolves.toEqual<StopResult>({ stopped: true });
    } finally {
      killSpy.mockRestore();
    }
  });
});

describe("stopIncumbent — H5′ LIVE: a real hung-teardown child, the operator's second signal delivered through", () => {
  it("a second stop with cut reaches the REAL child once the port itself reads free well before the child exits", async () => {
    // A real child process stands in for the vessel's own hung teardown (`main.ts`'s own convention: a
    // first SIGTERM starts a graceful shutdown; a SECOND SIGTERM — `cut`'s own signal — cuts it, exit 75).
    // The first stop frees the mocked "port" on its SIGTERM (main.ts closing its http listener first) and keeps
    // waiting on the child; the operator then runs the second stop with `cut`, which reaches the store claim's
    // holder (`cutPids`) though the port reads free.
    const child = spawn(process.execPath, [
      "-e",
      // Prints "ready" only once the SIGTERM handler is actually REGISTERED — sending a signal in the gap
      // between spawn and handler hits Node's DEFAULT SIGTERM action (terminate) instead of this handler.
      "let n=0; process.on('SIGTERM',()=>{n++; if(n>=2) process.exit(75);}); process.stdout.write('ready\\n'); setInterval(()=>{},1000);",
    ]);
    try {
      const pid: number = await new Promise((resolve, reject) => {
        let buf = "";
        child.stdout.on("data", (c: Buffer) => {
          buf += c.toString();
          if (buf.includes("ready")) resolve(child.pid!);
        });
        child.once("error", reject);
        child.once("exit", (code) => reject(new Error(`child exited before signalling ready (code ${code})`)));
      });
      let portFreed = false;
      const probe = async (): Promise<boolean> => !portFreed;
      const realKill = (p: number, sig: NodeJS.Signals): void => { if (sig === "SIGTERM") portFreed = true; process.kill(p, sig); };
      const exitPromise = new Promise<number>((resolve) => child.once("exit", (code) => resolve(code ?? -1)));
      let firstSignalled = false;
      const first = stopIncumbent(54_998, { pollMs: 5, probe, holderPids: () => [pid], kill: realKill, onSignalled: () => { firstSignalled = true; } });
      await vi.waitFor(() => expect(firstSignalled).toBe(true));
      const second = await stopIncumbent(54_998, { pollMs: 5, probe, holderPids: () => [], cutPids: () => [pid], kill: realKill, cut: true });
      const [result, exitCode] = await Promise.all([first, exitPromise]);
      expect(exitCode).toBe(75);                         // the child saw its SECOND SIGTERM — the cut landed
      expect(result).toEqual<StopResult>({ stopped: true });
      expect(second).toEqual<StopResult>({ stopped: true });
    } finally {
      if (child.exitCode === null && !child.killed) child.kill("SIGKILL");
    }
  }, 10_000);
});

describe("waitForResource — the resource's own answer ends the wait", () => {
  it("a probe that reads true after several observations resolves, having observed each pass", async () => {
    let reads = 0, observed = 0;
    await waitForResource({ pollMs: 1, probe: async () => ++reads > 6, observe: async () => { observed += 1; } });
    expect(reads).toBe(7);
    expect(observed).toBe(6);
  });

  it("`until` ends the wait quietly with no refusal, however long the probe stays false", async () => {
    let passes = 0;
    await waitForResource({ pollMs: 1, probe: async () => false, observe: async () => { passes += 1; }, until: () => passes >= 25 });
    expect(passes).toBe(25);
  });

  it("an observation that throws surfaces to the caller", async () => {
    await expect(waitForResource({ pollMs: 1, probe: async () => false, observe: async () => { throw new Error("the holder probe broke"); } })).rejects.toThrow(/holder probe broke/);
  });
});
