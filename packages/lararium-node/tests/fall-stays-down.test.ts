/**
 * A FALLEN ENGINE STAYS DOWN, AND ITS TRAP-NAMED DOCUMENT HOLDS ON EVERY PATH.
 *
 * Measured on a live house: a vessel whose engine fell decided "stays down", and then a later throw from the dead wasm
 * module (`Module terminated` at `Automerge.getHeads`, from the storage source's attach) reached no handler, Node exited,
 * and the supervisor's `restart: unless-stopped` raised it again, every few seconds. And the document the first fall named
 * in flight (a catalog bag's document) loaded again at every boot through the Repo's storage source, a path the probe's
 * hold never reached.
 *
 *   K1  a vessel that stays down absorbs every later throw from the dead engine (any caller, a throw or a rejection): no
 *       exit, health still 503, the hold keeps the process up, and the log names the absorbed throw once.
 *   K2  the first fall exits `ENGINE_FALL_EXIT` once: a throw from the dead engine met during the flush, or a second
 *       signature, never exits a second time and never exits 1 ahead of the decision.
 *   K3  before any fall, an ordinary uncaught throw still ends the process with 1, as Node's own default does; a dead
 *       engine's throw met there first names the fall and leaves the exit to the fall's answer.
 *   K4  a boot that rejects after the fall reads as absorbed; before a fall it runs the boot's own fault path.
 *   K5  the keeper arms on the process's own two events.
 *   N1  a trap the storage source logs names its document in flight.
 *   H1  RED (source): the vessel composition hands the held set to its hives.
 *   H2  an inbound sync message naming a held document never reaches the Repo.
 *   S1  a fall during boot, then the hand's stop: the count clears and the process exits 0, before any composition stands;
 *       before a fall the same signal ends the boot as the signal's own exit would.
 *   L1  a throw that cannot print itself still reads, as "<unprintable>".
 *   L2  only the storage source's own line names a document; a line quoting it names none.
 *   L5  wasm-bindgen's "recursive use … unsafe aliasing" (a JS re-entrancy fault, the engine still standing) met uncaught
 *       before any fall exits 1, as any ordinary fault does.
 *
 * Every fall comes injected; no wasm instance runs out of anything, and no live vessel stands.
 */
import { afterEach, describe, expect, test } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EventEmitter } from "node:events";
import { createEngineWatch, tapInboundDocs, tapRepoLogs } from "../src/engine-watch.js";
import { createReadinessState } from "../src/readiness-face.js";
import {
  armFallKeeper, keepFallDown, readEngineFalls, restEngineFall,
  ENGINE_FALL_EXIT,
} from "../src/engine-fall.js";
import type { ShoreFlushReading } from "../src/shore-verb.js";

let dir = "";
afterEach(() => { if (dir) { rmSync(dir, { recursive: true, force: true }); dir = ""; } });
const scratch = (): string => (dir = mkdtempSync(join(tmpdir(), "lar-fall-stays-down-")));

const trap = (): Error => new WebAssembly.RuntimeError("unreachable");
const terminated = (): Error => new Error("Module terminated");
const clock = (): Date => new Date("2026-11-23T10:00:00.000Z");
const FLUSHED: ShoreFlushReading = { whole: true, islands: [] };
const settle = (): Promise<void> => new Promise((r) => setImmediate(r));

/** The keeper's ports, each act recorded in order. */
function keeperPorts(storageDir: string, life: string, flush: () => Promise<ShoreFlushReading | null> = async () => FLUSHED) {
  const acts: string[] = [];
  const lines: string[] = [];
  return {
    acts, lines,
    ports: {
      storageDir, life: () => life,
      flush: async () => { acts.push("flush"); return flush(); },
      exit: (code: number) => { acts.push(`exit ${code}`); },
      hold: () => { acts.push("hold"); },
      log: (line: string) => { lines.push(line); },
    },
  };
}

/** A fall from an earlier life, resting uncleared, so the next fall stays down. */
function restEarlierFall(storageDir: string, inFlight: string | null): void {
  const watch = createEngineWatch(clock);
  if (inFlight === null) watch.note(trap(), "repo"); else watch.carrying(inFlight, () => watch.note(trap(), "repo"));
  restEngineFall(storageDir, watch.fallen()!, "a".repeat(32));
}

