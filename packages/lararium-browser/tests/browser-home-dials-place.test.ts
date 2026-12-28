/** The place's dial and a face's dial on one vessel: the words each presents share no key and no face name. */
import { wireKey } from "@lararium/mesh/proven-wire";
import { expect, test } from "vitest";
import * as ed25519 from "@noble/ed25519";
import { standVesselHives, type HiveRests, type HomeLit } from "@lararium/keyhive/vessel-hives";
import { hex } from "@lararium/mesh/crypto";
import { channelSessionTable, type GateSessionChannel } from "@lararium/mesh/gate-session-channel";
import type { GateSession } from "@lararium/mesh/face-gate-door";
import { dialSocketTo, faceGateRig, gateOver } from "../../lararium-mesh/tests/gate-dial-fixture.js";
import { place } from "../../lararium-mesh/tests/face-gate-fixture.js";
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
const lit = (seed: Uint8Array): HomeLit => ({ seed: async () => seed.slice(), rests: rests() });
/** Every 64-hex word and every face name inside what a gate read off one presentation. */
const words = (session: GateSession): string[] =>
  JSON.stringify({ scope: session.scope, placeKey: session.placeKey, sessionKey: session.sessionKey, arm: session.arm }).match(/[0-9a-f]{64}/g) ?? [];

test("the place presents its own key and contract, and nothing of the face the vessel wears", async () => {
  const rig = await faceGateRig(), own = await place(rig.w, "vessel place"), sessions: GateSession[] = [];
  let seated = (_channel: GateSessionChannel): void => {};
  const gate = gateOver(rig.w, channelSessionTable((channel, session) => { sessions.push(session); seated(channel); }));
  const hives = await standVesselHives(lit(own.seed), () => {});
  const faceSeed = new Uint8Array(32).fill(0x52), face = await hives.light("face", lit(faceSeed));
  const { key: _key, backend: _backend, presentation, ...base } = rig.dialOptions();
  const dials = homeDials(hives, { ...base, dialSocket: () => dialSocketTo(gate).socket });

  const stand = async (home: string, seed: Uint8Array, backend: typeof face.backend, shown: Parameters<typeof dials.stand>[1]["presentation"]) => {
    const dial = dials.stand(home, { key: wireKey(seed), backend, presentation: shown })!;
    const next = new Promise<GateSessionChannel>((resolve) => { seated = resolve; });
    dial.connect();
    const channel = await next, gateEnd = rig.answer(channel);
    await expect.poll(() => dial.state.state).toBe("connected");
    return { peer: gateEnd.peer!, session: sessions.at(-1)! };
  };
  const placeKey = hex(await ed25519.getPublicKeyAsync(own.seed));
  const placed = await stand("place", own.seed, hives.place.backend, { kind: "place", placeKey, sign: own.sign, arm: own.arm });
  const faced = await stand("face", faceSeed, face.backend, presentation);

  expect([placed.session.scope, placed.session.placeKey, placed.peer]).toEqual([null, placeKey, hives.place.hive.id]);
  expect([faced.session.placeKey, faced.peer]).toEqual([null, face.hive.id]);
  // The Nexus quorum signs both contracts, so a kahu's key or an epoch may stand in each. No presenter's own word does.
  const scope = faced.session.scope!;
  const faceOwn = [scope.faceKey, faced.session.sessionKey!, faced.peer, face.hive.id];
  const placeOwn = [placeKey, placed.peer];
  expect(faceOwn.filter((word) => words(placed.session).includes(word) || placeOwn.includes(word))).toEqual([]);
  expect(placeOwn.filter((word) => words(faced.session).includes(word))).toEqual([]);
  expect(words(faced.session)).toContain(scope.faceKey);
  expect(words(placed.session)).toContain(placeKey);

  await dials.close(); await hives.close();
});
