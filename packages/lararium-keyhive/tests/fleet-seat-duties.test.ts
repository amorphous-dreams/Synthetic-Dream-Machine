/**
 * fleet-seat-duties — the key side of a dyad's removal, answered from a face's own hive over REAL hives and REAL signed acts.
 *
 * The verb's caller hands in the acts it counted. The island counts them again under the fleet root its own edge pins, so
 * only an act that root signed names a seat. A DEVICE ENDS NOBODY'S SEAT: a seat a counted raise names answers
 * `needs-the-card` while it stands, and the raise settles once the card's circle key ended it. Every vector carries a control.
 *
 * Canon: lar:///ha.ka.ba/lares/api/pono/kapae#/keys
 */
import { afterEach, describe, test, expect } from "vitest";
import { deviceEdgeId } from "@lararium/mesh/dyad";
import { signEdgeKapae, type EdgeKapae } from "@lararium/mesh/edge-kapae";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { verifiedSeatRoll, type SeatRoll } from "@lararium/mesh/seat-duties";
import { answerFleetSeatDuties } from "../src/fleet-seat-duties.js";
import { Hive } from "../src/hive.js";

const seed = (n: number): Uint8Array => new Uint8Array(32).fill(n);
const ROOT_SEED = seed(0xd1), STRANGER_SEED = seed(0xd2), VESSEL_SEED = seed(0xd3);
const pub = async (s: Uint8Array): Promise<string> => (await ed25519VerifyingKeyFromSeed(s)).replace(/^0x/, "").toLowerCase();

const open: Hive[] = [];
afterEach(async () => { for (const hive of open.splice(0)) await hive.close(); });
async function stand(fill: number): Promise<Hive> {
  const hive = await Hive.open({ seed: async () => seed(fill), rest: { read: async () => null, swap: async () => {} } });
  open.push(hive);
  return hive;
}
/** Tell `to` what `from` knows of it. */
const ship = async (from: Hive, to: Hive): Promise<void> => { await to.hear(await from.eventsFor(to.id)); };

/** A fleet: one root, the card's circle key (it alone ends a seat), and the devices it seated. */
async function fleet(base: number, devices = 3) {
  const fleetRoot = await pub(ROOT_SEED);
  const card = await stand(base);
  const all = await Promise.all(Array.from({ length: devices }, (_, i) => stand(base + 1 + i)));
  for (const a of [card, ...all]) for (const b of [card, ...all]) if (a !== b) await a.meet(await b.card());
  const circle = await card.circleBorn(all[0]!.id);
  for (const d of all.slice(1)) await card.seat(circle, d.id, "edit");
  for (const d of all) await ship(card, d);
  const ids = all.map((d) => d.id);
  const act = async (deviceId: string, raised: boolean, parents: string[] = [], by = ROOT_SEED): Promise<EdgeKapae> =>
    signEdgeKapae({ edgeId: deviceEdgeId(fleetRoot, deviceId), raised, hand: "holder", parents },
      [{ signer: await pub(by), sign: ed25519SignerFromSeed(by) }]);
  const holds = async (hive: Hive, id: string): Promise<boolean> => (await hive.seats(circle)).has(id);
  /** The card wakes and ends one seat; every device that stays hears of it. */
  const cardEnds = async (id: string): Promise<void> => { await card.unseat(circle, id); for (const d of all) if (d.id !== id) await ship(card, d); };
  const answer = (hive: Hive, acts: readonly unknown[], opts: { rolled?: string[]; sink?: (r: SeatRoll) => void | Promise<void> } = {}) =>
    answerFleetSeatDuties({
      hive, facts: { fleetRoot, acts, rolled: opts.rolled ?? [] }, wornFleetRoot: fleetRoot, groupId: circle,
      ownIdentifiers: [hive.id], sink: opts.sink ?? (() => undefined), signReceipt: ed25519SignerFromSeed(VESSEL_SEED),
    });
  return { fleetRoot, card, all, ids, circle, act, holds, cardEnds, answer };
}