describe("a fallen engine stays down", () => {
  test("K1 — a vessel that stays down absorbs every later throw from the dead engine", async () => {
    const storageDir = scratch();
    restEarlierFall(storageDir, "yn91-catalog-doc");
    const watch = createEngineWatch(clock);
    const health = createReadinessState(watch);
    health.markReady();
    const p = keeperPorts(storageDir, "b".repeat(32));
    const keeper = keepFallDown(watch, p.ports);

    // The boot's load traps (the storage source's own logged error), and the fall decides: stays down.
    tapRepoLogs(watch, () => {})("automerge-repo:storage-source").error("Error loading document yn91-catalog-doc from storage", trap());
    await settle();
    expect(keeper.verdict()).toBe("stays-down");
    expect(p.acts).toEqual(["flush", "hold"]);

    // Then the dead module throws from every caller: getHeads, a storage-source rejection, a timer, a sync handler.
    keeper.uncaught(terminated());
    keeper.uncaught(new Error("Module terminated", { cause: trap() }));
    keeper.uncaught(trap());
    keeper.uncaught(new TypeError("Cannot read properties of undefined (reading 'getHeads')"));
    keeper.uncaught(terminated());
    await settle();

    expect(p.acts.filter((a) => a.startsWith("exit"))).toEqual([]);
    expect(health.status()).toBe("engine-terminated");
    const absorbed = p.lines.filter((l) => /absorbed/.test(l));
    expect(absorbed.filter((l) => /Module terminated/.test(l))).toHaveLength(1);
    expect(absorbed.join("\n")).toMatch(/stays down/);
  });

  test("K2 — the first fall exits ENGINE_FALL_EXIT once, never twice, never 1 ahead of the decision", async () => {
    const storageDir = scratch();
    const watch = createEngineWatch(clock);
    let releaseFlush: () => void = () => {};
    const p = keeperPorts(storageDir, "a".repeat(32), () => new Promise((r) => { releaseFlush = () => r(FLUSHED); }));
    const keeper = keepFallDown(watch, p.ports);

    watch.carrying("doc-in-flight", () => watch.note(trap(), "repo"));
    // While the flush runs, the dead engine throws from other callers, and a second signature reaches the watch.
    keeper.uncaught(terminated());
    watch.note(terminated(), "ledger");
    await Promise.resolve().then(() => keeper.uncaught(terminated()));
    expect(p.acts).toEqual(["flush"]);
    expect(keeper.verdict()).toBe("answering");

    releaseFlush();
    await settle();
    expect(p.acts).toEqual(["flush", `exit ${ENGINE_FALL_EXIT}`]);
    expect(keeper.verdict()).toBe("rise-once");
    // A throw after the exit was asked for exits nothing more.
    keeper.uncaught(terminated());
    expect(p.acts.filter((a) => a.startsWith("exit"))).toEqual([`exit ${ENGINE_FALL_EXIT}`]);
    expect(readEngineFalls(storageDir)).toHaveLength(1);
  });

  test("K3 — before any fall an ordinary uncaught throw exits 1; a dead engine's throw met first names the fall", async () => {
    const storageDir = scratch();
    const watch = createEngineWatch(clock);
    const p = keeperPorts(storageDir, "a".repeat(32));
    const keeper = keepFallDown(watch, p.ports);
    keeper.uncaught(new Error("an ordinary fault"));
    expect(p.acts).toEqual(["exit 1"]);
    expect(watch.fallen()).toBeNull();
    expect(p.lines.join("\n")).toMatch(/an ordinary fault/);

    const watch2 = createEngineWatch(clock);
    const q = keeperPorts(storageDir, "b".repeat(32));
    const keeper2 = keepFallDown(watch2, q.ports);
    keeper2.uncaught(terminated());
    await settle();
    expect(watch2.fallen()).toMatchObject({ cause: "module-terminated" });
    expect(q.acts).not.toContain("exit 1");
  });

  test("K4 — a boot that rejects after the fall reads as absorbed; before a fall it runs the boot's own fault path", async () => {
    const storageDir = scratch();
    restEarlierFall(storageDir, null);
    const watch = createEngineWatch(clock);
    const p = keeperPorts(storageDir, "b".repeat(32));
    const keeper = keepFallDown(watch, p.ports);
    expect(keeper.absorbs(new Error("a boot fault"))).toBe(false);
    watch.note(trap(), "repo");
    await settle();
    expect(keeper.absorbs(new Error("the composition refused: Module terminated"))).toBe(true);
    expect(p.acts.filter((a) => a.startsWith("exit"))).toEqual([]);
  });

  test("K5 — the keeper arms on the process's own uncaught throw and unhandled rejection", async () => {
    const storageDir = scratch();
    restEarlierFall(storageDir, null);
    const watch = createEngineWatch(clock);
    const p = keeperPorts(storageDir, "b".repeat(32));
    const keeper = keepFallDown(watch, p.ports);
    const proc = new EventEmitter();
    armFallKeeper(keeper, proc, () => {});
    proc.emit("uncaughtException", trap(), "uncaughtException");
    await settle();
    expect(keeper.verdict()).toBe("stays-down");
    proc.emit("unhandledRejection", terminated(), Promise.resolve());
    proc.emit("uncaughtException", terminated(), "uncaughtException");
    await settle();
    expect(p.acts.filter((a) => a.startsWith("exit"))).toEqual([]);
    expect(proc.listenerCount("uncaughtException")).toBe(1);
    expect(proc.listenerCount("unhandledRejection")).toBe(1);
  });

  test("N1 — a trap the storage source logs names its document in flight", () => {
    const watch = createEngineWatch(clock);
    tapRepoLogs(watch, () => {})("automerge-repo:storage-source").error("Error loading document yn91fKiK5nP6Fx7bc1v2FfBvyHx from storage", trap());
    expect(watch.fallen()).toMatchObject({ cause: "wasm-unreachable", path: "repo", inFlight: "yn91fKiK5nP6Fx7bc1v2FfBvyHx" });
  });
});

