/**
 * a-circle-loses-one-reader: what somebody who left a group still reads, under Keyhive's own locks. The shelf below stands in for whoever
 * carries sealed words between devices: it knows a place and bytes.
 *
 *   L1 Ben leaves. He reads each word written while he sat there, and none written after; Cy, who stays, reads both
 *   L2 Handed the place of a thing made after he left, he opens nothing there
 */
import { expect, test } from "vitest";
import type { Hive, Sealed } from "../src/hive.js";
import { deviceHive, said, wordRead } from "./hive-fixture.js";

async function campOfThree() {
  const [ana, ben, cy] = await Promise.all([deviceHive(11), deviceHive(12), deviceHive(13)]);
  const hives = [ana, ben, cy];
  for (const one of hives) for (const other of hives) if (one !== other) await one.meet(await other.card());
  const tell = async (): Promise<void> => { for (const one of hives) if (one !== ana) await one.hear(await ana.eventsFor(one.id)); };
  const lock = await ana.circleBorn(ana.id);
  for (const guest of [ben, cy]) await ana.seat(lock, guest.id, "edit");
  const store = await ana.storeBorn(lock);
  await tell();

  const shelf = new Map<string, Sealed[]>();
  // THE FIRST WORD AFTER SOMEBODY LEAVES PICKS A FRESH KEY, so its hand tells everybody after it writes, Ben too: he hears it all.
  const write = async (place: string, word: string): Promise<void> => { shelf.set(place, [...(shelf.get(place) ?? []), await ana.seal(store, said(word))]); await tell(); };
  const read = (reader: Hive, place: string): Promise<(string | null)[]> => Promise.all((shelf.get(place) ?? []).map((word) => wordRead(reader, store, word.bytes)));
  return { ana, ben, cy, lock, shelf, tell, write, read, camp: "camp", close: () => Promise.all(hives.map((one) => one.close())) };
}

test("L1: whoever leaves keeps what they read there, and opens nothing written since", async () => {
  const c = await campOfThree();
  try {
    await c.write(c.camp, "bring rope");
    expect(await c.read(c.ben, c.camp), "CONTROL: Ben reads while he sits in the group").toEqual(["bring rope"]);
    expect(await c.read(c.cy, c.camp)).toEqual(["bring rope"]);

    await c.ana.unseat(c.lock, c.ben.id);
    await c.tell();
    await c.write(c.camp, "the gate code");

    expect(c.shelf.get(c.camp)?.length, "both sealed words rest there").toBe(2);
    expect(await c.read(c.ben, c.camp), "he opens the old one alone").toEqual(["bring rope", null]);
    expect(await c.read(c.cy, c.camp), "whoever stays opens both").toEqual(["bring rope", "the gate code"]);
  } finally { await c.close(); }
});

test("L2: handed the place of a thing made after they left, they open nothing", async () => {
  const c = await campOfThree();
  try {
    await c.write(c.camp, "bring rope");
    await c.ana.unseat(c.lock, c.ben.id);
    await c.tell();
    const again = "camp again";
    await c.write(again, "a new camp");
    expect(await c.read(c.ben, c.camp), "CONTROL: the old camp still reads for Ben").toEqual(["bring rope"]);
    expect(await c.read(c.ben, again), "Ben opens nothing").toEqual([null]);
    expect(await c.read(c.cy, again)).toEqual(["a new camp"]);
  } finally { await c.close(); }
});
