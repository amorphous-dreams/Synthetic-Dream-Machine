/** A face's dial seeks the other devices its own hive seats on its circle, and a gate of several homes answers with that one. */
import { expect, test } from "vitest";
import { standVesselHives, type HiveRests, type HomeLit, type LitHome } from "@lararium/keyhive/vessel-hives";
import { wireKey } from "@lararium/mesh/proven-wire";
import { faceGateRig } from "../../lararium-mesh/tests/gate-dial-fixture.js";
import { browserHomeDials, circleSeeks } from "../src/browser-home-dials.js";

const rests = (): HiveRests => {
  let archive: Uint8Array | null = null;
  return {
    archive: { read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); } },
    pieces: { names: async () => [], read: async () => null, write: async () => {}, drop: async () => {} },
    folds: { read: async () => [], write: async () => {}, drop: async () => {} },
    locks: { all: async () => [], add: async () => {} },
    close: () => {},
  };
};
const seedOf = (byte: number): Uint8Array => new Uint8Array(32).fill(byte);
const lit = (byte: number): HomeLit => ({ seed: async () => seedOf(byte), rests: rests() });
const fault = (where: string, error: unknown): void => { throw new Error(where, { cause: error }); };

test("two devices of one face meet through a gate that stands several homes", async () => {
  const rig = await faceGateRig();
  const desk = await standVesselHives(lit(0x61), fault), phone = await standVesselHives(lit(0x62), fault);
  const stranger = await desk.light("other", lit(0x63)), atDesk = await desk.light("face", lit(0x64)), inHand = await phone.light("face", lit(0x65));
  await atDesk.hive.meet(await inHand.hive.card());
  await inHand.hive.meet(await atDesk.hive.card());
  const circle = await atDesk.hive.circleBorn(inHand.hive.id);
  await inHand.hive.hear(await atDesk.hive.eventsFor(inHand.hive.id));

  const sought = await circleSeeks(inHand.hive, circle);
  expect(sought).toContain(atDesk.hive.id);
  expect(sought).not.toContain(inHand.hive.id);

  const { key: _key, backend: _backend, presentation, ...gate } = rig.dialOptions();
  const dials = browserHomeDials(phone, gate);
  let reads = 0;
  const dial = dials.stand("face", { seed: seedOf(0x65), backend: inHand.backend, presentation, seeks: () => { reads += 1; return circleSeeks(inHand.hive, circle); } })!;
  const link = (home: LitHome, byte: number) => ({ key: wireKey(seedOf(byte)), backend: home.backend });
  const homes = [link(desk.place, 0x61), link(stranger, 0x63), link(atDesk, 0x64)];
  const meet = async (): Promise<void> => {
    const channel = await rig.nextChannel(), gateEnd = rig.answer(channel, { homes: () => homes });
    await expect.poll(() => gateEnd.peer).toBe(inHand.hive.id);
    await expect.poll(() => dial.state.state === "connected" && dial.state.peer).toBe(atDesk.hive.id);
  };
  dial.connect();
  await meet();
  expect(reads).toBe(1);
  dial.represent(presentation);
  await meet();
  expect(reads, "a redial reads the circle again").toBe(2);

  await dials.close(); await desk.close(); await phone.close();
});

test("a face with no other device seeks nobody", async () => {
  const hives = await standVesselHives(lit(0x66), fault), alone = await hives.light("face", lit(0x67));
  const circle = await alone.hive.circleBorn(alone.hive.id);
  expect([...(await alone.hive.seats(circle)).keys()]).toEqual([alone.hive.id]);
  expect(await circleSeeks(alone.hive, circle)).toEqual([]);
  await hives.close();
});
