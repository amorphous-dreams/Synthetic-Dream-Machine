/**
 * floor-gate — the host's half of the machine's work floor (lar:///engine.floor.paces): the facts read
 * off a fixture `/proc`, the line's three spellings, the floor held by the kernel's flock (no ask, no
 * watch, no long poll), a stop reaching the gate by signal, the C: floor killing the group, and the verdict records landing in
 * the herm (or its projection where no door answers).
 */
import { describe, expect, test } from "vitest";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ancestryOf, FLOOR_KEY_ENV, floorLineOf, floorLockFile, floorLockPlace, insideKeyOf, floorRun, floorStop, hostFloorLock, keyOf, procStat, memAvailable, memPressure, projectionFileOf, lastTitleOf,
  STOP_SIGNAL, STOPPED_EXIT, type Fields, type FloorHouse, type FloorLock, type HostFacts,
} from "../src/floor-gate.js";

const G = 1024 ** 3;

/** A fixture process table: pid → [ppid, start]. */
function facts(table: Record<number, [number, string]>, pid: number, free: () => number | null = () => null): HostFacts {
  return { pid, stat: (p) => (table[p] ? { ppid: table[p]![0], start: table[p]![1] } : null), cFree: free };
}

/** A fake house: a Map of records; `lit` false answers no door. Every call it takes lands in `calls`. */
function fakeHouse(lit = true) {
  const map = new Map<string, Fields>();
  const calls: string[] = [];
  const house: FloorHouse = {
    async put(title, fields) { calls.push(`put ${title}`); if (!lit) return false; map.set(title, { ...(map.get(title) ?? {}), ...fields, title }); return true; },
    async get(title) { calls.push(`get ${title}`); return lit ? (map.get(title) ?? null) : undefined; },
    async titles(prefix) { calls.push(`titles ${prefix}`); return lit ? [...map.keys()].filter((t) => t.startsWith(prefix)).sort() : undefined; },
  };
  return { house, map, calls };
}

/** A fake floor lock: free, or held by another until `free()` runs. */
function fakeLock(held = false) {
  const events: string[] = [];
  let open: () => void = () => undefined;
  const freed = new Promise<void>((r) => { open = r; });
  const lock: FloorLock = {
    async tryTake() { if (held) return null; events.push("took"); return async () => { events.push("released"); }; },
    async take() { await freed; events.push("took after wait"); return async () => { events.push("released"); }; },
    holder: () => (held ? { pid: 77, cmdline: "node door.mjs" } : null),
  };
  return { lock, events, free: () => open() };
}

const quiet = { say: () => undefined, meter: { pace: 10 }, stops: () => () => undefined };

