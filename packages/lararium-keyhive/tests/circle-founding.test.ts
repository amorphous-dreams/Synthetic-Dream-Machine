/** The card's key founds a face's circle, seats a device where every other one is gone, and ends a lost one's seat. */
import { expect, test } from "vitest";
import { Hive, seatHiveArchive, type HiveRest } from "../src/hive.js";
import { endSeat, foundCircle, seatFromCard } from "../src/circle-founding.js";
import { InMemoryEventStore } from "../src/event-store.js";
import { KeyhiveProvider } from "../src/keyhive-provider.js";

const seed = (n: number): Uint8Array => new Uint8Array(32).fill(n);
const rest = (archive: Uint8Array | null = null): HiveRest => ({ read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); } });
const said = (word: string): Uint8Array => new TextEncoder().encode(word);
const read = async (hive: Hive, store: string, bytes: Uint8Array): Promise<string | null> => { const word = await hive.open(store, bytes).catch(() => null); return word && new TextDecoder().decode(word.plain); };
/** A device's key work happens in a ceremony's provider; its hive then opens on that archive. */
async function device(n: number, act: (provider: KeyhiveProvider) => Promise<void>): Promise<Hive> {
  const provider = new KeyhiveProvider(), home = rest();
  await provider.init({ seed: seed(n), eventStore: new InMemoryEventStore() });
  await act(provider);
  await seatHiveArchive(seed(n), home, await provider.exportArchive());
  await provider.dispose();
  return Hive.open({ seed: async () => seed(n), rest: home });
}
async function standing(at: number) {
  let circle!: Awaited<ReturnType<typeof foundCircle>>;
  const laptop = await device(at + 1, async (p) => { circle = await foundCircle(seed(at), p); });
  const phone = await Hive.open({ seed: async () => seed(at + 2), rest: rest() });
  await laptop.meet(await phone.card()); await phone.meet(await laptop.card());
  await laptop.seat(circle.groupId, phone.id, "edit");
  const store = await laptop.storeBorn(circle.groupId);
  await phone.hear(await laptop.eventsFor(phone.id));
  return { laptop, phone, store, group: circle.groupId, closed: circle.closed };
}

test("every device gone and no peer near: the card and its file bring back every word of the stores the backup knew", async () => {
  const { laptop, phone, store, group, closed } = await standing(50);
  await expect(phone.unseat(group, laptop.id), "a device ends nobody's seat").rejects.toThrow();
  const before = await laptop.seal(store, said("before the backup"));
  const file = { ...closed, missed: await laptop.eventsFor(closed.key) };
  const after = await phone.seal(store, said("after the backup"));

  await device(59, async (p) => { await expect(seatFromCard(seed(58), file, group, p), "another card").rejects.toThrow(); });
  let next!: Awaited<ReturnType<typeof seatFromCard>>;
  const fresh = await device(54, async (p) => { next = await seatFromCard(seed(50), file, group, p); });
  expect(await read(fresh, store, before.bytes)).toBe("before the backup");
  expect(await read(fresh, store, (await fresh.seal(store, said("on again"))).bytes)).toBe("on again");

  // A word past the backup may rest under a key the file never heard of. The card wakes again beside a peer that did.
  const again = await device(55, async (p) => { await seatFromCard(seed(50), { ...next, missed: await phone.eventsFor(next.key) }, group, p); });
  expect(await read(again, store, before.bytes)).toBe("before the backup");
  expect(await read(again, store, after.bytes)).toBe("after the backup");
});

test("the card ends a lost device's seat: once the others hear it, the lost one opens no new word", async () => {
  const { laptop, phone, store, group, closed } = await standing(60);
  const old = await laptop.seal(store, said("while it stood"));
  expect(await read(phone, store, old.bytes)).toBe("while it stood");
  const { how, events } = await endSeat(seed(60), { ...closed, missed: await laptop.eventsFor(closed.key) }, group, phone.id, [laptop.id]);
  expect(how).toBe("revoked");
  await laptop.hear([...events.get(laptop.id)!]);
  const next = await laptop.seal(store, said("past the loss"));
  await phone.hear(await laptop.eventsFor(phone.id));
  expect(await read(laptop, store, next.bytes)).toBe("past the loss");
  expect(await read(phone, store, next.bytes)).toBe(null);
});
