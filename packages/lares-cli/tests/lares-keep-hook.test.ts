/**
 * lares-keep-hook — the SessionEnd hook the house seats in the operator's Claude settings (`lares home tend`,
 * lar:///ha.ka.ba/lares/cli/reality-tunnel): each session's end runs `lares rite keep if-due=true`.
 *
 *   KHK1  the hook starts this checkout's `lares rite keep if-due=true json=false` and exits 0 at once, never waiting on the keep:
 *         a SessionEnd hook holds a short budget, and a keep cuts, commits and pushes;
 *   KHK2  the keep's own lines land as the tiddler `$:/status/lares/keep-last` through the CLI's put under the house root the shim
 *         names (LARES_HOUSE), so a keep that refused (no return left, a secret-shaped string) leaves its reading where the operator
 *         finds it: the house standing dark, the put rests in the one outbox (iris#/outbox) and pours at the next call. No drawer
 *         rests under run/;
 *   KHK3  a checkout with no CLI standing exits 0 and writes nothing: a session's end never stops for the house;
 *   KHK4  no house root named (no LAR_ROOT, no LARES_HOUSE): the keep still starts, and the hook puts nothing, no home or XDG
 *         state directory standing in.
 *
 * A scratch tree and a scratch HOME; the `lares` the hook runs here is a recorder.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const HOOK = join(import.meta.dirname, "..", ".claude-plugin", "hooks", "lares-keep-hook.mjs");
let scratch: string;
beforeEach(() => { scratch = mkdtempSync(join(tmpdir(), "lar-keep-hook-")); });
afterEach(() => { rmSync(scratch, { recursive: true, force: true }); });

/** The recorder `lares` the hook runs: each line it ran lands as `<SEEN>.<first word>` (its argv, its LARES_HOUSE, its stdin). */
const RECORDER = (before = "") => `import { readFileSync, writeFileSync } from "node:fs";\n${before}\n` +
  `const argv = process.argv.slice(2); let stdin = ""; if (argv[0] === "put") { try { stdin = readFileSync(0, "utf8"); } catch {} }\n` +
  `writeFileSync(process.env.SEEN + "." + argv[0], JSON.stringify({ argv, house: process.env.LARES_HOUSE ?? null, stdin }));\n`;

/** The hook in a scratch checkout, run to its exit under a scratch HOME; the answer names how long it held the session. */
function run(withCli: string | null, named = true, waitFor: "put" | "rite" = "put"): { status: number | null; ms: number; keep: Seen | null; put: Seen | null; home: string; house: string } {
  const hooks = join(scratch, "packages/lares-cli/.claude-plugin/hooks"), bin = join(scratch, "packages/lares-cli/bin"), home = join(scratch, "home");
  mkdirSync(hooks, { recursive: true });
  mkdirSync(bin, { recursive: true });
  mkdirSync(home, { recursive: true });
  copyFileSync(HOOK, join(hooks, "lares-keep-hook.mjs"));
  copyFileSync(join(HOOK, "..", "lares-house-root.mjs"), join(hooks, "lares-house-root.mjs"));
  if (withCli !== null) writeFileSync(join(bin, "lares.mjs"), withCli);
  const house = join(scratch, "house");
  if (named) { mkdirSync(join(home, ".lares"), { recursive: true }); writeFileSync(join(home, ".lares", "lares-surface.env"), `LARES_HOUSE=${house}\n`); }
  const env: NodeJS.ProcessEnv = { PATH: process.env["PATH"] ?? "", HOME: home, XDG_STATE_HOME: join(scratch, "xdg"), SEEN: join(scratch, "seen") };
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [join(hooks, "lares-keep-hook.mjs")], { env, input: JSON.stringify({ hook_event_name: "SessionEnd", reason: "exit" }), encoding: "utf8", timeout: 10_000 });
  const ms = Date.now() - t0;
  const seen = (word: string): Seen | null => { const f = join(scratch, `seen.${word}`); return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) as Seen : null; };
  // The keep outlives the hook: wait for the recorder's own mark, inside a bound.
  const until = Date.now() + 8000;
  while (withCli !== null && seen(waitFor) === null && Date.now() < until) spawnSync(process.execPath, ["-e", "setTimeout(() => {}, 50)"]);
  return { status: r.status, ms, keep: seen("rite"), put: seen("put"), home, house };
}
interface Seen { readonly argv: string[]; readonly house: string | null; readonly stdin: string }

describe("the keep hook at a session's end", () => {
  test("KHK1 KHK2 RED: the hook starts `lares rite keep if-due=true json=false`, exits 0 without waiting on it, and the keep's lines land through the CLI's put", () => {
    // A keep that takes a second and a half: the hook returns long before it ends.
    const out = run(RECORDER('if (process.argv[2] === "rite") { console.error("keep: no keep lei holds a return"); await new Promise((r) => setTimeout(r, 1500)); }'));
    expect(out.status).toBe(0);
    expect(out.ms).toBeLessThan(1400);
    expect(out.keep!.argv).toEqual(["rite", "keep", "if-due=true", "json=false"]);
    expect(out.put!.argv).toEqual(["put", "title=$:/status/lares/keep-last", "file=-", "recipe=default"]);
    expect(out.put!.house).toBe(out.house);
    expect(out.put!.stdin).toMatch(/^keep hook: session end \(exit\); lares rite keep if-due=true\n/);
    expect(out.put!.stdin).toContain("keep: no keep lei holds a return");
    expect(existsSync(join(out.house, "run"))).toBe(false);
  });

  test("KHK3 RED: a checkout with no CLI standing exits 0 and writes nothing", () => {
    const out = run(null);
    expect(out.status).toBe(0);
    expect(existsSync(join(out.house, "run"))).toBe(false);
  });

  test("KHK4 RED: no house root named, the keep still starts and the hook puts nothing", () => {
    const out = run(RECORDER(), false, "rite");
    expect(out.status).toBe(0);
    expect(out.keep!.argv).toEqual(["rite", "keep", "if-due=true", "json=false"]);
    spawnSync(process.execPath, ["-e", "setTimeout(() => {}, 300)"]);
    expect(existsSync(join(scratch, "seen.put"))).toBe(false);
    expect(existsSync(join(out.home, ".local"))).toBe(false);
    expect(existsSync(join(scratch, "xdg"))).toBe(false);
    expect(existsSync(join(scratch, "house"))).toBe(false);
  });
});
