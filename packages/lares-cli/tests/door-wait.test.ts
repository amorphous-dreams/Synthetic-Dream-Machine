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

  test("a door that never returns gives the line back after the look count, never naming found", async () => {
    const said: string[] = [];
    const out = await waitForDoor({ alive: async () => false, rest: async () => {}, looks: 5, say: (l) => said.push(l) });
    expect(out).toEqual({ returned: false, looks: 5 });
    expect(said).toHaveLength(1);
    const words = doorStillDark("lares spirit om pueo stream=lar://forge/x");
    expect(words).toMatch(/run the same line again: lares spirit om pueo stream=lar:\/\/forge\/x/);
    expect(words).not.toMatch(/lares found/);
  });

  test("the default bound stays under two minutes", async () => {
    const { DOOR_LOOKS, DOOR_LOOK_PACE_MS } = await import("../src/door-wait.js");
    expect(DOOR_LOOKS * DOOR_LOOK_PACE_MS).toBeLessThan(120_000);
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
