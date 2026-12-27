/** A joining device's hive: the answer seats it in the face's circle, and the device opens the circle's words on its own kept archive. */
import { expect, test } from "vitest";
import { base64ToBytes } from "../src/bytes-base64.js";
import { Hive, type HiveRest, type Opened } from "../src/hive.js";
import { JoiningCardRefused, mintJoiningHive, seatJoiningHive } from "../src/joining-hive.js";

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
const words = (word: Opened | null): string | null => word === null ? null : new TextDecoder().decode(word.plain);
const seedOf = (n: number): Uint8Array => new Uint8Array(32).fill(n);
/** A rest in memory, holding `archive` as it stands sealed. */
const restOn = (archive: Uint8Array | null): HiveRest => ({ read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); } });
/** The face's first device: its hive, the face's circle with that device seated, and one store the circle holds. */
async function face(n: number): Promise<{ hive: Hive; circle: string; store: string }> {
  const hive = await Hive.open({ seed: async () => seedOf(n), rest: restOn(null) });
  const circle = await hive.circleBorn(hive.id);
  return { hive, circle, store: await hive.storeBorn(circle) };
}
/** A joining device: what it minted before its request left, and its hive stood on the archive that waited. */
async function joining(n: number): Promise<{ card: string; hive: Hive; key: string }> {
  const minted = await mintJoiningHive(seedOf(n));
  const hive = await Hive.open({ seed: async () => seedOf(n), rest: restOn(base64ToBytes(minted.archive)) });
  return { card: minted.card, hive, key: hive.id.replace(/^0x/, "") };
}

test("a device the answer seats opens a word sealed before it joined and one sealed after, on its own kept archive", async () => {
  const home = await face(21), device = await joining(22);
  const before = await home.hive.seal(home.store, bytes("before the join"));
  expect(await home.hive.power(home.store, device.key), "CONTROL: no seat stands before the answer").toBeNull();

  const events = await seatJoiningHive(home.hive, { circle: home.circle, card: device.card, deviceKey: device.key });
  expect((await home.hive.seats(home.circle)).get(device.key)).toBe("edit");
  // RED: the seat rides the answer's events. A device that hears none of them holds no key, whatever the circle says of it.
  expect(await device.hive.open(home.store, before.bytes), "RED: with the answer's events dropped the word stays shut").toBeNull();

  await device.hive.hear(events.map(base64ToBytes));
  expect(words(await device.hive.open(home.store, before.bytes))).toBe("before the join");
  const after = await home.hive.seal(home.store, bytes("after the join"), [before]);
  await device.hive.hear(await home.hive.eventsFor(device.key));
  expect(words(await device.hive.open(home.store, after.bytes))).toBe("after the join");
});

test("a card of another key refuses joining-card-other-key and moves no seat", async () => {
  const home = await face(23), device = await joining(24), other = await joining(25);
  const seated = [...(await home.hive.seats(home.circle))].sort();
  const refused = await seatJoiningHive(home.hive, { circle: home.circle, card: other.card, deviceKey: device.key }).then(() => null, (e: unknown) => e);
  expect(refused).toBeInstanceOf(JoiningCardRefused);
  expect((refused as Error).message).toMatch(/^joining-card-other-key: /);
  expect([...(await home.hive.seats(home.circle))].sort()).toEqual(seated);
  expect(await home.hive.power(home.store, device.key)).toBeNull();
  expect(await home.hive.power(home.store, other.key)).toBeNull();
});

test("seating the same device twice leaves one seat", async () => {
  const home = await face(26), device = await joining(27);
  const ask = { circle: home.circle, card: device.card, deviceKey: device.key };
  await seatJoiningHive(home.hive, ask);
  const once = [...(await home.hive.seats(home.circle))].sort();
  await seatJoiningHive(home.hive, ask);
  expect([...(await home.hive.seats(home.circle))].sort()).toEqual(once);
  expect(once.filter(([who]) => who === device.key)).toEqual([[device.key, "edit"]]);
  expect(once).toHaveLength(2);
});