describe("the trap-named document holds on every load path", () => {
  // RED: the held set reaches no hive. `engine-fall.ts` exports `heldBackReason` and `guardHiveRest`, and the vessel
  // composition calls neither, so the engine takes the document a resting fall names like any other.
  test("H1 — the vessel composition hands the held set to its hives", () => {
    const composer = readFileSync(new URL("../src/open-node-vessel.ts", import.meta.url), "utf8");
    expect(composer, "no line of the composition reads the held-back door").toMatch(/heldBackReason\(/);
  });

  test("H2 — an inbound sync message naming a held document never reaches the Repo", () => {
    const watch = createEngineWatch(clock);
    const subsystem = new EventEmitter();
    const reached: string[] = [];
    subsystem.on("message", (msg: { documentId: string }) => { reached.push(msg.documentId); });
    tapInboundDocs(subsystem, watch, ["held-doc"]);
    subsystem.emit("message", { type: "sync", documentId: "held-doc" });
    subsystem.emit("message", { type: "sync", documentId: "light-doc" });
    expect(reached).toEqual(["light-doc"]);
  });
});

describe("a boot-time fall clears on the hand's stop, and the keeper reads what it cannot print", () => {
  test("S1 — a fall during boot, then the hand's stop: the count clears and the process exits 0", async () => {
    const storageDir = scratch();
    restEarlierFall(storageDir, "yn91-catalog-doc");
    const watch = createEngineWatch(clock);
    const p = keeperPorts(storageDir, "b".repeat(32));
    const keeper = keepFallDown(watch, p.ports);
    const proc = new EventEmitter();
    const otherwise: string[] = [];
    armFallKeeper(keeper, proc, (sig) => otherwise.push(sig));

    // Before any fall, the signal reaches whatever answers it then (the boot's own stop).
    proc.emit("SIGINT");
    expect(otherwise).toEqual(["SIGINT"]);
    expect(readEngineFalls(storageDir)).toHaveLength(1);

    watch.note(trap(), "repo");
    await settle();
    expect(keeper.verdict()).toBe("stays-down");
    proc.emit("SIGTERM");
    expect(readEngineFalls(storageDir)).toEqual([]);
    expect(p.acts).toContain("exit 0");
    expect(otherwise).toEqual(["SIGINT"]);
    expect(p.lines.join("\n")).toMatch(/clears the count/);
  });

  test("L1 — a throw that cannot print itself still reads", () => {
    const storageDir = scratch();
    const p = keeperPorts(storageDir, "a".repeat(32));
    const keeper = keepFallDown(createEngineWatch(clock), p.ports);
    const unprintable = { toString: () => { throw new Error("no"); } };
    expect(() => keeper.uncaught(unprintable)).not.toThrow();
    expect(p.acts).toEqual(["exit 1"]);
    expect(p.lines.join("\n")).toContain("<unprintable>");
  });

  test("L2 — only the storage source's own line names a document", () => {
    const watch = createEngineWatch(clock);
    tapRepoLogs(watch, () => {})("automerge-repo:repo").error("a peer said: Error loading document quoted-doc from storage", trap());
    expect(watch.fallen()?.inFlight).toBeNull();
  });

  test("L5 — a re-entrancy fault met uncaught before any fall exits 1 and names no fall", () => {
    const storageDir = scratch();
    const watch = createEngineWatch(clock);
    const p = keeperPorts(storageDir, "a".repeat(32));
    const keeper = keepFallDown(watch, p.ports);
    keeper.uncaught(new Error("recursive use of an object detected which would lead to unsafe aliasing in rust"));
    expect(watch.fallen()).toBeNull();
    expect(p.acts).toEqual(["exit 1"]);
  });
});