describe("the host's memory facts", () => {
  test("meminfo and PSI fixtures read; a host without /proc/pressure leaves the fact absent", () => {
    const proc = mkdtempSync(join(tmpdir(), "floor-mem-"));
    writeFileSync(join(proc, "meminfo"), "MemTotal:  16000000 kB\nMemAvailable:    2048 kB\n");
    expect(memAvailable(proc)).toBe(2048 * 1024);
    expect(memPressure(proc)).toBeNull();
    mkdirSync(join(proc, "pressure"));
    writeFileSync(join(proc, "pressure", "memory"), "some avg10=3.25 avg60=1.00 avg300=0.50 total=99\nfull avg10=1.00 avg60=0 avg300=0 total=1\n");
    expect(memPressure(proc)).toBe(3.25);
    expect(memAvailable(join(proc, "none"))).toBeNull();
  });
});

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

  test("keys and ancestry come off the process table", () => {
    const f = facts({ 30: [20, "s30"], 20: [10, "s20"], 10: [1, "s10"], 1: [0, "s1"] }, 30);
    expect(keyOf(30, f)).toBe("30-s30");
    expect(ancestryOf(30, f)).toEqual(["20-s20", "10-s10"]);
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

describe("the floor held by the kernel's flock", () => {
  const f = () => facts({ 30: [20, "s30"], 20: [1, "s20"] }, 30);

  // house-sheds-what-it-made (writers.leave-only-what-is-read): the per-run `gauge/<key>` copy grew one write-only record per run
  // (518 and climbing, no reader); `last/<holder>` already carries the same entry, so the run lands that one alone.
  test("a run takes the lock, runs, frees it, and lands its holder's verdict: one config read and one put, no ask, no watch, no per-run gauge", async () => {
    const { house, map, calls } = fakeHouse();
    const { lock, events } = fakeLock();
    const code = await floorRun(floorLineOf(["run", "bash", "-c", "exit 0"], { holder: "h" }, "u"), { house, facts: f(), lock, ...quiet });
    expect(code).toBe(0);
    expect(events).toEqual(["took", "released"]);
    expect(calls).toEqual(["get lar:///ha.ka.ba/herm/floor/config", `put ${lastTitleOf("h")}`]);
    expect(map.get(lastTitleOf("h"))).toMatchObject({ holder: "h", key: "30-s30", code: "0", verdict: "GREEN", band: "admitted" });
  });

  test("a run the floor holds waits on the lock, names the holder, and runs once it frees", async () => {
    const said: string[] = [];
    const { house } = fakeHouse();
    const { lock, events, free } = fakeLock(true);
    const run = floorRun(floorLineOf(["run", "bash", "-c", "exit 5"], {}, "u"), { house, facts: f(), lock, ...quiet, say: (s) => said.push(s) });
    await new Promise((r) => setTimeout(r, 50));
    expect(events).toEqual([]);
    expect(said.some((s) => /waits: the floor stands held by pid 77 \(node door\.mjs\)/.test(s))).toBe(true);
    free();
    expect(await run).toBe(5);
    expect(events).toEqual(["took after wait", "released"]);
    expect(said.at(-1)).toMatch(/^floor: RED run=30-s30 /);
  });

  test("two gates on one real lock file run one after the other", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "floor-lock-")), "floor.lock");
    const { house } = fakeHouse();
    const log = join(mkdtempSync(join(tmpdir(), "floor-log-")), "log");
    const one = (n: string): Promise<number> => floorRun(floorLineOf(["run", "bash", "-c", `echo start-${n} >> ${log}; sleep 0.3; echo end-${n} >> ${log}`], {}, "u"), { house, facts: f(), lock: hostFloorLock(file, `test ${n}`), ...quiet });
    expect(await Promise.all([one("a"), one("b")])).toEqual([0, 0]);
    const lines = readFileSync(log, "utf8").trim().split("\n");
    expect(lines[0]!.replace("start-", "end-")).toBe(lines[1]);
  });

  test("a stop reaches the gate by its signal and kills the group: STOPPED", async () => {
    const { house, map } = fakeHouse();
    const { lock } = fakeLock();
    let hear: () => void = () => undefined;
    const run = floorRun(floorLineOf(["run", "bash", "-c", "sleep 30"], { holder: "h" }, "u"), { house, facts: f(), lock, ...quiet, stops: (on) => { hear = on; return () => undefined; } });
    await new Promise((r) => setTimeout(r, 150));
    hear();
    await run;
    expect(map.get(lastTitleOf("h"))?.["verdict"]).toBe("STOPPED");
  });

  test("floor stop signals the key's pid only where its start tick matches", async () => {
    const sent: Array<[number, string]> = [];
    const kill = (pid: number, sig: NodeJS.Signals): void => { sent.push([pid, sig]); };
    const table = facts({ 30: [1, "s30"] }, 1);
    expect(await floorStop("30-s30", table, kill, () => undefined)).toBe(0);
    expect(await floorStop("30-other", table, kill, () => undefined)).toBe(2);
    expect(await floorStop("99-x", table, kill, () => undefined)).toBe(2);
    expect(sent).toEqual([[30, STOP_SIGNAL]]);
  });

  test("C: falling under the floor stops the group and exits 65", async () => {
    let reads = 0;
    const low = facts({ 30: [1, "s30"] }, 30, () => (reads++ < 2 ? 38 * G : 33 * G));
    const { house } = fakeHouse();
    expect(await floorRun(floorLineOf(["run", "bash", "-c", "sleep 30"], {}, "u"), { house, facts: low, lock: fakeLock().lock, ...quiet })).toBe(STOPPED_EXIT);
  });

  test("the floor lock rests beside the wave lock in the one lock directory; no temp-dir fallback stands", () => {
    expect(floorLockFile({ LAR_ROOT: "/r" })).toBe("/r/lock/floor.lock");
    expect(floorLockFile({ LAR_ROOT: "/lar" })).toBe("/lar/lock/floor.lock");
    expect(floorLockFile({ LARES_HOUSE: "/h" })).toBe("/h/lock/floor.lock");
    expect(floorLockFile({}, () => "/h/.lares")).toBe("/h/.lares/lock/floor.lock");
    expect(() => floorLockFile({}, () => "")).toThrow(/no house names the lock directory/);
  });

  test("a forge-placed gate and a host-placed gate resolve the same lock file, and never hold the floor at once", async () => {
    const base = mkdtempSync(join(tmpdir(), "floor-one-lock-"));
    try {
      // the host house; the forge's /lar sees its lock dir as a bind of the host's (a symlink stands in for the bind)
      const host = join(base, "host-house");
      mkdirSync(join(host, "lock"), { recursive: true });
      const forgeRoot = join(base, "forge-lar");
      mkdirSync(forgeRoot);
      symlinkSync(join(host, "lock"), join(forgeRoot, "lock"));
      const hostFile = floorLockPlace({}, () => host);
      const forgeFile = floorLockPlace({ LAR_ROOT: forgeRoot });
      expect(realpathSync(forgeFile.replace(/floor\.lock$/, ""))).toBe(realpathSync(hostFile.replace(/floor\.lock$/, "")));
      const heldByHost = await hostFloorLock(hostFile, "host gate").tryTake();
      expect(heldByHost).not.toBeNull();
      expect(await hostFloorLock(forgeFile, "forge gate").tryTake()).toBeNull();
      await heldByHost!();
      const heldByForge = await hostFloorLock(forgeFile, "forge gate").tryTake();
      expect(heldByForge).not.toBeNull();
      expect(await hostFloorLock(hostFile, "host gate").tryTake()).toBeNull();
      await heldByForge!();
    } finally { rmSync(base, { recursive: true, force: true }); }
  });

  test("a lock directory this hand cannot write refuses by name, with the cure", () => {
    const base = mkdtempSync(join(tmpdir(), "floor-shut-"));
    chmodSync(base, 0o555);
    try {
      if (process.getuid?.() === 0) return;
      expect(() => floorLockPlace({ LAR_ROOT: base })).toThrow(/refuses the write.*\$LARES_HOUSE\/lock.*lares up/);
    } finally { chmodSync(base, 0o755); rmSync(base, { recursive: true, force: true }); }
  });
});

