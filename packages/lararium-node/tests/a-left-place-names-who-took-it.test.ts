/**
 * a-left-place-names-who-took-it — A FACE LEAVES THE LIST FOR THE ONE THAT TOOK IT OVER, asked over the key keeper's own channel.
 *
 *   L1 RED: the older face leaves, its place names the other, its files rest, and the key its chair signs by opens under the other,
 *           with no such key on any frame
 *   L2 a later leaving turns every place that named the leaving face, so one step always leads to a standing face
 *   L3 a face outside the session's lit set, or one leaving for itself, moves nothing
 */
import { existsSync } from "node:fs";
import { afterEach, expect, test } from "vitest";
import { faceDir, foundingPlaceOf, readFaceIndexSync } from "../src/face-index.js";
import { personaGroupDigest } from "../src/persona-group-file.js";
import { fixtureSlots, litSet, openGate, standPulama, type PulamaFixture } from "./pulama-fixture.js";

let fx: PulamaFixture | null = null;
afterEach(async () => { await fx?.drop(); fx = null; });
const chairKey = (ordinal: number): string => `seat-key-h${ordinal}-${"ab".repeat(16)}.bin`;
const SECRET = new Uint8Array(32).fill(0x5a);

async function stand(...lit: number[]) {
  fx = await standPulama("left-place", () => openGate({ faces: litSet(...lit), coldReads: [] }));
  const faces = [];
  for (const ordinal of [0, 1, 2]) faces.push((await fx.kept.foundFace({ group: personaGroupDigest(`group-${ordinal}`), ordinal, slots: fixtureSlots })).custodyId);
  await fx.kept.updateColdRecord("identity", chairKey(0), () => ({ plaintext: Uint8Array.from(SECRET), value: null }));
  const vessel = fx.vessel();
  await vessel.unlock([]);
  return { vessel, ids: faces as [string, string, string], home: fx.seat.homes.identity, index: () => readFaceIndexSync(fx!.seat.homes.identity) };
}

test("L1 RED: the older face's place names the one that took it over, and its chair's key goes on there", async () => {
  const { vessel, ids, home, index } = await stand(0, 1);
  expect(foundingPlaceOf(index()), "CONTROL").toBe(0);
  await vessel.retireFace(ids[0], ids[1]);
  expect(index().faces[0]).toEqual({ tombstone: true, into: ids[1] });
  expect(foundingPlaceOf(index())).toBe(1);
  expect(existsSync(faceDir(home, ids[0]))).toBe(true);
  expect(await fx!.kept.openColdRecord("identity", chairKey(1), (key) => Uint8Array.from(key))).toEqual(SECRET);
  const frames = [...fx!.lines.fromPulama, ...fx!.lines.fromVessel].join("\n");
  for (const spelt of ["hex", "base64", "base64url"] as const) expect(frames.includes(Buffer.from(SECRET).toString(spelt).slice(0, 40))).toBe(false);
});

test("L2 a later leaving turns the places that named the leaving face", async () => {
  const { vessel, ids, index } = await stand(0, 1, 2);
  await vessel.retireFace(ids[0], ids[1]);
  await vessel.retireFace(ids[1], ids[2]);
  expect(index().faces.slice(0, 2)).toEqual([{ tombstone: true, into: ids[2] }, { tombstone: true, into: ids[2] }]);
  expect(foundingPlaceOf(index())).toBe(2);
});

test("L3 a face outside the lit set, or one leaving for itself, moves nothing", async () => {
  const { vessel, ids, index } = await stand(0, 1), before = index();
  await expect(vessel.retireFace(ids[0], ids[2])).rejects.toThrow(/no such face open/);
  await expect(vessel.retireFace(ids[2], ids[0])).rejects.toThrow(/no such face open/);
  await expect(vessel.retireFace(ids[0], ids[0])).rejects.toThrow();
  expect(index()).toEqual(before);
});
