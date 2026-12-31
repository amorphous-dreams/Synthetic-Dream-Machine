/** Two faces lit on one vessel dial one gate apart: two wire keys, and darkening a face closes its dial alone. */
import { wireKey } from "@lararium/mesh/proven-wire";
import { expect, test } from "vitest";
import { standVesselHives, type HiveRests, type HomeLit } from "@lararium/keyhive/vessel-hives";
import { faceGateRig } from "../../lararium-mesh/tests/gate-dial-fixture.js";
import { homeDials } from "@lararium/mesh/home-dials";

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
const lit = (seed: number): HomeLit => ({ seed: async () => new Uint8Array(32).fill(seed), rests: rests() });

test("each lit home dials under its own key, and a darkened face's dial closes alone", async () => {
  const rig = await faceGateRig(), faults: unknown[] = [];
  const hives = await standVesselHives(lit(0x41), (_where, error) => { faults.push(error); });
  const { key: _key, backend: _backend, presentation, ...gate } = rig.dialOptions();
  const dials = homeDials(hives, gate);

  /** Light a face, stand its dial, and answer it at the gate: the gate's own link says which key proved. */
  const face = async (seed: number) => {
    const home = await hives.light(`face-${seed}`, lit(seed));
    dials.stand(`face-${seed}`, { key: wireKey(new Uint8Array(32).fill(seed)), backend: home.backend, presentation })!.connect();
    const channel = await rig.nextChannel(), gateEnd = rig.answer(channel);
    await expect.poll(() => gateEnd.peer).not.toBeNull();
    await expect.poll(() => dials.dial(`face-${seed}`)!.state.state).toBe("connected");
    return { home, channel, gateEnd, dial: dials.dial(`face-${seed}`)! };
  };
  const one = await face(0x42), two = await face(0x43);
  expect([one.gateEnd.peer, two.gateEnd.peer]).toEqual([one.home.hive.id, two.home.hive.id]);
  expect(one.gateEnd.peer).not.toBe(two.gateEnd.peer);

  const leaving = dials.darken("face-66");
  // A face lit again right behind its close asks here first: the home on its way out never answers as lit, or it would go dark under the new light.
  expect(hives.face("face-66"), "a home whose dial still hangs up reads as lit").toBeNull();
  await leaving;
  await one.gateEnd.ended;
  expect([one.channel.state, one.dial.state.state, dials.dial("face-66"), hives.face("face-66")]).toEqual(["closed", "disconnected", null, null]);
  expect([two.channel.state, two.dial.state.state]).toEqual(["open", "connected"]);

  await dials.close(); await hives.close();
  expect(faults).toEqual([]);
});
