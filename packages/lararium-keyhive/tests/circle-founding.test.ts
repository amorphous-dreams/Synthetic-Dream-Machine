/** The card's key founds a face's circle: what the first device holds, and what the closed archive brings back. */
import { expect, test } from "vitest";
import { Hive, seatHiveArchive, type HiveRest } from "../src/hive.js";
import { hiveRestKey, openHiveArchive } from "@lararium/mesh/hive-rest";
import { foundCircle } from "../src/circle-founding.js";
import { InMemoryEventStore } from "../src/event-store.js";
import { KeyhiveProvider } from "../src/keyhive-provider.js";

const seed = (n: number): Uint8Array => new Uint8Array(32).fill(n);
const rest = (archive: Uint8Array | null = null): HiveRest => ({ read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); } });

test("the device invites and ends nobody's seat; every device gone, the card and its file bring a new one every word", async () => {
  const device = new KeyhiveProvider();
  await device.init({ seed: seed(51), eventStore: new InMemoryEventStore() });
  const { groupId, archive } = await foundCircle(seed(50), device);
  expect((await device.groupMembers(groupId)).length, "the card's key and the first device").toBe(2);

  const home = rest();
  await seatHiveArchive(seed(51), home, await device.exportArchive());
  await device.dispose();
  const laptop = await Hive.open({ seed: async () => seed(51), rest: home }), relay = await Hive.open({ seed: async () => seed(52), rest: rest() });
  await laptop.meet(await relay.card()); await relay.meet(await laptop.card());
  const store = await laptop.storeBorn(groupId);
  await laptop.seat(store, relay.id, "relay");
  const phone = await Hive.open({ seed: async () => seed(53), rest: rest() });
  await laptop.meet(await phone.card());
  await laptop.seat(groupId, phone.id, "edit");
  await expect(phone.unseat(groupId, laptop.id)).rejects.toThrow();
  const word = await laptop.seal(store, new TextEncoder().encode("before the loss"));
  await relay.hear(await laptop.eventsFor(relay.id));

  openHiveArchive(hiveRestKey(seed(50)), archive);
  const card = await Hive.open({ seed: async () => seed(50), rest: rest(archive) }), fresh = await Hive.open({ seed: async () => seed(54), rest: rest() });
  for (const [a, b] of [[card, relay], [card, fresh], [relay, fresh]] as const) { await a.meet(await b.card()); await b.meet(await a.card()); }
  await card.hear(await relay.eventsFor(card.id));
  await card.seat(groupId, fresh.id, "edit");
  for (const gone of [laptop.id, phone.id]) await card.unseat(groupId, gone);
  await fresh.hear(await card.eventsFor(fresh.id));
  const read = await fresh.open(store, word.bytes);
  expect(read && new TextDecoder().decode(read.plain)).toBe("before the loss");
});
