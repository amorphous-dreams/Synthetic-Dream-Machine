/**
 * pulama-first-stand — a vessel standing by its pūlama dials BEFORE it composes, so a session the pūlama serves composes the
 * vessel ONCE. A floor composition that stood first would open the Repo, the catalog, the Nexus island and the genesis only to
 * tear down for the sovereign composition that opens them again (the warm restand, plan/vessel-runs-cool step 7).
 *
 *   F1  RED: a session served composes once, sovereign; no floor composes before it or after it;
 *   F2  CONTROL: a pūlama that serves no session composes the floor, once;
 *   F3  a composition the vessel refuses over its session leaves the floor its own fallback stood, and asks no second one;
 *   F4  RED: a hello the pūlama holds (`pending`: it rests unlit) composes the floor at once, no clock asked, and the first stand
 *       answers no session; the dial stays asked, and once the hand lights the pūlama it composes over that floor;
 *   F5  CONTROL: a held frame over a dial that already asked for its composition asks no floor (a floor asked then would tear
 *       the sovereign composition down);
 *   F6  a floor that refuses while the pūlama holds the hello ends the first stand, as a refused floor ends every boot;
 *   F7  a recompose that throws under the dial leaves no composition, so the floor composes;
 */
import { describe, expect, test } from "vitest";
import type { PulamaHolder } from "../src/pulama-holder.js";
import { pulamaStandBy, standFirstByPulama } from "../src/pulama-seat.js";

/** A holder whose pūlama answers each dial as `serve` says: a session, a refusal by name, or a held hello (`pending`) until `land`
 *  runs (the hand's light). */
function fakeHolder(serve: "session" | "refuses" | "held"): PulamaHolder & { land(): void } {
  let open = false;
  let land: () => void = () => {};
  const landed = new Promise<void>((resolve) => { land = resolve; });
  let held: string | null = null;
  const pendingListeners = new Set<(reading: string) => void>();
  const h = {
    land: () => land(),
    onClosed: () => () => {},
    isUnlocked: () => open,
    pending: () => held,
    onPending: (l: (reading: string) => void) => { pendingListeners.add(l); return () => { pendingListeners.delete(l); }; },
    unlock: async () => {
      if (serve === "refuses") throw Object.assign(new Error("pulama-image-unadmitted"), { reading: "pulama-image-unadmitted" });
      if (serve === "held") {
        await Promise.resolve();
        held = "pulama-locked";
        for (const l of [...pendingListeners]) l(held);
        await landed;
        held = null;
      }
      open = true;
      return { reading: "opens", slot: "pulama" };
    },
    lock: async () => { open = false; },
    litSet: () => [0],
    worn: () => undefined,
    waiting: () => [],
    waits: () => (open ? null : "pulama-image-unadmitted"),
    landRite: async () => { throw Object.assign(new Error("rite-not-begun"), { reading: "rite-not-begun" }); },
  };
  return h as unknown as PulamaHolder & { land(): void };
}

/**
 * A vessel's recomposition chain, as `main` holds it: one composition at a time, each asked on the chain, and the standing read
 * off what composed last. `refuse` stands the sovereign composition's own floor fallback; `throws` makes it throw with nothing
 * standing; `floorRefuses` makes the floor itself refuse.
 */
function vessel(serve: "session" | "refuses" | "held", over: { refuse?: boolean; throws?: boolean; floorRefuses?: boolean } = {}) {
  const composed: string[] = [];
  const logs: string[] = [];
  let asks = 0;
  let standing: string | null = null;
  let chain: Promise<unknown> = Promise.resolve();
  const recompose = (sovereign: boolean): Promise<{ standing: string; refused?: string }> => {
    asks += 1;
    const run = chain.then(async () => {
      standing = null;
      if (sovereign && over.throws === true) { composed.push("sovereign-threw"); throw new Error("the teardown faulted"); }
      if (!sovereign && over.floorRefuses === true) { composed.push("floor-refused"); throw new Error("the floor refused"); }
      if (sovereign && over.refuse === true) { composed.push("sovereign-refused→floor"); standing = "herm"; return { standing, refused: "outside-the-lei: …" }; }
      composed.push(sovereign ? "sovereign" : "floor");
      standing = sovereign ? "hearth" : "herm";
      return { standing };
    });
    chain = run.catch(() => undefined);
    return run;
  };
  const holder = fakeHolder(serve);
  const by = pulamaStandBy({ holder, recompose, onLog: (line) => logs.push(line) });
  let dialed: Promise<unknown> = Promise.resolve();
  const first = () => standFirstByPulama({
    dial: (held) => { const d = by.dial(held); dialed = d; return d; },
    floor: () => recompose(false),
    asked: () => asks > 0,
    stands: () => standing !== null,
    onLog: (line) => logs.push(line),
  });
  return { composed, logs, holder, first, dialed: () => dialed, standing: () => standing, recompose };
}

