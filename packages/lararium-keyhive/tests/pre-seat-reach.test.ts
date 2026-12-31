/**
 * pre-seat-reach — words sealed before a device took its seat reach it once it does.
 *
 * The hazard: a word sealed before the seat could look healthy from every angle and still open for nobody new. Every seat hands
 * the store's earlier keys to the newcomer, so the seat's own events open the original bytes, and the house seals nothing again.
 *
 * THE SAME REACH RUNS PAST A REMOVAL. A device seated again after a lift opens what was sealed in the span it missed, as long as
 * that word rides the same store. Content that must stay shut to it rides a fresh store (`kapae#/re-admission`).
 */
import { describe, expect, test } from "vitest";
import { runFaceJoin, hiveJoinProvider, type FaceJoinContext } from "../src/face-join.js";
import { endSeat } from "../src/circle-founding.js";
import { deviceHive, deviceInCircle, said, summonsOf, takeGrant, wordRead } from "./hive-fixture.js";

/** A phone that stands alone, holds one store under its circle, and sealed into it before anybody else sat. */
async function phoneWithAWord(fill: number, laptopFill: number) {
  const { hive: phone, card, circle } = await deviceInCircle(fill), store = await phone.storeBorn(circle.groupId);
  const before = await phone.seal(store, said("held before the seat")), laptop = await deviceHive(laptopFill);
  const summons = await summonsOf(laptop, laptopFill, 230);
  const join = async (dyad: "clear" | "returned" = "clear") => {
    const ctx: FaceJoinContext = { personaRootDid: summons.deviceEdge.personaRootDid, hearthTrueName: "", personaGroupId: circle.groupId, dyad: () => dyad, leaseEpoch: 0 };
    const out = await runFaceJoin(hiveJoinProvider(phone), summons, ctx);
    if (!out.ok) throw new Error(out.reason);
    await takeGrant(laptop, out.grant);
    return out.grant;
  };
  return { phone, card, circle, store, before, laptop, join };
}

describe("a word sealed before the seat", () => {
  test("opens for the device the seat brings in, as a later one does, and for nobody whose seat never came", async () => {
    const { phone, store, before, laptop, join } = await phoneWithAWord(81, 82), stranger = await deviceHive(89);
    const grant = await join();
    expect(await wordRead(laptop, store, before.bytes)).toBe("held before the seat");
    const after = await phone.seal(store, said("sealed after the seat"));
    await laptop.hear(await phone.eventsFor(laptop.id));
    expect(await wordRead(laptop, store, after.bytes)).toBe("sealed after the seat");
    await takeGrant(stranger, grant);   // CONTROL: the same events in a hand the circle never seated
    expect(await wordRead(stranger, store, before.bytes)).toBe(null);
  });

  test("a device set aside reads nothing sealed while it stood out, and its fresh seat hands that span over", async () => {
    const { phone, card, circle, store, before, laptop, join } = await phoneWithAWord(87, 88);
    await join();
    expect(await wordRead(laptop, store, before.bytes)).toBe("held before the seat");
    const { news } = await endSeat(card, { ...circle.closed, missed: await phone.eventsFor(circle.closed.key) }, circle.groupId, laptop.id);
    await phone.hear([...news.get(phone.id)!]);
    const missed = await phone.seal(store, said("sealed while it stood out"));
    await laptop.hear(await phone.eventsFor(laptop.id));
    expect(await wordRead(laptop, store, missed.bytes)).toBe(null);
    await join("returned");
    // CANARY: an upstream that shuts this span again lets one store hold the house law.
    expect(await wordRead(laptop, store, missed.bytes)).toBe("sealed while it stood out");
  });
});
