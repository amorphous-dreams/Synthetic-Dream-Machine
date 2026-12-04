/**
 * exit-drains-stdout — the CLI must not discard its own answer on the way out.
 *
 * ── THE DEFECT THIS HOLDS SHUT ──────────────────────────────────────────────────────────────────
 * `process.stdout` is ASYNCHRONOUS on a pipe and synchronous on a file. `process.exit()` returns
 * immediately and drops whatever has not drained, so a large result survives `> file` and truncates
 * through `| pipe` — silently, mid-string, with exit code 0.
 *
 * Measured on a real 2,718-record `json=true` result: 165,256 bytes into a file, 146,176 through a pipe,
 * `SyntaxError: Unterminated string`. The isolated shape truncates at exactly one pipe buffer: 400,021
 * bytes to a file, 65,536 through a pipe.
 *
 * `json=true` exists, in this CLI's own help, "for agents/pipes" — the one sink that loses bytes. Every
 * agent reading this CLI through a pipe was reading a possibly-truncated answer.
 *
 * ── HOW IT RUNS ─────────────────────────────────────────────────────────────────────────────────
 * The built entry point runs as a child whose stdout feeds a pipe. A preload queues 400,021 bytes on that stdout before the
 * verb runs (the bulk a large `json=true` answer queues), so the run reproduces the isolated shape with no fed vessel and no
 * daemon. The reader waits for the child to close, then counts: every byte arrives, and the exit code reaches the parent
 * as the verb's own (0 for `help`, 2 for an unknown command).
 */
import { describe, it, expect } from "vitest";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const BUILT = join(HERE, "..", "dist", "src", "bin", "lares.js");
const BULK = 400_021;

/** A preload that queues BULK bytes on stdout, then lets the entry point run. */
function bulkPreload(): string {
  const dir = mkdtempSync(join(tmpdir(), "exit-drains-"));
  const file = join(dir, "bulk.mjs");
  writeFileSync(file, `process.stdout.write("x".repeat(${BULK - 1}) + "\\n");\n`, "utf8");
  return file;
}

/** Run the built CLI with stdout on a pipe; answer the bytes the reader received and the exit code. */
function runThroughPipe(args: readonly string[], preload: string): Promise<{ bytes: number; code: number | null; tail: string }> {
  return new Promise((resolve, reject) => {
    const root = mkdtempSync(join(tmpdir(), "exit-drains-root-"));
    const child = spawn(process.execPath, ["--import", preload, BUILT, ...args], { stdio: ["ignore", "pipe", "ignore"], env: { ...process.env, LAR_ROOT: root } });
    let bytes = 0;
    let tail = "";
    child.stdout.on("data", (chunk: Buffer) => { bytes += chunk.length; tail = (tail + chunk.toString("utf8")).slice(-200); });
    child.on("error", reject);
    child.on("close", (code) => resolve({ bytes, code, tail }));
  });
}

describe("the CLI sets its exit code and lets stdout drain", () => {
  it("the build exists: a run over a missing build proves nothing", () => {
    expect(existsSync(BUILT), `build first: ${BUILT}`).toBe(true);
  });

  it("a verb that succeeds delivers the queued bulk and its own answer through a pipe, exit 0", async () => {
    const r = await runThroughPipe(["help"], bulkPreload());
    expect(r.bytes).toBeGreaterThan(BULK);
    expect(r.code).toBe(0);
  }, 30_000);

  it("a verb that fails delivers the queued bulk and its refusal's code through a pipe, never a bare exit", async () => {
    const r = await runThroughPipe(["nosuchverb"], bulkPreload());
    expect(r.bytes).toBeGreaterThanOrEqual(BULK);
    expect(r.code).toBe(2);
  }, 30_000);
});
