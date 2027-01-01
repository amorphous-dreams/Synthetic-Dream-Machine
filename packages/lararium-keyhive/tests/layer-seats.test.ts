/** A share lands on the hive: whole faces take seats by their circles, on every store the wiki lays. */
import { afterEach, expect, test } from "vitest";
import { Hive } from "../src/hive.js";
import { landLayerSeats, type LayerMember } from "../src/layer-seats.js";

const hives: Hive[] = [];
afterEach(async () => { for (const hive of hives.splice(0)) await hive.close(); });
async function open(seed: number): Promise<Hive> {
  const hive = await Hive.open({ seed: async () => new Uint8Array(32).fill(seed), rest: { read: async () => null, swap: async () => {} } });
  hives.push(hive);
  return hive;
}
/** A face: its cold key's circle, and one device seated in it. */
async function face(seed: number): Promise<{ device: Hive; circle: string }> {
  const [cold, device] = [await open(seed), await open(seed + 1)];
  await cold.meet(await device.card()); await device.meet(await cold.card());
  const circle = await cold.circleBorn(device.id);
  await device.hear(await cold.eventsFor(device.id));
  return { device, circle };
}
/** The owner's device hears of a guest's circle through the guest's own device. */
async function acquaint(owner: Hive, guest: { device: Hive; circle: string }): Promise<void> {
  await guest.device.meet(await owner.card()); await owner.meet(await guest.device.card());
  await owner.hear(await guest.device.eventsFor(guest.device.id));
}
const word = new TextEncoder().encode("bread, then soup");
const reads = async (hive: Hive, store: string, sealed: Uint8Array): Promise<boolean> => (await hive.open(store, sealed)) !== null;

test("a share seats a face's circle on both stores of a wiki begun twice, a replay moves nothing, and a reader's device opens the past", async () => {
  const owner = await face(0x41), guest = await face(0x51);
  await acquaint(owner.device, guest);
  const stores = [await owner.device.storeBorn(owner.circle), await owner.device.storeBorn(owner.circle)];
  const past = await Promise.all(stores.map((store) => owner.device.seal(store, word)));
  const landing = { slug: "recipes", stores, keeps: [owner.circle], members: [{ circle: guest.circle, access: "read" }] as LayerMember[] };
  expect(await landLayerSeats(owner.device, landing)).toMatchObject({ seated: [guest.circle], removed: [], demoted: [] });
  expect(await landLayerSeats(owner.device, landing)).toMatchObject({ seated: [], removed: [], demoted: [] });
  await guest.device.hear(await owner.device.eventsFor(guest.device.id));
  for (const [i, store] of stores.entries()) {
    expect(await owner.device.power(store, guest.device.id)).toBe("read");
    expect(await reads(guest.device, store, past[i]!.bytes)).toBe(true);
  }
});

test("a writer turned reader keeps reading and loses the pen; a face a person took out loses its seat; the owner keeps its own", async () => {
  const owner = await face(0x61), one = await face(0x71), two = await face(0x81);
  await acquaint(owner.device, one); await acquaint(owner.device, two);
  const store = await owner.device.storeBorn(owner.circle), base = { slug: "recipes", stores: [store], keeps: [owner.circle] };
  await landLayerSeats(owner.device, { ...base, members: [{ circle: one.circle, access: "write" }, { circle: two.circle, access: "write" }] });
  expect(await owner.device.power(store, one.device.id)).toBe("edit");
  expect(await landLayerSeats(owner.device, { ...base, members: [{ circle: one.circle, access: "read" }], ends: [two.circle] })).toMatchObject({ seated: [], removed: [two.circle], demoted: [one.circle] });
  expect([await owner.device.power(store, one.device.id), await owner.device.power(store, two.device.id), await owner.device.power(store, owner.device.id)]).toEqual(["read", null, "edit"]);
  const after = await owner.device.seal(store, word);
  await one.device.hear(await owner.device.eventsFor(one.device.id)); await two.device.hear(await owner.device.eventsFor(two.device.id));
  expect([await reads(one.device, store, after.bytes), await reads(two.device, store, after.bytes)]).toEqual([true, false]);
  expect(await landLayerSeats(owner.device, { ...base, members: [{ circle: one.circle, access: "write" }] })).toMatchObject({ seated: [], removed: [], demoted: [] });
  expect(await owner.device.power(store, one.device.id)).toBe("edit");
});

