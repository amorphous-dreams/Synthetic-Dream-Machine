import { describe, expect, it } from "vitest";
import * as ed from "@noble/ed25519";
import { countGuestActs, guestEdgeId, markGuest, readGuestMark } from "../src/guest-edge.js";
import type { EdgeKapae } from "../src/edge-kapae.js";

/**
 * Ana's phone and laptop each sign with a key of their own; she sends Ben away from either one and may ask him back from either.
 * Law: lar:///ha.ka.ba/lares/api/pono/kapae#/edge-hands
 */
const hex = (bytes: Uint8Array): string => Buffer.from(bytes).toString("hex");
const device = async (fill: number) => {
  const seed = new Uint8Array(32).fill(fill);
  return { key: hex(await ed.getPublicKeyAsync(seed)), sign: async (bytes: Uint8Array) => hex(await ed.signAsync(bytes, seed)) };
};
const GARDEN = "id-gardengardengardengardenga", BEN = "be".repeat(32), KAI = "ca".repeat(32);

/** What one reader makes of the acts that reached it. */
const reads = async (acts: readonly EdgeKapae[], at: { readonly wiki: string; readonly guest: string; readonly devices: readonly string[] }) => readGuestMark(await countGuestActs(acts, at.devices), at);

describe("a guest sent away", () => {
  it("leaves at every device of the one person, whichever device the act came from", async () => {
    const phone = await device(1), laptop = await device(2), devices = [phone.key, laptop.key];
    const away = await markGuest({ wiki: GARDEN, guest: BEN, away: true, after: [], by: phone });
    const read = await reads([away], { wiki: GARDEN, guest: BEN, devices });
    expect(read.away).toBe(true);
    expect(read.raises, "the laptop owes the ending of its own seat once for this act").toEqual([away.actCid]);
    expect((await reads([away], { wiki: GARDEN, guest: KAI, devices })).away, "another guest sits on").toBe(false);
    expect((await reads([away], { wiki: "id-other", guest: BEN, devices })).away, "the same guest sits on elsewhere").toBe(false);
  });

  it("comes back by an act from another device that read the mark, and the earlier seat still owes its ending", async () => {
    const phone = await device(1), laptop = await device(2), devices = [phone.key, laptop.key], at = { wiki: GARDEN, guest: BEN, devices };
    const away = await markGuest({ ...at, away: true, after: [], by: phone });
    const back = await markGuest({ ...at, away: false, after: (await reads([away], at)).heads, by: laptop });
    expect(await reads([back, away], at)).toEqual({ away: false, heads: [back.actCid], raises: [away.actCid], apart: false });
  });

  it("stays away where one device sends them off and another, apart, asks them back", async () => {
    const phone = await device(1), laptop = await device(2), devices = [phone.key, laptop.key], at = { wiki: GARDEN, guest: BEN, devices };
    const first = await markGuest({ ...at, away: true, after: [], by: phone });
    const back = await markGuest({ ...at, away: false, after: [first.actCid], by: laptop }), again = await markGuest({ ...at, away: true, after: [first.actCid], by: phone });
    const read = await reads([first, back, again], at);
    expect([read.away, read.apart], "and the person hears that two devices said two things").toEqual([true, true]);
    const settled = await markGuest({ ...at, away: false, after: read.heads, by: phone });
    expect(await reads([first, back, again, settled], at)).toMatchObject({ away: false, apart: false });
  });

  it("hears no act from a key outside the person's devices, nor one turned after its signing", async () => {
    const phone = await device(1), stranger = await device(9), at = { wiki: GARDEN, guest: BEN, devices: [phone.key] };
    const away = await markGuest({ ...at, away: true, after: [], by: phone }), lift = await markGuest({ ...at, away: false, after: [away.actCid], by: stranger });
    expect((await reads([away, lift], at)).away).toBe(true);
    const turned: EdgeKapae = { ...away, edgeId: guestEdgeId(GARDEN, KAI) };
    expect((await reads([turned], { ...at, guest: KAI })).away).toBe(false);
  });
});
