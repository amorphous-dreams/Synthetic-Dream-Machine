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

test("the card ends the device that seated all the others: they stay, their old words open, and the act run again reads it gone", async () => {
  const { laptop: lost, phone, store, group, closed } = await standing(70);
  const tablet = await Hive.open({ seed: async () => seed(73), rest: rest() });
  await lost.meet(await tablet.card()); await tablet.meet(await lost.card());
  await lost.seat(group, tablet.id, "edit");
  const old = await lost.seal(store, said("before the loss"));
  // A word crosses with its key news, and neither stayer opened it yet when the lost device left.
  await tablet.hear(await lost.eventsFor(tablet.id)); await phone.hear(await lost.eventsFor(phone.id));

  // The phone acts beside the card; the tablet sleeps through it.
  const stays = [phone.id, tablet.id], missed = await phone.eventsFor(closed.key);
  const did = await endSeat(seed(70), { ...closed, missed }, group, lost.id, stays);
  expect(did.how).toBe("revoked");
  await phone.hear([...did.events.values()].flat());
  expect([...(await phone.seats(group)).keys()].sort()).toEqual([closed.key.replace(/^0x/, ""), ...stays].sort());

  const next = await phone.seal(store, said("past the loss"));
  await tablet.hear(await phone.eventsFor(tablet.id));
  await lost.hear(await phone.eventsFor(lost.id));
  for (const stay of [phone, tablet]) {
    expect(await read(stay, store, old.bytes)).toBe("before the loss");
    expect(await read(stay, store, next.bytes)).toBe("past the loss");
  }
  expect(await read(lost, store, next.bytes)).toBe(null);
  const woken = await tablet.seal(store, said("from the sleeper"));
  await phone.hear(await tablet.eventsFor(phone.id)); await lost.hear(await tablet.eventsFor(lost.id));
  expect(await read(phone, store, woken.bytes)).toBe("from the sleeper");
  expect(await read(lost, store, woken.bytes)).toBe(null);

  expect((await endSeat(seed(70), { ...did.closed, missed: await phone.eventsFor(closed.key) }, group, lost.id, stays)).how).toBe("gone");
});
