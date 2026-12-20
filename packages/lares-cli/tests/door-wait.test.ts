/**
 * door-wait — a summoned body's om waits for the dark door, hears its return, and never names `lares found`.
 */
import { afterEach, describe, expect, test } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { doorStillDark, restOnDoor, waitForDoor, wakesSummonedStream } from "../src/door-wait.js";

describe("waitForDoor", () => {
  test("a door that answers at once says nothing and takes one look", async () => {
    const said: string[] = [];
    const out = await waitForDoor({ alive: async () => true, rest: async () => {}, say: (l) => said.push(l) });
    expect(out).toEqual({ returned: true, looks: 1 });
    expect(said).toEqual([]);
  });

  test("a dark door prints one line, then reads on the look that finds it back", async () => {
    const said: string[] = [];
    let n = 0;
    const out = await waitForDoor({ alive: async () => ++n >= 4, rest: async () => {}, say: (l) => said.push(l) });
    expect(out).toEqual({ returned: true, looks: 4 });
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/waits for the door to return/);
    expect(said[0]).not.toMatch(/found/);
  });

  test("a long raise waits past ninety looks and returns when the door answers", async () => {
    let n = 0;
    const out = await waitForDoor({ alive: async () => ++n > 100, rest: async () => {}, say: () => {} });
    expect(out).toEqual({ returned: true, looks: 101 });
  });

  test("the caller can stop the wait", async () => {
    const controller = new AbortController();
    const out = await waitForDoor({ alive: async () => false, rest: async () => controller.abort(), signal: controller.signal, say: () => {} });
    expect(out.returned).toBe(false);
    expect(doorStillDark("lares spirit om pueo stream=lar://forge/x")).toContain("Run again");
  });
  test("cancellation ends a wait even when a probe never answers", async () => {
    const controller = new AbortController();
    const pending = waitForDoor({ alive: () => new Promise(() => {}), signal: controller.signal, say: () => {} });
    await Promise.resolve(); controller.abort();
    expect((await pending).returned).toBe(false);
  });

  test("cancellation wakes a resting caller without a timer", async () => {
    const controller = new AbortController();
    const pending = waitForDoor({ alive: async () => false, rest: () => new Promise(() => {}), signal: controller.signal, say: () => {} });
    await Promise.resolve(); await Promise.resolve(); controller.abort();
    expect((await pending).returned).toBe(false);
  });

});

describe("restOnDoor hears the socket appear", () => {
  let dir = "";
  afterEach(() => { if (dir !== "") rmSync(dir, { recursive: true, force: true }); });
  test("a file appearing in the door's directory ends the rest long before the pace", async () => {
    dir = mkdtempSync(join(tmpdir(), "door-wait-"));
    mkdirSync(dir, { recursive: true });
    const started = restOnDoor(60_000, dir);
    setTimeout(() => writeFileSync(join(dir, "x.sock"), ""), 20);
    await started; // resolves by the event; a failing watch would stand until the suite's own timeout
    expect(true).toBe(true);
  }, 10_000);
});

describe("wakesSummonedStream", () => {
  const env = { LARES_SUMMONED: "pueo@lar://forge/ha.ka.ba/shrine/spirit/pueo/s" } as NodeJS.ProcessEnv;
  test("an om naming a stream in a summoned body waits", () => {
    expect(wakesSummonedStream(["om", "pueo"], { stream: "lar://forge/x" }, env)).toBe(true);
  });
  test("outside a summoned body, or with no stream, or another verb, nothing waits", () => {
    expect(wakesSummonedStream(["om", "pueo"], { stream: "lar://forge/x" }, {})).toBe(false);
    expect(wakesSummonedStream(["om", "pueo"], {}, env)).toBe(false);
    expect(wakesSummonedStream(["ah", "pueo"], { stream: "lar://forge/x" }, env)).toBe(false);
  });
});
