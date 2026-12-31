/**
 * residency — the one collector: what holds a grain warm, what cools it, and what a cold grain lets a reader say.
 */
import { describe, expect, test, vi } from "vitest";
import { BagStowage } from "../src/bag-residency.js";
import { deriveCabalRealmLiveness, livenessIsAboutTheRealm } from "../src/cabal-realm.js";

const A = "automerge:a", B = "automerge:b", C = "automerge:c";
/** A stowage on a clock the test turns, with every hydrate and evict written down. */
function stowage(opts: ConstructorParameters<typeof BagStowage>[0] = {}) {
  const at = { roll: 0 }, moves: string[] = [];
  const bags = new BagStowage({ idle: 2, clock: () => at.roll, onHydrate: async (url) => { moves.push(`+${url}`); }, onEvict: async (url) => { moves.push(`-${url}`); }, ...opts });
  const sweepAt = async (roll: number): Promise<void> => { at.roll = roll; bags.requestSweep(); await bags.sweepsSettled(); };
  return { bags, moves, at, sweepAt };
}

describe("a full house closes the wiki that rests longest", () => {
  const open = async (names: readonly string[], cap: number) => {
    const s = stowage({ typeCaps: { wiki: cap } });
    for (const name of names) await s.bags.touch(name, "wiki");
    s.moves.length = 0;
    return s;
  };
  test("RED: a wiki asked for again opens and stays, though it came first and the realm's clock never moved", async () => {
    const { bags, moves } = await open([A, B, C], 2);
    expect(bags.tier(A), "the third wiki closed the first").toBe("anu");
    await bags.touch(A, "wiki");
    expect([bags.tier(A), moves]).toEqual(["wela", [`+${A}`, `-${B}`]]);
    await bags.touch(A, "wiki");
    expect([bags.tier(A), bags.tier(C)]).toEqual(["wela", "wela"]);
  });
  test("RED: a wiki in use outlasts one opened after it", async () => {
    const { bags, moves } = await open([A, B], 2);
    await bags.touch(A, "wiki");
    await bags.touch(C, "wiki");
    expect(moves).toEqual([`+${C}`, `-${B}`]);
  });
  test("a held wiki never gives its place up, however long it rests", async () => {
    const { bags, moves } = await open([A], 1);
    await bags.pin(A, "face:hold", "wiki");
    for (const name of [B, C]) await bags.touch(name, "wiki");
    expect([bags.tier(A), moves]).toEqual(["wela", [`+${B}`, `+${C}`, `-${B}`]]);
  });
});

describe("a grain somebody needs stays warm", () => {
  type Act = (m: BagStowage) => unknown;
  test.each<[string, Act[], Act]>([
    ["a wiki hold", [(m) => m.pin(A)], (m) => m.unpin(A)],
    ["a lit face", [(m) => m.holdLit("f", [A])], (m) => m.dropLit("f")],
    ["the second of two lit faces", [(m) => m.holdLit("f", [A]), (m) => m.holdLit("g", [A]), (m) => m.dropLit("f")], (m) => m.dropLit("g")],
    ["a hold past its lit face", [(m) => m.holdLit("f", [A]), (m) => m.pin(A), (m) => m.dropLit("f")], (m) => m.unpin(A)],
    ["a lit face past its hold", [(m) => m.pin(A), (m) => m.holdLit("f", [A]), (m) => m.unpin(A)], (m) => m.dropLit("f")],
  ])("%s: no sweep, cap or ask cools it, and its end asks for the sweep that does", async (_name, holds, end) => {
    const { bags, moves, sweepAt } = stowage({ hotCap: 0 });
    bags.registerCold(A);
    for (const hold of holds) await hold(bags);
    await sweepAt(100);
    expect([await bags.cool(A), bags.tier(A), moves]).toEqual([false, "wela", [`+${A}`]]);
    end(bags);
    await bags.sweepsSettled();
    expect([bags.tier(A), moves.at(-1)]).toEqual(["anu", `-${A}`]);
  });

  test("a touch that lands while its grain cools wins, and the edges that land with it owe one more sweep", async () => {
    let release!: () => void;
    const { bags, at } = stowage({ onEvict: () => new Promise<void>((resolve) => { release = resolve; }) });
    const sweeps = vi.spyOn(bags, "sweepOnce");
    await bags.touch(A);
    at.roll = 5;
    bags.requestSweep();
    await vi.waitFor(() => expect(release).toBeDefined());
    const touched = bags.touch(A);
    bags.requestSweep(); bags.requestSweep();
    release();
    await touched; await bags.sweepsSettled();
    expect([bags.tier(A), sweeps.mock.calls.length]).toEqual(["wela", 2]);
  });
});

