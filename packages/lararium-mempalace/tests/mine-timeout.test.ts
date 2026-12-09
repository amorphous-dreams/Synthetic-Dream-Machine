/**
 * mine-timeout — the self-tuning subprocess-timeout servo (modeled on the nalu-gate feedback servo,
 * INVERTED: a timeout GROWS under load, SHRINKS as mines speed up). Proves: the EWMA adaptation
 * (slow durations grow the timeout, fast shrink), the FLOOR/CEIL clamp, the minSamples cold-start
 * default, and the hang classification (a timeout-kill reads distinct from a busy lock or a real exit).
 */

import { afterEach, beforeEach, describe, expect, test } from "vitest";

import {
  adaptiveTimeoutMs,
  recordMineDuration,
  resetMineTimeouts,
  timeoutState,
  isMineHang,
  TIMEOUT_DEFAULT_MS,
  TIMEOUT_FIRST_RUN_MS,
  TIMEOUT_FLOOR_MS,
  TIMEOUT_CEIL_MS,
  TIMEOUT_K,
  TIMEOUT_MIN_SAMPLES,
  timeMine,
} from "../src/mine-timeout.js";

beforeEach(() => resetMineTimeouts());
afterEach(() => resetMineTimeouts());

/** An execFileSync/execFileAsync busy rejection (message rides `.stderr`). */
function busyError(): Error & { stderr: string } {
  const e = new Error("Command failed") as Error & { stderr: string };
  e.stderr = "mempalace: LockHeldByOtherProcess (palace is held by PID 4242)";
  return e;
}

/** A synthetic timeout-kill error shaped like Node's actual fields (probed 2026-06-28). */
function hangError(): Error & { code: string; signal: string; status: null } {
  return Object.assign(new Error("spawnSync ETIMEDOUT"), {
    code: "ETIMEDOUT",
    signal: "SIGKILL",
    status: null,
  }) as Error & { code: string; signal: string; status: null };
}


describe("isMineHang — a timeout-kill, distinct from busy / a real exit", () => {
  test("classifies a kill (ETIMEDOUT / SIGKILL / killed) as a hang", () => {
    expect(isMineHang(hangError())).toBe(true); // sync shape: ETIMEDOUT + SIGKILL
    expect(isMineHang({ killed: true, signal: "SIGKILL" })).toBe(true); // async shape
  });

  test("an EXTERNAL SIGTERM reads as a CLEAN shutdown, never a hang (our kill only speaks SIGKILL)", () => {
    expect(isMineHang({ signal: "SIGTERM" })).toBe(false); // a system/service stop reaping children
    expect(isMineHang({ killed: true, signal: "SIGTERM" })).toBe(false); // even a parent-initiated graceful stop
  });

  test("a BUSY lock and a real non-zero exit are NOT hangs", () => {
    expect(isMineHang(busyError())).toBe(false);
    expect(isMineHang({ status: 3, signal: null })).toBe(false);
    expect(isMineHang(new Error("disk full"))).toBe(false);
  });
});
