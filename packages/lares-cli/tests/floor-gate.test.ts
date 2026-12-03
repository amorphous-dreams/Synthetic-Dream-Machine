/**
 * floor-gate — the host's half of the machine's work floor (lar:///ha.ka.ba/lares/afford/engine.floor.paces): the facts read
 * off a fixture `/proc`, the line's three spellings, a lit run asking, waiting and running, a dark run (no door, or no judge)
 * running metered and projecting its record, a hand's stop and the C: floor killing the group. RED-FIRST: written by
 * floor-in-the-wiki#2.
 */
import { describe, expect, test } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ancestryOf, askTitle, FLOOR_KEY_ENV, floorLineOf, insideKeyOf, floorRun, floorStop, goneAmong, holdTitle, keyOf, procStat, projectionFileOf, lastTitleOf, gaugeTitleOf,
  STOPPED_EXIT, type Fields, type FloorHouse, type HostFacts,
} from "../src/floor-gate.js";

const G = 1024 ** 3;

/** A fixture process table: pid → [ppid, start]. */
function facts(table: Record<number, [number, string]>, pid: number, free: () => number | null = () => null): HostFacts {
  return {
    pid,
    stat: (p) => (table[p] ? { ppid: table[p]![0], start: table[p]![1] } : null),
    cFree: free, load: () => 0, cores: () => 8,
  };
}

/** A fake house: a Map of records, the judge a function the test plants, the watch a short tick. */
function fakeHouse(judge: (title: string, fields: Fields, map: Map<string, Fields>) => void = () => undefined, lit = true) {
  const deleted: string[] = [];
  const map = new Map<string, Fields>();
  const puts: { title: string; fields: Record<string, string> }[] = [];
  const house: FloorHouse = {
    async put(title, fields, opts) {
      if (!lit) return false;
      if (opts?.create && map.has(title)) return false;
      puts.push({ title, fields });
      const next = { ...(map.get(title) ?? {}), ...fields, title };
      map.set(title, next);
      judge(title, next, map);
      return true;
    },
    async get(title) { return lit ? (map.get(title) ?? null) : undefined; },
    async titles(prefix) { return lit ? [...map.keys()].filter((t) => t.startsWith(prefix)).sort() : undefined; },
    async wait(_title, _ms, signal) { await new Promise((r) => { const t = setTimeout(r, 5); signal?.addEventListener("abort", () => { clearTimeout(t); r(undefined); }); }); },
    async delete(title) { if (!lit) return false; deleted.push(title); return map.delete(title); },
  };
  return { house, map, puts, deleted };
}

const quiet = { say: () => undefined, holdMs: 5, judgeMs: 20, meter: { pace: 10, grace: 200 } };

describe("the host's facts", () => {
  test("procStat reads ppid and start tick past a comm holding spaces and parens", () => {
    const proc = mkdtempSync(join(tmpdir(), "floor-proc-"));
    mkdirSync(join(proc, "42"));
    const fields = Array.from({ length: 50 }, (_, i) => String(i + 3));
    fields[0] = "S"; fields[1] = "7"; fields[19] = "998877";
    writeFileSync(join(proc, "42", "stat"), `42 (node (a) b) ${fields.join(" ")}`);
    expect(procStat(42, proc)).toEqual({ ppid: 7, start: "998877" });
    expect(procStat(43, proc)).toBeNull();
  });

  test("keys, ancestry and the gone read come off the process table", () => {
    const f = facts({ 30: [20, "s30"], 20: [10, "s20"], 10: [1, "s10"], 1: [0, "s1"] }, 30);
    expect(keyOf(30, f)).toBe("30-s30");
    expect(ancestryOf(30, f)).toEqual(["20-s20", "10-s10"]);
    expect(goneAmong(["20-s20", "20-other", "99-x"], f)).toEqual(["20-other", "99-x"]);
  });
});

describe("the line", () => {
  test("run takes the command after it; stop names a key; bare reads the ledger", () => {
    expect(floorLineOf(["run", "pnpm", "build"], { holder: "door", budget: "3" }, "u")).toMatchObject({ step: "run", holder: "door", budgetGb: 3, command: ["pnpm", "build"] });
    expect(floorLineOf([], {}, "u")).toMatchObject({ step: "ledger", holder: "u" });
    expect(floorLineOf(["stop"], { key: "1-2" }, "u")).toMatchObject({ step: "stop", key: "1-2" });
    expect(() => floorLineOf(["run"], {}, "u")).toThrow(/after a bare '--'/);
    expect(() => floorLineOf(["stop"], {}, "u")).toThrow(/key=/);
    expect(() => floorLineOf(["run", "x"], { budget: "0" }, "u")).toThrow(/positive/);
    expect(() => floorLineOf(["walk"], {}, "u")).toThrow(/unknown step/);
  });
});

