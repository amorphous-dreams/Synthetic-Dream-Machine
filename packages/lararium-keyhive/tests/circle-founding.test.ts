/** The card's key founds a face's circle, seats a device where every other one is gone, and ends a lost one's seat. */
import { expect, test } from "vitest";
import { Hive, memoryRest } from "../src/hive.js";
import { answersToColdKey, endSeat, foundCircle, seatFromCard, type CircleOnFile } from "../src/circle-founding.js";

const seed = (n: number): Uint8Array => new Uint8Array(32).fill(n);
const said = (word: string): Uint8Array => new TextEncoder().encode(word);
const read = async (hive: Hive, store: string, bytes: Uint8Array): Promise<string | null> => { const word = await hive.open(store, bytes).catch(() => null); return word && new TextDecoder().decode(word.plain); };
/** A device's hive hears its seat before anybody reads a word there. */
const device = (n: number): Promise<Hive> => Hive.open({ seed: async () => seed(n), rest: memoryRest() });
async function seated(n: number, of: Uint8Array, file: CircleOnFile, group: string) {
  const hive = await device(n), { events, closed } = await seatFromCard(of, file, group, await hive.card());
  await hive.hear(events);
  return { hive, closed };
}
async function standing(at: number) {
  const laptop = await device(at + 1), circle = await foundCircle(seed(at), laptop), phone = await device(at + 2);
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

  await expect(seated(59, seed(58), file, group), "another card").rejects.toThrow();
  const { hive: fresh, closed: next } = await seated(54, seed(50), file, group);
  expect(await read(fresh, store, before.bytes)).toBe("before the backup");
  expect(await read(fresh, store, (await fresh.seal(store, said("on again"))).bytes)).toBe("on again");

  // A word past the backup may rest under a key the file never heard of. The card wakes again beside a peer that did.
  const { hive: again } = await seated(55, seed(50), { ...next, missed: await phone.eventsFor(next.key) }, group);
  expect(await read(again, store, before.bytes)).toBe("before the backup");
  expect(await read(again, store, after.bytes)).toBe("after the backup");
});

test("the card ends a lost device's seat: once the others hear it, the lost one opens no new word", async () => {
  const { laptop, phone, store, group, closed } = await standing(60);
  const old = await laptop.seal(store, said("while it stood"));
  expect(await read(phone, store, old.bytes)).toBe("while it stood");
  const { news } = await endSeat(seed(60), { ...closed, missed: await laptop.eventsFor(closed.key) }, group, phone.id);
  await laptop.hear([...news.get(laptop.id)!]);
  const next = await laptop.seal(store, said("past the loss"));
  await phone.hear(await laptop.eventsFor(phone.id));
  expect(await read(laptop, store, next.bytes)).toBe("past the loss");
  expect(await read(phone, store, next.bytes)).toBe(null);
});

test("the card ends the device that seated all the others: they stay, their old words open, and the act run again reads it gone", async () => {
  const { laptop: lost, phone, store, group, closed } = await standing(70);
  const tablet = await device(73);
  await lost.meet(await tablet.card()); await tablet.meet(await lost.card());
  await lost.seat(group, tablet.id, "edit");
  const old = await lost.seal(store, said("before the loss"));
  // A word crosses with its key news, and neither stayer opened it yet when the lost device left.
  await tablet.hear(await lost.eventsFor(tablet.id)); await phone.hear(await lost.eventsFor(phone.id));

  // The phone acts beside the card; the tablet sleeps through it.
  const stays = [phone.id, tablet.id], missed = await phone.eventsFor(closed.key);
  const did = await endSeat(seed(70), { ...closed, missed }, group, lost.id);
  expect([...did.news.keys()].sort()).toEqual([...stays].sort());
  await phone.hear([...did.news.values()].flat());
  expect([...(await phone.seats(group)).keys()].sort()).toEqual([closed.key, ...stays].sort());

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

  const twice = await endSeat(seed(70), { ...did.closed, missed: await phone.eventsFor(closed.key) }, group, lost.id);
  await phone.hear([...twice.news.values()].flat());
  expect([...(await phone.seats(group)).keys()].sort()).toEqual([closed.key, ...stays].sort());
});

test("one card typed into two devices that cannot hear each other: once they meet, both read the lost one gone and open each other's words", async () => {
  const { laptop, phone: lost, store, group, closed } = await standing(80), tablet = await device(84);
  await laptop.meet(await tablet.card()); await tablet.meet(await laptop.card());
  await laptop.seat(group, tablet.id, "edit");
  await tablet.hear(await laptop.eventsFor(tablet.id)); await lost.hear(await laptop.eventsFor(lost.id));
  const old = await laptop.seal(store, said("before the loss"));
  // Each device wakes the card's key from the same file, apart.
  for (const own of [laptop, tablet]) {
    const { news } = await endSeat(seed(80), { ...closed, missed: await own.eventsFor(closed.key) }, group, lost.id);
    await own.hear([...news.get(own.id)!]);
  }
  await laptop.hear(await tablet.eventsFor(laptop.id)); await tablet.hear(await laptop.eventsFor(tablet.id));
  for (const own of [laptop, tablet]) expect([...(await own.seats(group)).keys()].sort()).toEqual([closed.key, laptop.id, tablet.id].sort());
  const words = [[laptop, await laptop.seal(store, said("from the laptop"))], [tablet, await tablet.seal(store, said("from the tablet"))]] as const;
  await laptop.hear(await tablet.eventsFor(laptop.id)); await tablet.hear(await laptop.eventsFor(tablet.id));
  await lost.hear([...await laptop.eventsFor(lost.id), ...await tablet.eventsFor(lost.id)]);
  expect(await read(tablet, store, old.bytes)).toBe("before the loss");
  expect(await read(tablet, store, words[0][1].bytes)).toBe("from the laptop");
  expect(await read(laptop, store, words[1][1].bytes)).toBe("from the tablet");
  for (const [, word] of words) expect(await read(lost, store, word.bytes)).toBe(null);
});

test("one card typed at two devices: two circles answer to one cold key; another card's key, a seated device and an unheard circle answer no", async () => {
  const laptop = await device(81), browser = await device(82), mine = await foundCircle(seed(80), laptop), theirs = await foundCircle(seed(80), browser), other = await foundCircle(seed(90), await device(91));
  expect(mine.groupId).not.toBe(theirs.groupId);
  expect(mine.closed.key).toBe(theirs.closed.key);
  expect(await answersToColdKey(laptop, mine.groupId, theirs.closed.key)).toBe(true);
  expect(await answersToColdKey(browser, theirs.groupId, mine.closed.key)).toBe(true);
  expect(await answersToColdKey(laptop, mine.groupId, other.closed.key), "another card").toBe(false);
  expect(await answersToColdKey(laptop, mine.groupId, laptop.id), "a seated device").toBe(false);
  expect(await answersToColdKey(laptop, theirs.groupId, theirs.closed.key), "a circle it never heard of").toBe(false);
});
