/**
 * owner-lives — the one liveness law: a pid under its kernel start tick, and the owner record that names one. No clock decides.
 *
 * Meme: lar:///ha.ka.ba/memory/rulings/every-yang-names-its-yin
 */

import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { ownerRecordOf, ownerStanding, processLives, startOf } from "../src/owner-lives.js";

describe("the kernel's word on a process", () => {
  test("this process lives under its own start tick; another tick names a recycled pid, which reads dead", () => {
    const start = startOf(process.pid);
    expect(start).toMatch(/^\d+$/);
    expect(processLives(process.pid)).toBe(true);
    expect(processLives(process.pid, start)).toBe(true);
    expect(processLives(process.pid, Number(start))).toBe(true);
    expect(processLives(process.pid, "1")).toBe(false);
  });

  test("a pid the kernel never gave reads dead and holds no start tick", () => {
    expect(processLives(999_999_999)).toBe(false);
    expect(startOf(999_999_999)).toBeNull();
  });
});

describe("a process that ended and nobody read", () => {
  test("reads gone, though its pid and start tick still answer", async () => {
    // The shell starts a child, then becomes `sleep`, which reads no child's end.
    const parent = spawn("sh", ["-c", "true & echo $!; exec sleep 30"], { stdio: ["ignore", "pipe", "ignore"] });
    try {
      const pid = Number(String(await new Promise((heard) => parent.stdout.once("data", heard))).trim());
      await expect.poll(() => readFileSync(`/proc/${pid}/stat`, "utf8")).toMatch(/\) Z /);
      expect(startOf(pid)).toMatch(/^\d+$/);
      expect(processLives(pid)).toBe(false);
    } finally { parent.kill("SIGKILL"); }
  });
});

describe("the owner record's standing", () => {
  const live = () => true;
  const dead = () => false;

  test("a record on this host reads lives or gone by the probe, which takes its pid and start tick", () => {
    const seen: Array<[number, string | null]> = [];
    const probe = (pid: number, start: string | null) => { seen.push([pid, start]); return true; };
    expect(ownerStanding(JSON.stringify({ pid: 7, start: 42, host: "h" }), "h", probe)).toEqual({ state: "lives", record: { pid: 7, start: "42", host: "h" } });
    expect(seen).toEqual([[7, "42"]]);
    expect(ownerStanding(JSON.stringify({ pid: 7, host: "h" }), "h", dead).state).toBe("gone");
  });

  test("a record naming another host reads foreign, unprobed; one with no pid reads unreadable", () => {
    expect(ownerStanding(JSON.stringify({ pid: 7, start: "1", host: "elsewhere" }), "h", () => { throw new Error("probed"); }).state).toBe("foreign");
    expect(ownerStanding("half-written", "h", live)).toEqual({ state: "unreadable" });
    expect(ownerStanding(JSON.stringify({ pid: "7", host: "h" }), "h", live)).toEqual({ state: "unreadable" });
    expect(ownerRecordOf("null")).toBeNull();
  });

  test("the real probe reads this process's own record as living", () => {
    expect(ownerStanding(JSON.stringify({ pid: process.pid, start: startOf(process.pid), host: "h" }), "h").state).toBe("lives");
  });
});
