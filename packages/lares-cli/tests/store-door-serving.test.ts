/**
 * store-door — A VESSEL THAT SERVES IS WAITED ON, NEVER TIMED OUT (No Global Now: a wall clock MUST NOT decide).
 *
 * The live seat answers the holder probe `serving`, naming the oldest ask in flight. The door then waits on the vessel's
 * own answer however long the island runs ahead of the act: no budget spends, no "parked … no discoverable holder" reads
 * against a live vessel. The display cadence paces the progress lines alone, each naming the request id; a
 * person's interrupt ends the wait, closes the door's own socket, and names the id to read back.
 * A door that stands SILENT waits too: the probe never answers for a holder that never answers, and no counter or clock
 * turns that silence into a refusal.
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-store
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/local-connector.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/local-connector.js")>();
  return { ...actual, udsAlive: vi.fn(), whoHolds: vi.fn(), udsSocketPresent: vi.fn(() => true), invokeLocal: vi.fn() };
});
vi.mock("../src/custody-door.js", () => ({ vesselStanding: vi.fn(async () => ({ reading: "vessel", unlocked: true, composing: false })) }));
vi.mock("../src/env.js", () => ({ vesselDid: vi.fn(async () => "did:test"), larSealHome: vi.fn(() => "/tmp/unused-seal") }));

import { udsAlive, whoHolds, invokeLocal } from "../src/local-connector.js";
import { throughStoreDoor, storeFailure, RequestLost, StoreDoorInterrupted, StoreDoorEnded, hostPidAlive, standBootLog } from "../src/store-door.js";

const SERVING = { phase: "serving" as const, holder: "vessel", message: "the vessel (pid 4242) serves the store; 2 ask(s) in flight", inFlight: 2, oldest: { verb: "seal" }, held: true };

describe("a serving vessel is waited on, never timed out", () => {
  it("RED: a serving vessel whose answer comes after many cadences answers the door; progress lines name the request id and the oldest ask", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(whoHolds).mockResolvedValue(SERVING);
    let sentId = "";
    let release!: () => void;
    const answered = new Promise<void>((resolve) => { release = resolve; });
    vi.mocked(invokeLocal).mockImplementation(async (_verb, _args, _by, opts) => {
      sentId = opts?.requestId ?? "";
      expect(Object.keys(opts ?? {})).not.toContain("timeoutMs");   // no wait figure rides this call
      await answered;
      return { status: "done", requestId: sentId };
    });
    const lines: string[] = [];
    const door = throughStoreDoor({ verb: "tiddler-put", args: {}, direct: async () => ({}), progressMs: 5, progress: (line) => {
      lines.push(line);
      if (lines.length === 4) release();   // the vessel answers only once the waiter paced past its figure thrice
    } });
    const r = await door;
    expect(r.via).toBe("daemon");
    expect(lines.length).toBeGreaterThanOrEqual(4);
    expect(lines[0]).toContain(sentId);
    expect(lines[0]).toContain("the oldest a seal");
    expect(lines[0]).toContain(`lares vessel request ${sentId}`);   // the cure rides every line
    expect(lines[0]).toMatch(/serves/);
  });

  it("a person's interrupt ends the wait, aborts the door's own socket, and names the request id to read back", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(whoHolds).mockResolvedValue(SERVING);
    let aborted = false;
    let sentId = "";
    vi.mocked(invokeLocal).mockImplementation((_verb, _args, _by, opts) => new Promise((_resolve, reject) => {
      sentId = opts?.requestId ?? "";
      opts?.signal?.addEventListener("abort", () => { aborted = true; reject(new Error("aborted")); }, { once: true });
    }));
    const interrupt = new AbortController();
    const lines: string[] = [];
    const door = throughStoreDoor({ verb: "tiddler-put", args: {}, direct: async () => ({}), progressMs: 5, interrupt: interrupt.signal, interactive: true, progress: (line) => {
      lines.push(line);
      if (lines.length === 2) interrupt.abort();
    } });
    await expect(door).rejects.toSatisfy((e: unknown) => {
      expect(e).toBeInstanceOf(StoreDoorInterrupted);
      expect((e as StoreDoorInterrupted).requestId).toBe(sentId);
      expect((e as Error).message).toContain(`lares vessel request ${sentId}`);
      const f = storeFailure(e);
      expect(f.code).toBe("outcome-unknown");
      expect(f.hint).toContain(sentId);
      return true;
    });
    expect(aborted).toBe(true);
  });

});

describe("a parked holder is waited on until a cause ends it, never a clock", () => {
  const PARKED = { phase: "parked" as const, holder: "vessel", message: "a vessel (pid 4242) holds the store at /tmp/x" };
  const hang = () => vi.mocked(invokeLocal).mockImplementation((_verb, _args, _by, opts) => new Promise((_resolve, reject) => {
    opts?.signal?.addEventListener("abort", () => { reject(new Error("aborted")); }, { once: true });
  }));

  it("RED: a fake clock far past the old 45 s leaves the act owed: no refusal, and the pacing line says the boot goes on", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(whoHolds).mockResolvedValue(PARKED);
    hang();
    const real = performance.now.bind(performance);
    let skew = 0;
    const spy = vi.spyOn(performance, "now").mockImplementation(() => real() + skew);
    const interrupt = new AbortController();
    const lines: string[] = [];
    try {
      const door = throughStoreDoor({ verb: "tiddler-put", args: {}, direct: async () => ({}), progressMs: 5, interactive: true, interrupt: interrupt.signal,
        holderAlive: () => true, bootLog: () => "phase → catalog-ready\nphase → island-ready\n",
        progress: (line) => { lines.push(line); if (lines.length === 3) interrupt.abort(); } });
      skew = 10 * 60_000;   // ten minutes pass on the fake clock
      await expect(door).rejects.toBeInstanceOf(StoreDoorInterrupted);   // only the person ended it
    } finally { spy.mockRestore(); }
    expect(lines[0]).toContain("the vessel still boots");
    expect(lines[0]).toContain("island-ready");
    expect(lines[0]).toContain("the act stays owed");
  });

  it("RED: a gone holder ends the wait with a named refusal and a runnable cure", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(whoHolds).mockResolvedValue(PARKED);
    hang();
    await expect(throughStoreDoor({ verb: "tiddler-put", args: {}, direct: async () => ({}), progressMs: 5, holderAlive: (() => { let n = 0; return () => (n++ < 1); })(), bootLog: () => "" }))
      .rejects.toSatisfy((e: unknown) => {
        expect(e).toBeInstanceOf(StoreDoorEnded);
        expect((e as StoreDoorEnded).ended).toBe("holder-gone");
        const f = storeFailure(e);
        expect(f.code).toBe("store-door-ended");
        expect(f.hint).toMatch(/`lares [^`]+`/);
        return true;
      });
  });

  it("a holder pid the host never read alive (another pid namespace) never ends a healthy boot", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(whoHolds).mockResolvedValue(PARKED);
    hang();
    const interrupt = new AbortController();
    let paces = 0;
    await expect(throughStoreDoor({ verb: "tiddler-put", args: {}, direct: async () => ({}), progressMs: 5, holderAlive: () => false, bootLog: () => "", interactive: false, interrupt: interrupt.signal,
      progress: () => { if ((paces += 1) === 4) interrupt.abort(); } })).rejects.toBeInstanceOf(StoreDoorInterrupted);
  });

  it("the stand log binds by the boot's own pid line, never a clock: another pid's fatal reads nothing, the held pid's reads, skew changes nothing", () => {
    const stale = "[lararium] boot pid 9999\n[lararium] phase → boot\nfatal: old stand\n";
    const current = "[lararium] boot pid 9999\n[lararium] phase → boot\nfatal: old stand\n[lararium] boot pid 4242\n[lararium] phase → boot\nfatal: no hearth\n";
    const read = () => {
      expect(standBootLog([4242], () => stale)).toBe("");                          // a touched-forward stale log names another pid
      expect(standBootLog([4242], () => "phase → boot\nfatal: unnamed\n")).toBe(""); // no pid line: no identity
      expect(standBootLog([4242], () => current)).toContain("fatal: no hearth");
      expect(standBootLog([4242], () => current)).not.toContain("old stand");
      expect(standBootLog([4242], () => `${current}[lararium] boot pid 9999\nfatal: later other\n`)).toBe("");
    };
    read();
    const now = vi.spyOn(Date, "now").mockReturnValue(4_102_444_800_000);
    const perf = vi.spyOn(performance, "now").mockReturnValue(9e12);
    try { read(); } finally { now.mockRestore(); perf.mockRestore(); }
  });

  it("through the door: a stale log never ends the wait; the held pid's fatal ends it", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(whoHolds).mockResolvedValue(PARKED);
    hang();
    const interrupt = new AbortController();
    let paces = 0;
    await expect(throughStoreDoor({ verb: "tiddler-put", args: {}, direct: async () => ({}), progressMs: 5, holderAlive: () => true, interactive: false, interrupt: interrupt.signal,
      bootLog: (pids) => standBootLog(pids, () => "boot pid 9999\nphase → boot\nfatal: old\n"), progress: () => { if ((paces += 1) === 3) interrupt.abort(); } })).rejects.toBeInstanceOf(StoreDoorInterrupted);
    await expect(throughStoreDoor({ verb: "tiddler-put", args: {}, direct: async () => ({}), progressMs: 5, holderAlive: () => true,
      bootLog: (pids) => standBootLog(pids, () => "boot pid 4242\nphase → boot\nfatal: no hearth\n") })).rejects.toSatisfy((e: unknown) => (e as StoreDoorEnded).ended === "boot-fault");
  });

  it("EPERM reads a holder alive; only ESRCH reads it gone", () => {
    const kill = vi.spyOn(process, "kill");
    try {
      kill.mockImplementation(() => { throw Object.assign(new Error("eperm"), { code: "EPERM" }); });
      expect(hostPidAlive(4242)).toBe(true);
      kill.mockImplementation(() => { throw Object.assign(new Error("esrch"), { code: "ESRCH" }); });
      expect(hostPidAlive(4242)).toBe(false);
    } finally { kill.mockRestore(); }
  });

  it("an unattended parked wait prints a runnable cure with every pace line", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(whoHolds).mockResolvedValue(PARKED);
    hang();
    const interrupt = new AbortController();
    const lines: string[] = [];
    await expect(throughStoreDoor({ verb: "tiddler-put", args: {}, direct: async () => ({}), progressMs: 5, holderAlive: () => true, bootLog: () => "", interactive: false, interrupt: interrupt.signal,
      progress: (line) => { lines.push(line); if (lines.length === 2) interrupt.abort(); } })).rejects.toBeInstanceOf(StoreDoorInterrupted);
    expect(lines[0]).toContain("`lares vessel read`");
    expect(lines[0]).toContain("pid 4242");
    expect(lines[0]).toMatch(/interrupt this act; it stays owed/);
  });

  it("no door clock rides the wire: the door asks the vessel with its request id and abort alone", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(whoHolds).mockResolvedValue(SERVING);
    let seen: string[] | undefined;
    vi.mocked(invokeLocal).mockImplementation(async (_verb, _args, _by, opts) => { seen = Object.keys(opts ?? {}).sort(); return { status: "done", requestId: opts?.requestId ?? "" }; });
    await throughStoreDoor({ verb: "tiddler-put", args: {}, direct: async () => ({}) });
    expect(seen).toEqual(["requestId", "signal"]);
  });

  it("RED: a boot-log fatal ends the wait with a named refusal; a uds error names its cause", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(whoHolds).mockResolvedValue(PARKED);
    hang();
    await expect(throughStoreDoor({ verb: "tiddler-put", args: {}, direct: async () => ({}), progressMs: 5, holderAlive: () => true, bootLog: () => "phase → boot\nfatal: no hearth\n" }))
      .rejects.toSatisfy((e: unknown) => { expect((e as StoreDoorEnded).ended).toBe("boot-fault"); expect((e as Error).message).toContain("fatal:"); return true; });
    await expect(throughStoreDoor({ verb: "tiddler-put", args: {}, direct: async () => ({}), progressMs: 5, holderAlive: () => true, bootLog: () => "uds error: EADDRINUSE\n" }))
      .rejects.toSatisfy((e: unknown) => { expect((e as StoreDoorEnded).ended).toBe("boot-refused"); expect((e as Error).message).toContain("EADDRINUSE"); return true; });
  });

  it("RED: a stand-socket exit ends the wait by name", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(whoHolds).mockResolvedValue(PARKED);
    hang();
    await expect(throughStoreDoor({ verb: "tiddler-put", args: {}, direct: async () => ({}), progressMs: 5, holderAlive: () => true, bootLog: () => "", standExited: () => true }))
      .rejects.toSatisfy((e: unknown) => { expect((e as StoreDoorEnded).ended).toBe("stand-exited"); return true; });
  });
});

describe("a wait with no person at the keys ends on the seat's own word", () => {
  const never = () => vi.mocked(invokeLocal).mockImplementation((_verb, _args, _by, opts) => new Promise((_resolve, reject) => {
    opts?.signal?.addEventListener("abort", () => { reject(new Error("aborted")); }, { once: true });
  }));

  it("RED: a seat that held the act and holds it no more, with no answer arrived, refuses `request-lost` naming the id to read back", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    let reads = 0;
    vi.mocked(whoHolds).mockImplementation(async () => ({ ...SERVING, held: (reads += 1) <= 3 }));
    never();
    await expect(throughStoreDoor({ verb: "tiddler-put", args: {}, direct: async () => ({}), progressMs: 5, interactive: true, progress: () => {} }))
      .rejects.toSatisfy((e: unknown) => {
        expect(e).toBeInstanceOf(RequestLost);
        const id = (e as RequestLost).requestId;
        expect((e as Error).message).toContain(`lares vessel request ${id}`);
        expect(storeFailure(e).code).toBe("request-lost");
        return true;
      });
    expect(reads).toBeGreaterThanOrEqual(5);
  });

  it("CONTROL: a probe that reads the act not yet held before the seat took it ends nothing: the act answers", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    let reads = 0;
    let release!: () => void;
    const answered = new Promise<void>((resolve) => { release = resolve; });
    vi.mocked(whoHolds).mockImplementation(async () => { reads += 1; if (reads === 6) release(); return { ...SERVING, held: reads > 3 }; });
    vi.mocked(invokeLocal).mockImplementation(async (_v, _a, _b, opts) => { await answered; return { status: "done", requestId: opts?.requestId ?? "" }; });
    const r = await throughStoreDoor({ verb: "tiddler-put", args: {}, direct: async () => ({}), progressMs: 5, interactive: true, progress: () => {} });
    expect(r.via).toBe("daemon");
  });

  it("RED: unattended, a seat that names no hold for the act ends the wait by name; attended, the same seat is waited on", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    const { held: _held, ...unconfirmed } = SERVING;
    vi.mocked(whoHolds).mockResolvedValue(unconfirmed);
    never();
    await expect(throughStoreDoor({ verb: "tiddler-put", args: {}, direct: async () => ({}), progressMs: 5, interactive: false, progress: () => {} })).rejects.toBeInstanceOf(RequestLost);
    // Attended: the same seat, waited on until the person's interrupt.
    const interrupt = new AbortController();
    let paced = 0;
    await expect(throughStoreDoor({ verb: "tiddler-put", args: {}, direct: async () => ({}), progressMs: 5, interactive: true, interrupt: interrupt.signal, progress: () => { if ((paced += 1) === 3) interrupt.abort(); } }))
      .rejects.toBeInstanceOf(StoreDoorInterrupted);
  });

  it("unattended, a seat that confirms the hold is waited on, and the lines name the cure and no Ctrl-C", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(whoHolds).mockResolvedValue(SERVING);
    let release!: () => void;
    const answered = new Promise<void>((resolve) => { release = resolve; });
    vi.mocked(invokeLocal).mockImplementation(async (_v, _a, _b, opts) => { await answered; return { status: "done", requestId: opts?.requestId ?? "" }; });
    const lines: string[] = [];
    await throughStoreDoor({ verb: "tiddler-put", args: {}, direct: async () => ({}), progressMs: 5, interactive: false, progress: (line) => { lines.push(line); if (lines.length === 3) release(); } });
    expect(lines[0]).not.toMatch(/Ctrl-C/);
    expect(lines[0]).toMatch(/lares vessel request/);
  });
});


describe("the wait line names what holds the act (friction backlog: floor wait loops silent, name holders)", () => {
  it("RED: a serving vessel that names the step its own act runs prints that step, never only 'waits behind the island'", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    let sentId = "";
    vi.mocked(whoHolds).mockImplementation(async (_dir, requestId) => ({ phase: "serving" as const, holder: "vessel", message: "", inFlight: 1,
      oldest: { verb: "rite-begin", ...(requestId !== undefined ? { requestId } : {}) }, held: true, step: { step: "loads face h1's fold", n: 4 } }));
    let release!: () => void;
    const answered = new Promise<void>((resolve) => { release = resolve; });
    vi.mocked(invokeLocal).mockImplementation(async (_verb, _args, _by, opts) => { sentId = opts?.requestId ?? ""; await answered; return { status: "done", requestId: sentId }; });
    const lines: string[] = [];
    await throughStoreDoor({ verb: "rite-begin", args: {}, direct: async () => ({}), progressMs: 5, progress: (line) => { lines.push(line); if (lines.length === 2) release(); } });
    expect(lines[0]).toContain("the vessel runs it: loads face h1's fold (step 4)");
    expect(lines[0]).not.toContain("waits behind the island");
    expect(lines[0]).toContain(sentId);
  });

  it("CONTROL: a vessel that names no step keeps the old line", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(whoHolds).mockResolvedValue(SERVING);
    let release!: () => void;
    const answered = new Promise<void>((resolve) => { release = resolve; });
    vi.mocked(invokeLocal).mockImplementation(async (_verb, _args, _by, opts) => { await answered; return { status: "done", requestId: opts?.requestId ?? "" }; });
    const lines: string[] = [];
    await throughStoreDoor({ verb: "seal", args: {}, direct: async () => ({}), progressMs: 5, progress: (line) => { lines.push(line); if (lines.length === 2) release(); } });
    expect(lines[0]).toContain("waits behind the island");
  });
});
