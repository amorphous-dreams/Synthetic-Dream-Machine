/**
 * a-circle-loses-one-reader: what somebody who left a circle still finds, and what they still read, under Keyhive's own locks.
 *
 * A circle holds two secrets. The address secret says where its things rest and never turns; Keyhive's lock opens the words and turns
 * when somebody leaves. The shelf below stands in for whoever carries sealed words between devices: it knows an address and bytes.
 *
 *   CL1 Ben leaves. He still computes where camp rests, reads each word written while he sat there, and none written after; Cy, who
 *       stays, reads both. Camp keeps its id and its address
 *   CL2 Whoever left can be left behind for good only by a new thing: made again under a new id, camp rests where Ben computes nothing
 */
import { expect, test } from "vitest";
import type { Hive, Sealed } from "../src/hive.js";
import { thingLayer } from "../../lararium-mesh/src/layer-address.js";
import { mintCircle, mintThing } from "../../lararium-mesh/src/thing-id.js";
import { deviceHive, said, wordRead } from "./hive-fixture.js";

type Page = Parameters<typeof thingLayer>[1];

async function campOfThree() {
  const [ana, ben, cy] = await Promise.all([deviceHive(11), deviceHive(12), deviceHive(13)]);
  const hives = [ana, ben, cy];
  for (const one of hives) for (const other of hives) if (one !== other) await one.meet(await other.card());
  const tell = async (): Promise<void> => { for (const one of hives) if (one !== ana) await one.hear(await ana.eventsFor(one.id)); };
  const lock = await ana.circleBorn(ana.id);
  for (const guest of [ben, cy]) await ana.seat(lock, guest.id, "edit");
  const store = await ana.storeBorn(lock);
  await tell();

  const circle = mintCircle("shared").id, secret = crypto.getRandomValues(new Uint8Array(32)), shelf = new Map<string, Sealed[]>();
  const holds = (known: string) => (asked: string): Uint8Array | null => (asked === known ? secret : null);
  const at = (page: Page): string => { const layer = thingLayer(holds(circle), page, "working"); if (!("url" in layer)) throw new Error(layer.shut); return layer.url; };
  // THE FIRST WORD AFTER SOMEBODY LEAVES PICKS A FRESH KEY, so its hand tells everybody after it writes, Ben too: he hears it all.
  const write = async (page: Page, word: string): Promise<void> => { const url = at(page); shelf.set(url, [...(shelf.get(url) ?? []), await ana.seal(store, said(word))]); await tell(); };
  const read = (reader: Hive, page: Page): Promise<(string | null)[]> => Promise.all((shelf.get(at(page)) ?? []).map((word) => wordRead(reader, store, word.bytes)));
  return { ana, ben, cy, lock, circle, shelf, at, tell, write, read, camp: mintThing(circle), close: () => Promise.all(hives.map((one) => one.close())) };
}

test("CL1: whoever leaves still finds the thing and what they read there, and opens nothing written since", async () => {
  const c = await campOfThree();
  try {
    const where = c.at(c.camp);
    await c.write(c.camp, "bring rope");
    expect(await c.read(c.ben, c.camp), "CONTROL: Ben reads while he sits in the circle").toEqual(["bring rope"]);
    expect(await c.read(c.cy, c.camp)).toEqual(["bring rope"]);

    await c.ana.unseat(c.lock, c.ben.id);
    await c.tell();
    await c.write(c.camp, "the gate code");

    expect(c.at(c.camp), "camp rests where it rested").toBe(where);
    expect(c.shelf.get(c.at(c.camp))?.length, "and Ben finds both sealed words there").toBe(2);
    expect(await c.read(c.ben, c.camp), "he opens the old one alone").toEqual(["bring rope", null]);
    expect(await c.read(c.cy, c.camp), "whoever stays opens both").toEqual(["bring rope", "the gate code"]);
  } finally { await c.close(); }
});

test("CL2: a thing made again under a new id rests where whoever left computes nothing", async () => {
  const c = await campOfThree();
  try {
    await c.write(c.camp, "bring rope");
    await c.ana.unseat(c.lock, c.ben.id);
    await c.tell();
    const again = mintThing(c.circle);
    await c.write(again, "a new camp");
    expect(c.at(again)).not.toBe(c.at(c.camp));
    expect(await c.read(c.ben, c.camp), "the page Ben holds leads to the old camp alone").toEqual(["bring rope"]);
    expect(await c.read(c.ben, again), "handed the new id, he finds it and opens nothing").toEqual([null]);
    expect(await c.read(c.cy, again)).toEqual(["a new camp"]);
  } finally { await c.close(); }
});