describe("a device ends nobody's seat", () => {
  test("a raise over a seat that stands answers needs-the-card: the seat stays, no roll leaves, and the raise stays owed", async () => {
    const f = await fleet(0x10);
    const me = f.all[1]!, raise = await f.act(f.ids[0]!, true);
    const heard: SeatRoll[] = [];
    const out = await f.answer(me, [raise], { sink: (r) => { heard.push(r); } });
    expect(out.outcomes.map((o) => [o.did, o.marks])).toEqual([["needs-the-card", []]]);
    expect(out.outcomes[0]!.said).toMatch(/card/);
    expect(heard).toEqual([]);
    expect(out.rolls).toEqual([]);
    expect(await f.holds(me, f.ids[0]!), "the lost device's seat still stands here").toBe(true);
    expect(await f.holds(me, f.ids[2]!), "CONTROL: a seat no act names stays").toBe(true);
    // The same ask again reads the same: nothing moved, so nothing settled.
    expect((await f.answer(me, [raise])).outcomes.map((o) => o.did)).toEqual(["needs-the-card"]);
  });

  test("once the card ended the seat, the raise settles as gone, its roll reaches the subscriber, and it leaves under this vessel's receipt", async () => {
    const f = await fleet(0x20);
    const me = f.all[1]!, raise = await f.act(f.ids[0]!, true);
    await f.cardEnds(f.ids[0]!);
    expect(await f.holds(me, f.ids[0]!)).toBe(false);
    const heard: SeatRoll[] = [];
    const out = await f.answer(me, [raise], { sink: (r) => { heard.push(r); } });
    expect(out.outcomes.map((o) => o.did)).toEqual(["settled"]);
    expect(heard).toEqual([{ kind: "seat-roll", scope: f.fleetRoot, edgeId: raise.edgeId, raiseCids: [raise.actCid], how: "gone" }]);
    expect(out.rolls.map(({ receipt: _r, ...roll }) => roll)).toEqual(heard);
    expect(verifiedSeatRoll(out.rolls[0], await pub(VESSEL_SEED))).toEqual(heard[0]);
    expect(verifiedSeatRoll(out.rolls[0], await pub(STRANGER_SEED))).toBeNull();
    // The raise already answered owes nothing.
    expect((await f.answer(me, [raise], { rolled: [raise.actCid] })).duties).toEqual([]);
  });

  test("a raise and its lift read together over a seat that stands still need the card: no second seat lands beside the first", async () => {
    const f = await fleet(0x30);
    const me = f.all[1]!, raise = await f.act(f.ids[0]!, true), lift = await f.act(f.ids[0]!, false, [raise.actCid]);
    const out = await f.answer(me, [raise, lift]);
    expect(out.outcomes.map((o) => [o.did, o.fresh])).toEqual([["needs-the-card", undefined]]);
    expect(await f.holds(me, f.ids[0]!)).toBe(true);
  });

  test("a subscriber that refuses the roll leaves the raise owed, and the next run brings the roll again", async () => {
    const f = await fleet(0xa0);
    const me = f.all[1]!, raise = await f.act(f.ids[0]!, true);
    await f.cardEnds(f.ids[0]!);
    const refused = await f.answer(me, [raise], { sink: () => { throw new Error("the key store stands locked"); } });
    expect(refused.outcomes.map((o) => o.did)).toEqual(["undelivered"]);
    expect(refused.rolls).toEqual([]);
    expect((await f.answer(me, [raise])).rolls.map((r) => r.how)).toEqual(["gone"]);
  });
});

describe("only an act the worn fleet root signed names a seat", () => {
  test("a raise a stranger signed names nothing", async () => {
    const f = await fleet(0x40);
    const forged = await f.act(f.ids[0]!, true, [], STRANGER_SEED);
    expect((await f.answer(f.all[1]!, [forged])).duties).toEqual([]);
  });

  test("a typed summary with no signed act behind it names nothing", async () => {
    const f = await fleet(0x50);
    const typed = { edgeId: deviceEdgeId(f.fleetRoot, f.ids[0]!), aside: true, raiseCids: ["c1".repeat(32)] };
    const relabeled = { ...(await f.act(f.ids[2]!, true)), edgeId: deviceEdgeId(f.fleetRoot, f.ids[0]!) };   // a true act, re-aimed
    expect((await f.answer(f.all[1]!, [typed, relabeled])).duties).toEqual([]);
  });

  test("facts that name another fleet meet a refusal", async () => {
    const f = await fleet(0x60);
    await expect(answerFleetSeatDuties({
      hive: f.all[1]!, facts: { fleetRoot: "b2".repeat(32), acts: [], rolled: [] }, wornFleetRoot: f.fleetRoot,
      groupId: f.circle, ownIdentifiers: [], sink: () => undefined, signReceipt: ed25519SignerFromSeed(VESSEL_SEED),
    })).rejects.toThrow(/its own face's seats alone/);
  });
});

describe("a vessel under its own shadow reads no seat", () => {
  test("a shadow over this vessel's own edge forks the scope", async () => {
    const f = await fleet(0x70);
    const me = f.all[1]!;
    const overSelf = await f.act(me.id, true), overDevice = await f.act(f.ids[0]!, true);
    expect((await f.answer(me, [overSelf, overDevice])).duties).toEqual([{ kind: "forked", scope: f.fleetRoot }]);
    // CONTROL: the same raise over the device, with no shadow over this vessel, reads the seat.
    expect((await f.answer(me, [overDevice])).outcomes.map((o) => o.did)).toEqual(["needs-the-card"]);
  });

  test("a lifted shadow over this vessel's own edge names no duty for its own seat", async () => {
    const f = await fleet(0x80);
    const me = f.all[1]!;
    const raise = await f.act(me.id, true), lift = await f.act(me.id, false, [raise.actCid]);
    expect((await f.answer(me, [raise, lift])).duties).toEqual([]);
  });
});
