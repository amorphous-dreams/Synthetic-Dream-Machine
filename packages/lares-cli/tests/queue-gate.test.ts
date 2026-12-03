/**
 * queue-gate — GateFirstInTheForge: a queue line sent from a seated bench runs the small gate over its head in that bench
 * first. Every door run here rides a fake gate (its log and exit), so no floor, no vitest and no git runs.
 */
import { describe, it, expect } from "vitest";
import { doorReadOf, gateQueue, queueAskOf, type QueueRun } from "../src/queue-gate.js";

const SHA = "0123456789abcdef0123456789abcdef01234567";
const REV = "fedcba9876543210fedcba9876543210fedcba98";
const ADDRESS = "github.com/amorphous-dreams/Synthetic-Dream-Machine@develop";
const LINE = ["msg", "stream=gate-first", `to=${ADDRESS}`, `about=spirit/gate-first@${SHA}`, "note=crest: the forge proves before it queues"];
const SEATED = { work: "gate-first", holder: "gate-first:writer", stream: "gate-first#1" } as const;

const GREEN_LOG = [
  "── gate step build ──",
  `BENCH GATE GREEN at ${SHA.slice(0, 9)} over develop be5c176dc · 9 steps · 312 s`,
  `door: verdict over ${REV.slice(0, 12)} written to /home/op/.lares/cache/bench/${REV}.json`,
  `FLOOR GATE HOLDS: green at ${REV.slice(0, 9)}, not landed (land=true lands)`,
].join("\n");
const RED_LOG = [
  "door: touched-lares-cli red alone (pnpm exec vitest run tests/x.test.ts): AssertionError: expected 2 to be 3",
  "BENCH GATE REFUSES: touched-lares-cli (exit 1) · 140 s · red alone: touched-lares-cli: AssertionError: expected 2 to be 3",
  `door: verdict over ${REV.slice(0, 12)} written to /home/op/.lares/cache/bench/${REV}.json`,
  "FLOOR GATE HOLDS: not landed, the gate refused (touched-lares-cli (exit 1)) · red alone: touched-lares-cli: AssertionError: expected 2 to be 3",
].join("\n");

/** A fake gate: records each spawn and answers the log and exit it holds. */
function fakeGate(log: string, status: number): { run: QueueRun; calls: Array<{ cmd: string; args: readonly string[]; cwd: string }> } {
  const calls: Array<{ cmd: string; args: readonly string[]; cwd: string }> = [];
  const run: QueueRun = async (cmd, args, { cwd }) => { calls.push({ cmd, args, cwd }); return { status, log }; };
  return { run, calls };
}
const deps = (run: QueueRun, extra: Record<string, unknown> = {}) => ({ run, bench: "/b/bench22", node: "node", exists: () => true, ...extra });

describe("queueAskOf: which msg reads as a queue line", () => {
  it("a msg to a repository branch about <branch>@<sha> asks the wave to take that head", () => {
    expect(queueAskOf(LINE)).toEqual({ address: ADDRESS, branch: "spirit/gate-first", sha: SHA });
  });
  it("a msg to a stream, a dry carry, an inbox read, a control note or an about with no sha queues nothing", () => {
    expect(queueAskOf(["msg", "stream=a#1", "to=lares-alpha", `about=spirit/x@${SHA}`, "note=n"])).toBeNull();
    expect(queueAskOf([...LINE, "mu=_"])).toBeNull();
    expect(queueAskOf([...LINE, "mu=?0"])).toBeNull();
    expect(queueAskOf(["msg", "stream=a#1", `to=${ADDRESS}`, "about=spirit/x", "note=control finish spirit/x"])).toBeNull();
    expect(queueAskOf(["msg", "stream=a#1", `to=${ADDRESS}`, "about=spirit/x@HEAD", "note=n"])).toBeNull();
    expect(queueAskOf(["put", `to=${ADDRESS}`, `about=spirit/x@${SHA}`])).toBeNull();
  });
});

