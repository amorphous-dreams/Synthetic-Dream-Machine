/**
 * wave-step-in — THE STEP-IN IS THE LOCK (lar:///ha.ka.ba/kahua/memory/work/step-in, step-in.2). A hand that needs the wave aside
 * takes the same kernel flock the wave's tick takes, around its act; the kernel frees it when the hand ends or dies. The hand
 * writes a herm testimony row for people, never read as truth. Fake ports answer the unit reads; one test takes a real flock.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { hostStepInPorts, kernelLockHolder, stepIn, type StepInPorts } from "../src/wave-step-in.js";

function ports(over: Partial<StepInPorts> = {}): StepInPorts & { log: string[] } {
  const log: string[] = [];
  return {
    log,
    tryTake: async () => { log.push("try"); return async () => { log.push("release"); }; },
    take: async () => { log.push("take"); return async () => { log.push("release"); }; },
    holder: () => ({ pid: 4242, cmdline: "node tools/wave.mjs" }),
    own: () => false,
    testify: async (row) => { log.push(`testify ${row.ended ? "ended" : "standing"} ${row.who} ${row.act}`); },
    say: (line) => { log.push(`say ${line}`); },
    ...over,
  };
}

describe("the step-in is the lock", () => {
  it("a free lock: the hand takes it, testifies, runs its act, testifies its end, and frees it last", async () => {
    const p = ports();
    const out = await stepIn(p, "the operator at a terminal", "lares rite kukulu", async () => { p.log.push("act"); return 7; });
    expect(out).toBe(7);
    expect(p.log).toEqual(["try", "testify standing the operator at a terminal lares rite kukulu", "act", "testify ended the operator at a terminal lares rite kukulu", "release"]);
  });

  it("a held lock: the hand names who holds it (read off the kernel) and waits for it, never refusing", async () => {
    const p = ports({ tryTake: async () => null });
    await stepIn(p, "ahi-nalu#1", "lares up", async () => { p.log.push("act"); });
    expect(p.log[0]).toMatch(/^say step-in: the wave's lock stands held by pid 4242 \(node tools\/wave\.mjs\); lares up waits for it/);
    expect(p.log.slice(1)).toEqual(["take", "testify standing ahi-nalu#1 lares up", "act", "testify ended ahi-nalu#1 lares up", "release"]);
  });

  it("an act that throws still frees the lock, and the fault rides out", async () => {
    const p = ports();
    await expect(stepIn(p, "h", "lares up", async () => { throw new Error("vessel fell"); })).rejects.toThrow("vessel fell");
    expect(p.log.at(-1)).toBe("release");
  });

  it("a descendant of the lock's holder (the wave's own kūkulu, or `lares up` inside a hand's kūkulu) takes nothing", async () => {
    const p = ports({ own: () => true });
    await stepIn(p, "h", "lares rite kukulu", async () => { p.log.push("act"); });
    expect(p.log).toEqual(["act"]);
  });

  it("a refused testimony never stops the act: the lock alone carries the truth", async () => {
    const p = ports({ testify: async () => { throw new Error("herm down"); } });
    expect(await stepIn(p, "h", "lares up", async () => "ran")).toBe("ran");
    expect(p.log.at(-1)).toBe("release");
  });

  it("on the real kernel: a held flock answers its holder off /proc/locks, the file's text never; a second try finds it held", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "si-")), "wave.lock");
    const host = hostStepInPorts(file, "/nonexistent/lares.mjs");
    expect(kernelLockHolder(file)).toBeNull();
    const release = await host.tryTake();
    expect(release).not.toBeNull();
    writeFileSync(file, JSON.stringify({ pid: 1234567 }));
    expect(kernelLockHolder(file)?.pid).toBe(process.pid);
    expect(await host.tryTake()).toBeNull();
    await release!();
    expect(kernelLockHolder(file)).toBeNull();
    const again = await host.tryTake();
    expect(again).not.toBeNull();
    await again!();
  });
});
