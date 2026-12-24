/**
 * The seat hooks (wake, compaction, spirit, arm, ewer, hear, hum, tick, the summoned fold budget) ship as plain `.mjs` a
 * harness runs with no build, so their laws run under `node --test` (`lares-wake-core.test.mjs`: the pure parts under an
 * injected runner; `lares-wake-hook.test.mjs`: the hooks spawned whole against a stub shim; the rest alike, each beside its
 * hook). The CLI's vitest gathers `*.test.ts` alone, so this file homes every `.test.mjs` law in the CLI's suite: a red
 * there reads red here. A new `.test.mjs` law joins the list below, or no suite runs it.
 */
import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const REPO = join(import.meta.dirname, "..", "..", "..");

describe("the seat hooks (road L43)", () => {
  it("hold their node:test laws, all nine files", () => {
    const env: NodeJS.ProcessEnv = { ...process.env, LAR_ROOT: mkdtempSync(join(tmpdir(), "wake-hooks-house-")) };
    delete env["NODE_OPTIONS"];
    const ran = spawnSync(process.execPath, [
      "--test",
      "packages/lares-cli/tests/lares-wake-core.test.mjs",
      "packages/lares-cli/tests/lares-wake-hook.test.mjs",
      "packages/lares-cli/tests/lares-spirit-hooks.test.mjs",
      "packages/lares-cli/tests/lares-arm-core.test.mjs",
      "packages/lares-cli/tests/lares-ewer-seat.test.mjs",
      "packages/lares-cli/tests/lares-hear-hook.test.mjs",
      "packages/lares-cli/tests/lares-hum-core.test.mjs",
      "packages/lares-cli/tests/lares-summoned-fold-budget.test.mjs",
      "packages/lares-cli/tests/lares-tick-hook.test.mjs",
    ], { cwd: REPO, env, encoding: "utf8" });
    expect(ran.status, `${ran.stdout.slice(-4000)}\n${ran.stderr.slice(-1000)}`).toBe(0);
    expect(ran.stdout).toMatch(/ℹ fail 0|# fail 0/);
  }, 90_000); // LIVENESS: one hung-read case spends the hooks' own 12-second budget; this bound names a stalled run.
});