describe("doorReadOf: the door's log as the queue reads it", () => {
  it("green names the verdict id the door wrote", () => {
    expect(doorReadOf(GREEN_LOG, 0)).toMatchObject({ green: true, verdict: REV });
  });
  it("red names the red step and its red-alone line", () => {
    const read = doorReadOf(RED_LOG, 1);
    expect(read.green).toBe(false);
    expect(read.red).toBe("touched-lares-cli (exit 1)");
    expect(read.redAlone).toBe("touched-lares-cli: AssertionError: expected 2 to be 3");
  });
  it("a zero exit with no green line never reads green (a report with nothing behind it)", () => {
    expect(doorReadOf("lares: floor busy", 0).green).toBe(false);
  });
});

describe("gateQueue: the forge proves before it queues", () => {
  it("runs the small gate over the head in the bench, through the seat's floor holder", async () => {
    const gate = fakeGate(GREEN_LOG, 0);
    await gateQueue({ argv: LINE, stamp: SEATED, ...deps(gate.run) });
    expect(gate.calls).toEqual([{ cmd: "node", args: ["/b/bench22/tools/door.mjs", SHA, "tier=small", "holder=gate-first:writer"], cwd: "/b/bench22" }]);
  });

  it("a green head queues with the gate's verdict id on the entry", async () => {
    const out = await gateQueue({ argv: LINE, stamp: SEATED, ...deps(fakeGate(GREEN_LOG, 0).run) });
    expect("argv" in out && out.argv).toEqual([...LINE, `verdict=${REV}`]);
  });

  it("a caller's own verdict= gives way to the one the gate wrote", async () => {
    const out = await gateQueue({ argv: [...LINE, "verdict=deadbeef"], stamp: SEATED, ...deps(fakeGate(GREEN_LOG, 0).run) });
    expect("argv" in out && out.argv.filter((a) => a.startsWith("verdict="))).toEqual([`verdict=${REV}`]);
  });

  it("a red head refuses to queue, naming the red step and its red-alone line", async () => {
    const out = await gateQueue({ argv: LINE, stamp: SEATED, ...deps(fakeGate(RED_LOG, 1).run) });
    expect("refused" in out).toBe(true);
    if (!("refused" in out)) return;
    expect(out.code).toBe(1);
    const text = out.refused.join("\n");
    expect(text).toMatch(/queue-red/);
    expect(text).toMatch(/nothing queued/);
    expect(text).toContain("touched-lares-cli (exit 1)");
    expect(text).toContain("red alone: touched-lares-cli: AssertionError: expected 2 to be 3");
    expect(text).toContain(`node tools/door.mjs ${SHA} tier=small holder=gate-first:writer`);
  });

  it("a green exit naming no verdict queues bare and says so", async () => {
    const log = GREEN_LOG.split("\n").filter((l) => !l.startsWith("door: verdict")).join("\n");
    const out = await gateQueue({ argv: LINE, stamp: SEATED, ...deps(fakeGate(log, 0).run) });
    expect("argv" in out && out.argv).toEqual(LINE);
    expect("argv" in out && out.said.join(" ")).toMatch(/no verdict/);
  });

  it("a cardless call, or a msg that queues nothing, runs no gate", async () => {
    const gate = fakeGate(GREEN_LOG, 0);
    const bare = await gateQueue({ argv: LINE, stamp: { nobody: "no seat card" }, ...deps(gate.run) });
    expect("argv" in bare && bare.argv).toEqual(LINE);
    const thought = ["msg", "stream=gate-first", "note=a thought"];
    expect(await gateQueue({ argv: thought, stamp: SEATED, ...deps(gate.run) })).toEqual({ argv: thought, said: [] });
    expect(gate.calls).toEqual([]);
  });

  it("a bench holding no door queues ungated and says why", async () => {
    const gate = fakeGate(GREEN_LOG, 0);
    const out = await gateQueue({ argv: LINE, stamp: SEATED, ...deps(gate.run, { exists: () => false }) });
    expect("argv" in out && out.argv).toEqual(LINE);
    expect("argv" in out && out.said.join(" ")).toMatch(/no tools\/door\.mjs/);
    expect(gate.calls).toEqual([]);
  });
});