describe("a dark run", () => {
  test("no door answers: the run still holds the lock, runs metered, and its holder's record lands in the herm's projection, no per-run gauge beside it", async () => {
    const root = mkdtempSync(join(tmpdir(), "floor-dark-"));
    mkdirSync(join(root, "hearth"));
    const said: string[] = [];
    const { house } = fakeHouse(false);
    const { lock, events } = fakeLock();
    const code = await floorRun(floorLineOf(["run", "bash", "-c", "exit 3"], { holder: "lares-alpha" }, "u"), { house, facts: facts({ 30: [1, "s30"] }, 30), lock, houseRoot: root, ...quiet, say: (s) => said.push(s) });
    expect(code).toBe(3);
    expect(events).toEqual(["took", "released"]);
    const file = projectionFileOf(root, lastTitleOf("lares-alpha"))!;
    expect(file).toMatch(/\/realms\/herm\/wikis\/herm\/ha\.ka\.ba\/herm\/floor\/last\/lares-alpha\.tid$/);
    expect(readFileSync(file, "utf8")).toMatch(/verdict: RED[\s\S]*band: dark/);
    expect(readFileSync(file, "utf8")).toMatch(/wrote-bytes: \d*/);
    expect(existsSync(join(root, "realms", "herm", "wikis", "herm", "ha.ka.ba", "herm", "floor", "gauge"))).toBe(false);
    expect(said.at(-1)).toMatch(/\[dark\]/);
  });

  // vulcan-benches: since the bind cut the forge holds no hearth and no herm realm, only its own (`realms/forge`), so a dark
  // run there wrote into a projection it never held (EACCES) and read green while writing nothing. house-sheds-what-it-made
  // (writers.leave-only-what-is-read): the cure then sent the record into the forge wiki, where no reader reads herm titles, and
  // it rotted there (38 records); a dark record goes where its reader reads (the herm) or nowhere, so a hearthless root writes none.
  test("a hearthless root (the forge) lands no dark record: its reader reads the herm, which the root never holds", async () => {
    const root = mkdtempSync(join(tmpdir(), "floor-forge-"));
    mkdirSync(join(root, "realms", "forge", "wikis", "forge"), { recursive: true });
    const said: string[] = [];
    const code = await floorRun(floorLineOf(["run", "bash", "-c", "exit 0"], { holder: "ferry" }, "u"), { house: fakeHouse(false).house, facts: facts({ 30: [1, "s30"] }, 30), lock: fakeLock().lock, houseRoot: root, ...quiet, say: (s) => said.push(s) });
    expect(code).toBe(0);
    expect(projectionFileOf(root, lastTitleOf("ferry"))).toBeNull();
    expect(readdirSync(join(root, "realms", "forge", "wikis", "forge"))).toEqual([]);
    expect(existsSync(join(root, "realms", "herm"))).toBe(false);
    expect(said.some((s) => /could not land/.test(s))).toBe(false);
    expect(said.some((s) => /rests only in this line/.test(s))).toBe(true);
    expect(said.at(-1)).toMatch(/GREEN[\s\S]*\[dark\]/);
  });

  test("a lit run writes nothing into the projection (herm-logs)", async () => {
    const root = mkdtempSync(join(tmpdir(), "floor-gauge-"));
    const { house, map } = fakeHouse();
    const code = await floorRun(floorLineOf(["run", "bash", "-c", "exit 0"], { holder: "door" }, "u"), { house, facts: facts({ 30: [1, "s30"] }, 30), lock: fakeLock().lock, houseRoot: root, env: {}, ...quiet });
    expect(code).toBe(0);
    expect(map.get(lastTitleOf("door"))).toMatchObject({ holder: "door", verdict: "GREEN", "wrote-bytes": expect.any(String) });
    expect([...map.keys()].some((t) => t.includes("/floor/gauge/"))).toBe(false);
    expect(existsSync(projectionFileOf(root, lastTitleOf("door"))!)).toBe(false);
  });
});