describe("a lit run", () => {
  const f = () => facts({ 30: [20, "s30"], 20: [1, "s20"] }, 30);

  test("asks, is admitted, runs, and lands done on its ask", async () => {
    const { house, map, puts } = fakeHouse((title, fields, m) => {
      if (title.includes("/ask/") && !fields["status"] && !fields["done"]) m.set(title, { ...fields, status: "admitted" });
    });
    const code = await floorRun(floorLineOf(["run", "bash", "-c", "exit 0"], { holder: "h" }, "u"), { house, facts: f(), ...quiet });
    expect(code).toBe(0);
    expect(puts[0]!.fields).toMatchObject({ holder: "h", command: "bash -c exit 0", ancestry: "20-s20", asked: "1" });
    expect(map.get(askTitle("30-s30"))).toMatchObject({ done: "1", code: "0", verdict: "GREEN" });
  });

  test("a waiter re-asks with fresh facts and runs once admitted, passing the command's code through", async () => {
    const said: string[] = [];
    const { house, puts } = fakeHouse((title, fields, m) => {
      if (!title.includes("/ask/") || fields["done"]) return;
      m.set(title, { ...fields, status: fields["asked"] === "1" ? "waiting" : "admitted", reason: "the load reads 9.00 against 8 cores" });
    });
    const code = await floorRun(floorLineOf(["run", "bash", "-c", "exit 5"], {}, "u"), { house, facts: f(), ...quiet, say: (s) => said.push(s) });
    expect(code).toBe(5);
    expect(said.some((s) => /waits: the load reads 9\.00/.test(s))).toBe(true);
    expect(puts.some((p) => p.fields["asked"] === "2")).toBe(true);
    expect(said.at(-1)).toMatch(/^floor: RED run=30-s30 /);
  });

  test("a hand's stop on the hold kills the group: STOPPED", async () => {
    const { house, map } = fakeHouse((title, fields, m) => {
      if (title.includes("/ask/") && !fields["status"] && !fields["done"]) {
        m.set(title, { ...fields, status: "admitted" });
        m.set(holdTitle("30-s30"), { title: holdTitle("30-s30"), holder: "h", gate: "30-s30" });
      }
    });
    const run = floorRun(floorLineOf(["run", "bash", "-c", "sleep 30"], {}, "u"), { house, facts: f(), ...quiet });
    await new Promise((r) => setTimeout(r, 150));
    expect(await floorStop("30-s30", house, () => undefined)).toBe(0);
    await run;
    expect(map.get(askTitle("30-s30"))?.["verdict"]).toBe("STOPPED");
    expect(await floorStop("99-x", house, () => undefined)).toBe(2);
  });

  test("C: falling under the floor stops the group and exits 65", async () => {
    let reads = 0;
    const low = facts({ 30: [1, "s30"] }, 30, () => (reads++ < 2 ? 38 * G : 33 * G));
    const { house } = fakeHouse((title, fields, m) => { if (title.includes("/ask/") && !fields["status"] && !fields["done"]) m.set(title, { ...fields, status: "admitted" }); });
    expect(await floorRun(floorLineOf(["run", "bash", "-c", "sleep 30"], {}, "u"), { house, facts: low, ...quiet })).toBe(STOPPED_EXIT);
  });
});