/** Let every settled promise run its continuations. */
const settle = async (): Promise<void> => { for (let i = 0; i < 20; i += 1) await Promise.resolve(); };

describe("the first stand dials before it composes", () => {
  test("F1 RED: a session the pūlama serves composes the vessel once, sovereign, with no floor composition beside it", async () => {
    const v = vessel("session");
    expect(await v.first()).toEqual({ session: true, waits: null });
    expect(v.composed).toEqual(["sovereign"]);
    expect(v.standing()).toBe("hearth");
  });

  test("F2 CONTROL: a pūlama that serves no session composes the floor, once, and names its refusal", async () => {
    const v = vessel("refuses");
    expect(await v.first()).toEqual({ session: false, waits: "pulama-image-unadmitted" });
    expect(v.composed).toEqual(["floor"]);
    expect(v.standing()).toBe("herm");
    expect(v.logs.some((line) => line.includes("pulama-image-unadmitted"))).toBe(true);
  });

  test("F3: a composition refused over the session leaves the floor its own fallback stood, and the first stand asks no second floor", async () => {
    const v = vessel("session", { refuse: true });
    expect(await v.first()).toEqual({ session: false, waits: "composition-refused", refused: "outside-the-lei: …" });
    expect(v.composed).toEqual(["sovereign-refused→floor"]);
    expect(v.standing()).toBe("herm");
    expect(v.holder.isUnlocked()).toBe(false);
  });

  test("F4 RED: a held hello composes the floor at once, the first stand answers no session, and the hand's light composes over that floor", async () => {
    const v = vessel("held");
    // No clock rides the ports: the held frame alone composes the floor.
    expect(await v.first()).toEqual({ session: false, waits: "pulama-locked" });
    expect(v.composed).toEqual(["floor"]);
    expect(v.standing()).toBe("herm");
    expect(v.logs.some((line) => line.includes("holds the first dial (pulama-locked)"))).toBe(true);
    // The dial stays asked behind the first stand: the light lands it, and it composes over the floor.
    v.holder.land();
    expect(await v.dialed()).toEqual({ session: true, waits: null });
    expect(v.composed).toEqual(["floor", "sovereign"]);
    expect(v.standing()).toBe("hearth");
  });

  test("F5 CONTROL: a held frame over a dial that already asked for its composition asks no floor", async () => {
    // The dial holds the chain (its composition runs) when the held frame lands: a floor asked then would queue behind the
    // sovereign composition and tear it down.
    let asks = 0, stands = false;
    let release: () => void = () => {};
    const composing = new Promise<void>((resolve) => { release = resolve; });
    let hold: (reading: string) => void = () => {};
    const floors: string[] = [];
    const first = standFirstByPulama({
      dial: async (held) => { hold = held; asks += 1; await composing; stands = true; return { session: true, waits: null }; },
      floor: async () => { floors.push("floor"); },
      asked: () => asks > 0,
      stands: () => stands,
      onLog: () => {},
    });
    await settle();
    hold("pulama-locked");
    release();
    expect(await first).toEqual({ session: true, waits: null });
    expect(floors).toEqual([]);
  });

  test("F6: a floor that refuses while the pūlama holds the hello ends the first stand", async () => {
    const v = vessel("held", { floorRefuses: true });
    await expect(v.first()).rejects.toThrow("the floor refused");
    expect(v.composed).toEqual(["floor-refused"]);
  });

  test("F7: a recompose that throws under the dial leaves nothing standing, so the floor composes", async () => {
    const v = vessel("session", { throws: true });
    const by = await v.first();
    expect(by.session).toBe(false);
    expect(v.composed).toEqual(["sovereign-threw", "floor"]);
    expect(v.standing()).toBe("herm");
  });
});
