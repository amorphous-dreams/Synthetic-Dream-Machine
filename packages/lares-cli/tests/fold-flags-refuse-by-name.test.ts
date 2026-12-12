/**
 * fold-flags-refuse-by-name — a folded sub-path refuses by name any flag it does not read.
 *
 * A door's carriers take a union over every sub-verb, so a param a sibling takes could ride a sub-verb that ignores it:
 * `persona raise-sign face=2` signing as persona 0, `vessel request cancel=true dry-run=true` withdrawing for real. The
 * dispatcher narrows the line to the carrier its words route to (`lineTakes`).
 */
import { describe, test, expect, vi, afterEach } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { dispatch } from "../src/bin/lares.js";
import { needsFreshBuild } from "../src/build-freshness.js";
import { parseArgs } from "../src/parse-args.js";

async function run(argv: string[]): Promise<{ code: number; err: string }> {
  const err: string[] = [];
  const lo = vi.spyOn(console, "log").mockImplementation(() => {});
  const le = vi.spyOn(console, "error").mockImplementation((...a) => { err.push(a.map(String).join(" ")); });
  try { return { code: await dispatch(argv), err: err.join("\n") }; }
  finally { lo.mockRestore(); le.mockRestore(); }
}
afterEach(() => vi.restoreAllMocks());

describe("a folded sub-path refuses the flags it does not read", () => {

  test("kahua's retired list spelling answers its door's moved pointer, never an unknown flag", async () => {
    const k = await run(["kahua", "list", "face=1", "json=false"]);
    expect(k.code).not.toBe(0);
    expect(k.err).toContain("moved to `kahua get");
    expect(k.err).not.toContain("unknown param");
  });


  test("★ an address rides the call door: every dash flag beside it refuses before any dispatch, naming the address's help ★", async () => {
    for (const flag of [["--draft"], ["--dry-run"], ["--bag", "b"], ["--from", "b"], ["--change-id", "c"], ["--debounce", "5"]] as const) {
      const r = await run(["lar:///carriage.record.adds", ...flag, "json=false"]);
      expect(r.code, flag.join(" ")).toBe(2);
      expect(r.err).toContain("dash-flag-refused: dash flags refused; params ride as name=value (lares help lar:///carriage.record.adds)");
    }
  });

  test("★ ingest watch=true refuses the one-shot params at the door, and no door names a quiet window ★", async () => {
    const a = await run(["ingest", "watch=true", "tag-blobs=true", "source=x", "to=y", "json=false"]);
    expect(a.code).toBe(2);
    expect(a.err).toContain("tag-blobs= ride the one-shot ingest alone");
    // The watcher takes no pacing param: `debounce=` burned with its settle window, so no refusal names it.
    const b = await run(["ingest", "debounce=5", "source=x", "to=y", "json=false"]);
    expect(b.err).not.toContain("quiet window");
  });

  test("★ vessel request never gates on a fresh build: a read and a withdrawal run beside a standing daemon ★", () => {
    expect(needsFreshBuild(parseArgs(["vessel", "request", "req-1", "cancel=true"]))).toBe(false);
    expect(needsFreshBuild(parseArgs(["vessel", "request", "req-1"]))).toBe(false);
    // CONTROL: a founding sub-door still gates.
    expect(needsFreshBuild(parseArgs(["found"]))).toBe(true);
  });

  test("★ a call verb folds no flag on this side: every dash spelling refuses `dash-flag-refused`, naming the door's help (the carrier's #/takes binds params in the VM) ★", async () => {
    for (const argv of [
      ["get", "title=lar:///x", "--fields", "text"],
      ["get", "title=lar:///x", "--max-bytes", "4096"],
      ["get", "title=Note", "--after", "1.0123456789abcdef"],
      ["get", "title=lar:///x", "--slot", "#/a"],
      ["get", "title=lar:///x", "--all"],
    ] as const) {
      const r = await run([...argv, "json=false"]);
      expect(r.code, argv.join(" ")).toBe(2);
      expect(r.err).toContain("dash-flag-refused: dash flags refused; params ride as name=value (lares help get)");
    }
  });
});

describe("★ each param binds by the kind its carrier states (kind/switch, or a value) ★", () => {
  test("★ every cli carrier's arg entry states its kind: kind/switch, a takes/ shape, or a seat; none rides inferred ★", () => {
    const afford = join(import.meta.dirname, "..", "..", "..", "bags", "lares");
    const unstated: string[] = [];
    for (const file of readdirSync(afford).filter((f) => f.endsWith(".mem") && f !== "README.mem")) {
      const text = readFileSync(join(afford, file), "utf8");
      for (const m of text.matchAll(/<<has entity=`arg` name=`([^`]+)` params=`([^`]*)`>>/g)) {
        if (!/(^|\s)(kind\/switch|takes\/\S+|seat\/\d+)/.test(m[2]!)) unstated.push(`${file} ${m[1]}`);
      }
    }
    expect(unstated, "state kind/switch or a takes/ shape on each entry").toEqual([]);
  });
});
