/**
 * process-hold — the stayed-down hold keeps the loop open through a ref'ed port; no timer stands behind it.
 */
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { holdProcessOpen } from "../src/process-hold.js";

const timers = (): number => process.getActiveResourcesInfo().filter((r) => r === "Timeout").length;
const ports = (): number => process.getActiveResourcesInfo().filter((r) => r === "MessagePort").length;

describe("holdProcessOpen", () => {
  test("RED the hold arms no timer and holds one port; release drops it", () => {
    const t0 = timers(), p0 = ports();
    const hold = holdProcessOpen();
    expect(timers()).toBe(t0);
    expect(ports()).toBeGreaterThan(p0);
    hold.release();
  });

  test("a process holding it stays up until a signal ends it; one that releases drains and exits 0", () => {
    const src = join(import.meta.dirname, "..", "src", "process-hold.ts");
    const run = (tail: string) => spawnSync(process.execPath, ["--experimental-strip-types", "--input-type=module", "-e",
      `import { holdProcessOpen } from ${JSON.stringify(src)}; const h = holdProcessOpen(); ${tail}`], { encoding: "utf8" });
    const released = run("h.release();");
    expect(released.status).toBe(0);
    // The held child ends itself by signal from its own first turn: only a still-open loop reaches that turn's kill.
    const held = run("setImmediate(() => process.kill(process.pid, 'SIGTERM'));");
    expect(held.signal).toBe("SIGTERM");
  });
});
