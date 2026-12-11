/**
 * rite-board — THE BOARD JOINS THE RITE. The kūkulu reads the board before it spends anything: a seat whose bench runs a lares verb
 * against the live house, a git act in the house's own pool or projections, an index.lock a living git holds. It waits naming each
 * holder, deciding by the holder's life and never a clock; a lock no living process holds stops the rite with its cure.
 */
import { describe, expect, it } from "vitest";
import { readBoard, waitBoard, type BoardProc, type BoardReaders } from "../src/rite-board.js";
import { riteKukulu, type RitePorts } from "../src/rite-kukulu.js";

const HOUSE = "/h/house", CHECKOUT = "/h/sdm";
const proc = (over: Partial<BoardProc>): BoardProc => ({ pid: 100, cwd: "/", argv: [], larRoot: null, holds: [], ...over });
const readers = (over: { procs?: BoardProc[]; locks?: string[] }): BoardReaders => ({
  houseRoot: HOUSE, selfPids: new Set([1]),
  benches: () => [{ dir: "/b/bench3", holder: "wave:writer", pet: "wave" }],
  procs: () => over.procs ?? [], locks: () => over.locks ?? [],
});

describe("the board names its holders", () => {
  it("RED: a seat's lares verb on the live house, a git act in the house and a lock a living git holds each stand as a holder", () => {
    const board = readBoard(readers({
      procs: [
        proc({ pid: 11, cwd: "/b/bench3/packages", argv: ["node", "/x/bin/lares.mjs", "put", "title=T"], larRoot: HOUSE }),
        proc({ pid: 12, cwd: `${HOUSE}/projections/pool`, argv: ["git", "commit", "-m", "x"] }),
        proc({ pid: 13, cwd: CHECKOUT, argv: ["git", "add"], holds: [`${CHECKOUT}/.git/index.lock`] }),
      ],
      locks: [`${CHECKOUT}/.git/index.lock`],
    }));
    expect(board.holders.map((h) => h.kind).sort()).toEqual(["git-act", "lock", "seat"]);
    expect(board.holders.find((h) => h.kind === "seat")!.line).toContain("wave:writer");
    expect(board.stale).toEqual([]);
  });

  it("CONTROL: a seat on a scratch house, and the rite's own pid, hold nothing; a lock with no living holder reads stale with its cure", () => {
    const board = readBoard({ ...readers({
      procs: [proc({ pid: 11, cwd: "/b/bench3", argv: ["node", "lares.mjs", "put"], larRoot: "/scratch" }), proc({ pid: 1, cwd: HOUSE, argv: ["git", "status"] })],
      locks: [`${CHECKOUT}/.git/index.lock`],
    }) });
    expect(board.holders).toEqual([]);
    expect(board.stale).toEqual([{ path: `${CHECKOUT}/.git/index.lock`, cure: expect.stringContaining(`rm ${CHECKOUT}/.git/index.lock`) }]);
  });

  it("the wait names each holder once and reads again by the holder's life, never a clock", async () => {
    let reads = 0;
    const holder = { kind: "seat" as const, who: "w", line: "seat w runs x" };
    const said: string[] = [];
    const out = await waitBoard(() => (++reads < 4 ? { holders: [holder], stale: [] } : { holders: [], stale: [] }), (l) => said.push(l), async () => {});
    expect(reads).toBe(4);
    expect(said).toHaveLength(1);
    expect(said[0]).toContain("seat w runs x");
    expect(out.holders).toEqual([]);
  });
});

describe("the rite reads the board first", () => {
  const base = (calls: string[]): RitePorts => ({
    checkout: async () => { calls.push("checkout"); return { head: "a".repeat(40), branch: "main" }; },
    stage: async () => { calls.push("stage"); return { code: 0, reading: null }; },
    raise: async () => 0, entry: async () => ({ ok: true, output: {} }), say: () => {},
  });
  it("RED: the board reads before the checkout syncs or the image stages; a holder makes the rite wait, a stale lock stops it with the cure", async () => {
    const calls: string[] = [];
    let n = 0;
    const said: string[] = [];
    const ports: RitePorts = { ...base(calls), say: (l) => said.push(l), sync: async () => { calls.push("sync"); return { ok: true, line: "x" }; },
      board: async () => { calls.push("board"); return ++n < 3 ? { holders: [{ kind: "seat", who: "w", line: "seat w runs x" }], stale: [] } : { holders: [], stale: [] }; }, pace: async () => { calls.push("pace"); } };
    await riteKukulu(ports, {});
    expect(calls.slice(0, 6)).toEqual(["board", "pace", "board", "pace", "board", "sync"]);
    const stale: RitePorts = { ...base([]), say: (l) => said.push(l), board: async () => ({ holders: [], stale: [{ path: "/p/index.lock", cure: "rm /p/index.lock" }] }) };
    const out = await riteKukulu(stale, {});
    expect(out).toMatchObject({ code: 1, data: { stopped: "board", refusal: "kukulu-board-stale-lock" } });
    expect(said.join("\n")).toContain("rm /p/index.lock");
  });
});
