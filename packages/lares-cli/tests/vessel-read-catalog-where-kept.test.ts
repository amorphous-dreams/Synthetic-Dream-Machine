/**
 * `lares vessel read` finds the retention guards' catalog where the house keeps canon, not only beside the running CLI.
 * Inside the vessel the CLI runs from `/app` (the image, no bags) and the checkout rests at `/workspace`, `LAR_BAGS`
 * naming its bags: the read looks there first.
 *
 *   VR2 vessel-read-reads-the-catalog-where-kept: a checkout beside `LAR_BAGS` carries the carrier; the guards read from
 *       it (its own item id answers), and no skew line stands.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { CARRIER } from "../src/reality-tunnel/catalog.js";

const { dispatch } = await import("../src/bin/lares.js");

const roots: string[] = [];
const saved = { root: process.env["LAR_ROOT"], bags: process.env["LAR_BAGS"], home: process.env["HOME"] };
afterEach(() => {
  vi.restoreAllMocks();
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
  for (const [k, v] of [["LAR_ROOT", saved.root], ["LAR_BAGS", saved.bags], ["HOME", saved.home]] as const) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

const CATALOG = [
  "```toml reality-tunnel",
  'seed = "bags/seed.mem"',
  'hooks = "hooks"',
  "",
  "[[home]]",
  'id = "claude.retain"',
  'host = "claude"',
  'homes = "all"',
  'kind = "json-floor"',
  'file = ".claude/settings.json"',
  'key = "cleanupPeriodDays"',
  "floor = 99999",
  'what = "kept where the house keeps canon"',
  "```",
  "",
].join("\n");

describe("vessel read finds the catalog where the house keeps it", () => {
  test("VR2 vessel-read-reads-the-catalog-where-kept: the checkout beside LAR_BAGS answers", async () => {
    const root = mkdtempSync(join(tmpdir(), "lares-read-kept-"));
    roots.push(root);
    mkdirSync(join(root, "hearth", "vessel"), { recursive: true });
    const checkout = join(root, "checkout");
    mkdirSync(dirname(join(checkout, CARRIER)), { recursive: true });
    writeFileSync(join(checkout, CARRIER), CATALOG);
    process.env["LAR_ROOT"] = root;
    process.env["LAR_BAGS"] = join(checkout, "bags");
    // The guard reads a home that carries `.claude`; the runner's own home may carry none (a CI runner), so the test seats one.
    const home = join(root, "home");
    mkdirSync(join(home, ".claude"), { recursive: true });
    process.env["HOME"] = home;
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
    let output = "";
    const write = process.stdout.write;
    process.stdout.write = ((c: unknown) => { output += String(c); return true; }) as typeof process.stdout.write;
    try {
      const code = await dispatch(["vessel", "read", `root=${root}`, "json=true", "skip-build=true"]);
      expect(code).toBe(0);
    } finally {
      process.stdout.write = write;
    }
    const data = (JSON.parse(output) as { data: Record<string, unknown> }).data;
    expect(data).not.toHaveProperty("memoryGuardsUnread");
    expect((data["memoryGuards"] as { id: string }[]).map((g) => g.id)).toEqual(["claude.retain"]);
  });
});