describe("a run inside a held run (floor-in-the-wiki)", () => {
  test("insideKeyOf counts the marker only where it names a live ancestor with the same start tick", () => {
    const f = facts({ 30: [20, "s30"], 20: [10, "s20"], 10: [1, "s10"] }, 30);
    expect(insideKeyOf({ [FLOOR_KEY_ENV]: "10-s10" }, f)).toBe("10-s10");
    expect(insideKeyOf({ [FLOOR_KEY_ENV]: "10-other" }, f)).toBeNull();
    expect(insideKeyOf({ [FLOOR_KEY_ENV]: "77-s77" }, f)).toBeNull();
    expect(insideKeyOf({ [FLOOR_KEY_ENV]: "30-s30" }, f)).toBeNull();
    expect(insideKeyOf({}, f)).toBeNull();
  });

  test("a nested run rides inside at once: no lock, no house call, the command's code passed through", async () => {
    const said: string[] = [];
    const { house, calls } = fakeHouse();
    const { lock, events } = fakeLock(true);
    const env = { ...process.env, [FLOOR_KEY_ENV]: "20-s20" };
    const code = await floorRun(floorLineOf(["run", "bash", "-c", 'test "$LARES_FLOOR_KEY" = 20-s20 && exit 4'], {}, "u"), { house, facts: facts({ 30: [20, "s30"], 20: [1, "s20"] }, 30), lock, env, ...quiet, say: (s) => said.push(s) });
    expect(code).toBe(4);
    expect(calls).toEqual([]);
    expect(events).toEqual([]);
    expect(said[0]).toMatch(/rides inside 20-s20/);
    expect(said.at(-1)).toMatch(/^floor: RED run=30-s30 \[inside\] /);
  });

  test("a held run hands its own key to its command, so a heavy tool beneath reads itself inside", async () => {
    const { house } = fakeHouse();
    const code = await floorRun(floorLineOf(["run", "bash", "-c", 'test "$LARES_FLOOR_KEY" = 30-s30'], {}, "u"), { house, facts: facts({ 30: [1, "s30"] }, 30), lock: fakeLock().lock, env: {}, ...quiet });
    expect(code).toBe(0);
  });
});
