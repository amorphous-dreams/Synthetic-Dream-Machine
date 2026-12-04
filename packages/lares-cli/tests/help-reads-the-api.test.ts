/**
 * help-reads-the-api — `lares help` lists the acts from the API surface (every carrier wearing lar:///ha.ka.ba/lares/api, as the
 * pack bakes them), grouped by the compass the API root renders (lar.ha, lar.ka, lar.ba), and `lares help <bearing>` reads one
 * carrier's card: its role, its takes, its refusals. The doors the lifecycle verbs run stay their own family beneath.
 */
import { describe, test, expect, vi, afterEach } from "vitest";
import { dispatch } from "../src/bin/lares.js";
import { affordancePack, packCompass, larBearing } from "@lararium/tw5/affordance-pack";
import { compassHelpLines, bearingAddress } from "../src/command-help.js";

async function run(argv: string[]): Promise<{ code: number; out: string; err: string }> {
  const out: string[] = []; const err: string[] = [];
  const lo = vi.spyOn(console, "log").mockImplementation((...a) => { out.push(a.map(String).join(" ")); });
  const le = vi.spyOn(console, "error").mockImplementation((...a) => { err.push(a.map(String).join(" ")); });
  try { const code = await dispatch(argv); return { code, out: out.join("\n"), err: err.join("\n") }; }
  finally { lo.mockRestore(); le.mockRestore(); }
}
afterEach(() => vi.restoreAllMocks());

const pack = affordancePack();
const bearings = Object.keys(pack.carriers).map((a) => larBearing(a)!);

describe("`lares help` lists the acts by compass", () => {
  test("★ every act the pack holds stands once, under its heading, one line with its role ★", async () => {
    const r = await run(["help"]);
    expect(r.code).toBe(0);
    for (const [facet, addresses] of packCompass("ha")) {
      expect(r.out, facet).toMatch(new RegExp(`^${facet} \\(${addresses.length}\\)`, "m"));
      for (const address of addresses) {
        const rows = r.out.split("\n").filter((l) => l.startsWith(`  ${larBearing(address)}  `));
        expect(rows.length, address).toBe(1);
        const role = pack.carriers[address]!.role.trim();
        if (role) expect(rows[0], address).toContain(role);
      }
    }
  });

  test("`compass=ka` and `compass=ba` regroup the same acts; an unknown axis refuses naming the three", async () => {
    for (const axis of ["ka", "ba"] as const) {
      const r = await run(["help", `compass=${axis}`]);
      expect(r.code, axis).toBe(0);
      for (const [facet, addresses] of packCompass(axis)) expect(r.out, `${axis}:${facet}`).toMatch(new RegExp(`^${facet} \\(${addresses.length}\\)`, "m"));
    }
    const bad = await run(["help", "compass=up"]);
    expect(bad.code).toBe(2);
    expect(bad.err).toMatch(/ha.*ka.*ba/);
  });

  test("the lines come from one reading: compassHelpLines draws the pack, no list stands beside it", () => {
    const lines = compassHelpLines("ha", pack);
    expect(lines.filter((l) => l.startsWith("  ")).length).toBe(bearings.length);
  });

  test("the lifecycle doors keep their own family beneath the acts", async () => {
    const r = await run(["help"]);
    const at = r.out.indexOf("Lifecycle");
    expect(at).toBeGreaterThan(r.out.indexOf("engine ("));
    expect(r.out.slice(at)).toMatch(/^\s+(✍ )?vessel\s/m);
  });
});

describe("`lares help <bearing>` renders the carrier's card", () => {
  test.each(["engine.record.reads", "lar:///engine.record.reads"])("%s reads takes, refusals and role", async (word) => {
    const r = await run(["help", word]);
    expect(r.code, r.err).toBe(0);
    expect(r.out).toContain("lar:///engine.record.reads");
    expect(r.out).toContain(pack.carriers["lar:///engine.record.reads"]!.role.trim());
    expect(r.out).toMatch(/Flags:/);
    expect(r.out).toMatch(/Refuses/);
  });

  test("bearingAddress resolves a bare bearing and refuses a word no carrier bears", () => {
    expect(bearingAddress("engine.record.reads")).toBe("lar:///engine.record.reads");
    expect(bearingAddress("lar:///engine.record.reads")).toBe("lar:///engine.record.reads");
    expect(bearingAddress("no.such.act")).toBeUndefined();
    expect(bearingAddress("vessel")).toBeUndefined();
  });

  test("a bearing the pack holds no carrier for refuses by name with the listing as its cure", async () => {
    const r = await run(["help", "no.such.act"]);
    expect(r.code).toBe(2);
    expect(r.err).toContain('unknown command "no.such.act"');
  });
});