describe("a grain nobody needs cools", () => {
  test("past its idle count and never at it, by the realm's rolls or by touches elsewhere", async () => {
    const { bags, sweepAt } = stowage();
    await bags.touch(A);
    await sweepAt(2);
    expect(bags.tier(A)).toBe("wela");
    await sweepAt(3);
    expect(bags.tier(A)).toBe("anu");
    const counting = new BagStowage({ idle: 3 });
    await counting.touch(A);
    for (let i = 0; i < 6; i++) await counting.touch(B);
    await counting.sweepsSettled();
    expect([counting.tier(A), counting.tier(B)]).toEqual(["anu", "wela"]);
  });

  test("the oldest of its own kind goes first at that kind's cap; a held grain takes no place", async () => {
    const { bags, moves } = stowage({ hotCap: 1, typeCaps: { wiki: 2 } });
    await bags.pin(C);
    for (const wiki of ["w1", "w2"]) await bags.touch(wiki, "wiki");
    for (const bag of [A, B]) await bags.touch(bag);
    await bags.touch("w3", "wiki");
    expect(moves.filter((move) => move.startsWith("-"))).toEqual([`-${A}`, "-w1"]);
    expect(bags.tier(C)).toBe("wela");
  });
});

describe("a grain that remembers something no document rests", () => {
  test("outlasts its quiet, gives its place up oldest first at the cap, and wakes with none of it", async () => {
    const { bags, moves, sweepAt } = stowage({ typeCaps: { wiki: 2 } });
    for (const wiki of ["w1", "w2"]) { await bags.touch(wiki, "wiki"); bags.keepMemory(wiki); }
    await sweepAt(100);
    expect([bags.tier("w1"), bags.tier("w2")]).toEqual(["wela", "wela"]);
    await bags.touch("w3", "wiki");
    expect(moves.at(-1)).toBe("-w1");
    await bags.touch("w1", "wiki");
    await sweepAt(200);
    expect(bags.tier("w1")).toBe("anu");
  });
});

describe("a cold grain says only what its cause allows", () => {
  test("the stowage records whether it went unfed or gave its place up, and a touch clears it", async () => {
    const { bags, sweepAt } = stowage({ hotCap: 1 });
    await bags.touch(A); await bags.touch(B);
    await sweepAt(9);
    expect([bags.cooledBy(A), bags.cooledBy(B), bags.cooledBy(C)]).toEqual(["reclaimed", "unfed", null]);
    await bags.touch(A);
    expect(bags.cooledBy(A)).toBeNull();
  });

  test.each([
    ["wela", "reclaimed", "alive", true], ["anu", "unfed", "dissolved", false], ["anu", "reclaimed", "unread", false], ["anu", null, "unread", false], [null, "unfed", "unread", false],
  ] as const)("%s by %s reads %s", (temperature, cause, liveness, aboutTheRealm) => {
    expect(deriveCabalRealmLiveness(temperature, cause)).toBe(liveness);
    expect(livenessIsAboutTheRealm(liveness)).toBe(aboutTheRealm);
  });
});