test("with no hand behind it, a fresh seat on a standing store refuses before any seat moves; a store this landing began takes it", async () => {
  const owner = await face(0x91), guest = await face(0xa1);
  await acquaint(owner.device, guest);
  const old = await owner.device.storeBorn(owner.circle), begun = await owner.device.storeBorn(owner.circle);
  const landing = { slug: "recipes", keeps: [owner.circle], members: [{ circle: guest.circle, access: "read" }] as LayerMember[], handless: "lares wiki share recipes", fresh: new Set([begun]) };
  await expect(landLayerSeats(owner.device, { ...landing, stores: [begun, old] })).rejects.toMatchObject({ reason: "seat-needs-a-hand" });
  expect([await owner.device.power(begun, guest.device.id), await owner.device.power(old, guest.device.id)]).toEqual([null, null]);
  expect((await landLayerSeats(owner.device, { ...landing, stores: [begun] })).seated).toEqual([guest.circle]);
});

test("a guest leaves, and another guest it had seated stays because the share still names that one", async () => {
  const owner = await face(0xb1), first = await face(0xc1), second = await face(0xd1);
  await acquaint(owner.device, first); await acquaint(owner.device, second); await acquaint(first.device, second);
  const store = await owner.device.storeBorn(owner.circle), base = { slug: "recipes", stores: [store], keeps: [owner.circle] };
  await landLayerSeats(owner.device, { ...base, members: [{ circle: first.circle, access: "write" }] });
  await first.device.hear(await owner.device.eventsFor(first.device.id));
  await first.device.seat(store, second.circle, "read");
  await owner.device.hear(await first.device.eventsFor(owner.device.id));
  expect(await owner.device.power(store, second.device.id), "the first guest gave this seat").toBe("read");
  expect(await landLayerSeats(owner.device, { ...base, members: [{ circle: second.circle, access: "read" }], ends: [first.circle] })).toMatchObject({ seated: [], removed: [first.circle], demoted: [] });
  expect([await owner.device.power(store, first.device.id), await owner.device.power(store, second.device.id)]).toEqual([null, "read"]);
});

test("a circle no share here names keeps its seat and gets named; a share a person ended empties the lock of guests", async () => {
  const owner = await face(0xd1), one = await face(0xe1);
  await acquaint(owner.device, one);
  const store = await owner.device.storeBorn(owner.circle), base = { slug: "recipes", stores: [store], keeps: [owner.circle] };
  await landLayerSeats(owner.device, { ...base, members: [{ circle: one.circle, access: "write" }] });
  expect(await landLayerSeats(owner.device, { ...base, members: [] })).toEqual({ seated: [], removed: [], demoted: [], gone: [], beside: [one.circle], held: new Map() });
  expect(await owner.device.power(store, one.device.id)).toBe("edit");
  expect(await landLayerSeats(owner.device, { ...base, members: [], ends: "all" })).toMatchObject({ removed: [one.circle], beside: [] });
});

test("a share that stands as it landed moves nothing: a right another device turned stays turned, and a store laid since takes the guest in with it", async () => {
  const owner = await face(0xd1), one = await face(0xe1);
  await acquaint(owner.device, one);
  const store = await owner.device.storeBorn(owner.circle), base = { slug: "recipes", keeps: [owner.circle] }, landed = new Map([[store, "edit"]] as const);
  await landLayerSeats(owner.device, { ...base, stores: [store], members: [{ circle: one.circle, access: "read" }] });
  const later = await owner.device.storeBorn(owner.circle);
  expect(await landLayerSeats(owner.device, { ...base, stores: [store, later], members: [{ circle: one.circle, access: "write", landed }] })).toMatchObject({ demoted: [], gone: [] });
  expect([await owner.device.power(store, one.device.id), await owner.device.power(later, one.device.id)]).toEqual(["read", "read"]);
});

test("an ending heard on one lock and not yet the other keeps the guest out of both, until a person names them afresh", async () => {
  const owner = await face(0xd1), one = await face(0xe1);
  await acquaint(owner.device, one);
  const stores = [await owner.device.storeBorn(owner.circle), await owner.device.storeBorn(owner.circle)], base = { slug: "recipes", keeps: [owner.circle], stores };
  await landLayerSeats(owner.device, { ...base, members: [{ circle: one.circle, access: "read" }] });
  await landLayerSeats(owner.device, { ...base, stores: [stores[1]!], members: [], ends: "all" });
  const landed = new Map(stores.map((store) => [store, "read"] as const));
  for (const access of ["read", "write"] as const) expect(await landLayerSeats(owner.device, { ...base, members: [{ circle: one.circle, access, landed }] })).toEqual({ seated: [], removed: [], demoted: [], gone: [one.circle], beside: [], held: new Map() });
  expect(await owner.device.power(stores[1]!, one.device.id)).toBe(null);
  expect((await landLayerSeats(owner.device, { ...base, members: [{ circle: one.circle, access: "read" }] })).seated).toEqual([one.circle]);
});