describe("a dark run", () => {
  test("no door answers: the run proceeds metered and its record lands in the herm's projection", async () => {
    const root = mkdtempSync(join(tmpdir(), "floor-dark-"));
    const said: string[] = [];
    const { house } = fakeHouse(undefined, false);
    const code = await floorRun(floorLineOf(["run", "bash", "-c", "exit 3"], { holder: "lares-alpha#00001" }, "u"), { house, facts: facts({ 30: [1, "s30"] }, 30), houseRoot: root, ...quiet, say: (s) => said.push(s) });
    expect(code).toBe(3);
    const file = projectionFileOf(root, lastTitleOf("lares-alpha#00001"));
    expect(file).toMatch(/projections\/realms\/herm\/wikis\/herm\/ha\.ka\.ba\/herm\/floor\/last\/lares-alpha%2300001\.tid$/);
    expect(existsSync(file)).toBe(true);
    expect(readFileSync(file, "utf8")).toMatch(/verdict: RED[\s\S]*band: dark/);
    expect(said.at(-1)).toMatch(/\[dark\]/);
  });

  test("a lit run leaves its bytes-written gauge through the record door, and writes nothing into the projection (herm-logs)", async () => {
    const root = mkdtempSync(join(tmpdir(), "floor-gauge-"));
    const { house, map } = fakeHouse((title, fields, m) => { if (title.includes("/ask/") && !fields["status"] && !fields["done"]) m.set(title, { ...fields, status: "admitted" }); });
    const code = await floorRun(floorLineOf(["run", "bash", "-c", "exit 0"], { holder: "door" }, "u"), { house, facts: facts({ 30: [1, "s30"] }, 30), houseRoot: root, env: {}, ...quiet });
    expect(code).toBe(0);
    const gauge = map.get(gaugeTitleOf("30-s30"));
    expect(gauge).toMatchObject({ holder: "door", verdict: "GREEN", "wrote-bytes": expect.any(String) });
    expect(gauge?.["band"]).toBeUndefined();
    expect(existsSync(projectionFileOf(root, gaugeTitleOf("30-s30")))).toBe(false);
  });

  test("a dark run leaves its gauge in the herm's projection, where no door answers", async () => {
    const root = mkdtempSync(join(tmpdir(), "floor-gauge-dark-"));
    const { house } = fakeHouse(undefined, false);
    const code = await floorRun(floorLineOf(["run", "bash", "-c", "exit 0"], { holder: "door" }, "u"), { house, facts: facts({ 30: [1, "s30"] }, 30), houseRoot: root, env: {}, ...quiet });
    expect(code).toBe(0);
    const file = projectionFileOf(root, gaugeTitleOf("30-s30"));
    expect(file).toMatch(/projections\/realms\/herm\/wikis\/herm\/ha\.ka\.ba\/herm\/floor\/gauge\/30-s30\.tid$/);
    const body = readFileSync(file, "utf8");
    expect(body).toMatch(/title: lar:\/\/\/ha\.ka\.ba\/herm\/floor\/gauge\/30-s30/);
    expect(body).toMatch(/holder: door/);
    expect(body).toMatch(/wrote-bytes: \d*/);
    expect(body).toMatch(/verdict: GREEN/);
  });

  test("a door that answers with no judge runs dark after the judge span", async () => {
    const said: string[] = [];
    const { house } = fakeHouse();
    const code = await floorRun(floorLineOf(["run", "true"], {}, "u"), { house, facts: facts({ 30: [1, "s30"] }, 30), houseRoot: null, ...quiet, say: (s) => said.push(s) });
    expect(code).toBe(0);
    expect(said.some((s) => /no judge answered/.test(s))).toBe(true);
  });
});

describe("a run inside a held run (floor-in-the-wiki#3)", () => {
  test("insideKeyOf counts the marker only where it names a live ancestor with the same start tick", () => {
    const f = facts({ 30: [20, "s30"], 20: [10, "s20"], 10: [1, "s10"] }, 30);
    expect(insideKeyOf({ [FLOOR_KEY_ENV]: "10-s10" }, f)).toBe("10-s10");
    expect(insideKeyOf({ [FLOOR_KEY_ENV]: "10-other" }, f)).toBeNull();
    expect(insideKeyOf({ [FLOOR_KEY_ENV]: "77-s77" }, f)).toBeNull();
    expect(insideKeyOf({ [FLOOR_KEY_ENV]: "30-s30" }, f)).toBeNull();
    expect(insideKeyOf({}, f)).toBeNull();
  });

  test("a nested run rides inside at once: no ask, no ledger write, the command's code passed through", async () => {
    const said: string[] = [];
    const { house, puts } = fakeHouse();
    const env = { ...process.env, [FLOOR_KEY_ENV]: "20-s20" };
    const code = await floorRun(floorLineOf(["run", "bash", "-c", 'test "$LARES_FLOOR_KEY" = 20-s20 && exit 4'], {}, "u"), { house, facts: facts({ 30: [20, "s30"], 20: [1, "s20"] }, 30), env, ...quiet, say: (s) => said.push(s) });
    expect(code).toBe(4);
    expect(puts).toEqual([]);
    expect(said[0]).toMatch(/rides inside 20-s20/);
    expect(said.at(-1)).toMatch(/^floor: RED run=30-s30 \[inside\] /);
  });

  test("an admitted run hands its own key to its command, so a heavy tool beneath reads itself inside", async () => {
    const { house } = fakeHouse((title, fields, m) => { if (title.includes("/ask/") && !fields["status"] && !fields["done"]) m.set(title, { ...fields, status: "admitted" }); });
    const code = await floorRun(floorLineOf(["run", "bash", "-c", 'test "$LARES_FLOOR_KEY" = 30-s30'], {}, "u"), { house, facts: facts({ 30: [1, "s30"] }, 30), env: {}, ...quiet });
    expect(code).toBe(0);
  });

  test("an ask no judge answers is withdrawn, so no unjudged ask stands in the ledger; the record lands dark", async () => {
    const root = mkdtempSync(join(tmpdir(), "floor-nojudge-"));
    const { house, map, deleted } = fakeHouse();
    const code = await floorRun(floorLineOf(["run", "true"], { holder: "door" }, "u"), { house, facts: facts({ 30: [1, "s30"] }, 30), houseRoot: root, env: {}, ...quiet });
    expect(code).toBe(0);
    expect(deleted).toEqual([askTitle("30-s30")]);
    expect(map.has(askTitle("30-s30"))).toBe(false);
    expect(readFileSync(projectionFileOf(root, lastTitleOf("door")), "utf8")).toMatch(/verdict: GREEN[\s\S]*band: dark/);
  });
});
