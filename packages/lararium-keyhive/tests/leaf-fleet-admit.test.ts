/**
 * leaf-fleet-admit — a person's own devices join one face with no server of any kind among them.
 *
 * A phone, a laptop and a tablet each hold a device key and a hive. The fleet names no hearth, so the persona root's
 * signature alone keeps one person's devices apart from another's.
 */
import { describe, expect, test } from "vitest";
import { runFaceJoin, hiveJoinProvider, type FaceJoinContext } from "../src/face-join.js";
import { Hive, memoryRest } from "../src/hive.js";
import { deviceHive, deviceInCircle, said, seedOf, summonsOf, takeGrant, wordRead } from "./hive-fixture.js";

const ctxFor = (personaRootDid: string, personaGroupId: string): FaceJoinContext => ({ personaRootDid, hearthTrueName: "", personaGroupId, dyad: () => "clear", leaseEpoch: 0 });

/** Seat a device through the gate, as the phone that holds the face does. */
async function join(phone: Hive, group: string, device: Hive, n: number, root: number) {
  const summons = await summonsOf(device, n, root), ctx = ctxFor(summons.deviceEdge.personaRootDid, group);
  const out = await runFaceJoin(hiveJoinProvider(phone), summons, ctx);
  if (!out.ok) throw new Error(out.reason);
  await takeGrant(device, out.grant);
  return { summons, ctx, grant: out.grant };
}

describe("a person's own devices, no server anywhere", () => {
  test("three devices join one face, and each opens the same word", async () => {
    const { hive: phone, circle } = await deviceInCircle(41), laptop = await deviceHive(42), tablet = await deviceHive(43);
    expect((await join(phone, circle.groupId, laptop, 42, 211)).grant.reKeyed).toBe(true);
    await join(phone, circle.groupId, tablet, 43, 211);
    const store = await phone.storeBorn(circle.groupId), word = await phone.seal(store, said("one face, three devices"));
    for (const device of [laptop, tablet]) {
      await device.hear(await phone.eventsFor(device.id));
      expect(await wordRead(device, store, word.bytes)).toBe("one face, three devices");
    }
  });

  test("★ another person's device is refused: with no hearth name, the root's signature alone keeps fleets apart ★", async () => {
    const { hive: mine, circle } = await deviceInCircle(51), stranger = await deviceHive(52);
    // Their edge is well formed and names the same blank hearth mine does, so the hearth check passes it through.
    const theirs = await summonsOf(stranger, 52, 213), licensed = await summonsOf(stranger, 52, 212);
    expect(theirs.deviceEdge.hearthTrueName).toBe(licensed.deviceEdge.hearthTrueName);
    const ctx = ctxFor(licensed.deviceEdge.personaRootDid, circle.groupId);
    const out = await runFaceJoin(hiveJoinProvider(mine), theirs, ctx);
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.reason).toMatch(/pinned root|edge refused/i);
    expect((await mine.seats(circle.groupId)).has(stranger.id)).toBe(false);
    expect((await runFaceJoin(hiveJoinProvider(mine), licensed, ctx)).ok, "CONTROL: the same device under my root").toBe(true);
  });

  test("a device that asks again keeps its seat and moves no key", async () => {
    const { hive: phone, circle } = await deviceInCircle(61), laptop = await deviceHive(62);
    const { summons, ctx } = await join(phone, circle.groupId, laptop, 62, 214);
    const events = (await phone.eventsFor(laptop.id)).length;
    const again = await runFaceJoin(hiveJoinProvider(phone), summons, ctx);
    expect(again.ok && again.grant.reKeyed).toBe(false);
    expect((await phone.eventsFor(laptop.id)).length).toBe(events);
  });

  test("a device that lost its keys asks again and opens nothing of its circle; the archive it kept opens it all", async () => {
    const { hive: phone, circle } = await deviceInCircle(71), rest = memoryRest(), laptop = await Hive.open({ seed: async () => seedOf(72), rest });
    const { summons, ctx } = await join(phone, circle.groupId, laptop, 72, 215);
    const store = await phone.storeBorn(circle.groupId), word = await phone.seal(store, said("held through the night"));
    await laptop.close();
    const again = await runFaceJoin(hiveJoinProvider(phone), summons, ctx);
    if (!again.ok) throw new Error(again.reason);
    const wiped = await deviceHive(72), kept = await deviceHive(72, rest.held());
    for (const device of [wiped, kept]) { await takeGrant(device, again.grant); await device.hear(await phone.eventsFor(device.id)); }
    expect(await wordRead(kept, store, word.bytes)).toBe("held through the night");
    expect(await wordRead(wiped, store, word.bytes), "a seat holds no key").toBe(null);
  });
});
