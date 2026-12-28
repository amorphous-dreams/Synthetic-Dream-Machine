/** A seat that lands after the catalog named its layer opens the layer on the hive's own word, with no other event. */
import { afterEach, expect, test } from "vitest";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { privateDocUrl } from "@lararium/mesh/layer-address";
import { nameWikiStore } from "@lararium/mesh/wiki-stores";
import { Hive } from "../src/hive.js";
import { hiveOverPort, serveHive } from "../src/hive-port.js";
import { layerStanding } from "../src/layer-standing.js";
import { watchWikiSeats } from "../src/wiki-seat-watch.js";

const hives: Hive[] = [], ports: MessagePort[] = [];
afterEach(async () => { for (const port of ports.splice(0)) port.close(); for (const hive of hives.splice(0)) await hive.close(); });
const open = async (seed: number): Promise<Hive> => {
  const hive = await Hive.open({ seed: async () => new Uint8Array(32).fill(seed), rest: { read: async () => null, swap: async () => {} } });
  hives.push(hive);
  return hive;
};
/** One face on one device: its circle, and the hive its vessel keeps. */
async function face(seed: number) {
  const [cold, device] = [await open(seed), await open(seed + 1)];
  await cold.meet(await device.card()); await device.meet(await cold.card());
  const circle = await cold.circleBorn(device.id);
  await device.hear(await cold.eventsFor(device.id));
  return { device, circle };
}
const OWN = privateDocUrl("the guest's own layer"), SHARED = privateDocUrl("the owner's layer");

test("the catalog names a shared layer first and the seat lands later, as news from a peer: the mounted wiki reads again on the hive's word alone", async () => {
  const owner = await face(0x11), guest = await face(0x21);
  await owner.device.meet(await guest.device.card()); await guest.device.meet(await owner.device.card());
  await owner.device.hear(await guest.device.eventsFor(guest.device.id));
  const lock = await owner.device.storeBorn(owner.circle);
  // The guest's island reaches its hive through the port, as a daemon island does.
  const { port1, port2 } = new MessageChannel(); ports.push(port1, port2);
  serveHive({ hive: guest.device, acts: null, backend: { locks: async () => [], holds: async () => false, news: async () => {}, handed: async () => {} } }, port1 as never, () => {});
  const door = await hiveOverPort(port2 as never);
  // The catalog entry lands first: it names the owner's layer and its lock, and no seat stands yet.
  const doc = emptyLarDoc() as LarDoc;
  const catalog = { doc: () => doc, change: async (fn: (d: LarDoc) => void) => { fn(doc); } };
  await nameWikiStore(catalog as never, "recipes", SHARED, "share-apply", { owner: owner.circle, locks: [lock] });
  const read = async () => {
    const { stands } = await layerStanding({ hive: async () => door, catalog: doc, own: () => OWN, begun: () => false }, "recipes");
    return { personalUrl: "automerge:p", draftUrl: "automerge:d", workingUrl: stands.url };
  };
  const posted: string[][] = [];
  const watch = watchWikiSeats({ read: () => read(), post: (slugs) => { posted.push([...slugs]); } });
  door.onSeatsMoved(() => watch.moved());
  expect((await watch.answer("recipes", read)).workingUrl, "no seat yet: the face stands in its own layer").toBe(OWN);
  await watch.settled();
  expect(posted).toEqual([]);
  // The seat lands at the owner's hive and reaches the guest's as news, straight into the vessel's hive: nobody tells the island.
  await owner.device.seat(lock, guest.circle, "edit");
  await guest.device.hear(await owner.device.eventsFor(guest.device.id));
  await expect.poll(() => posted).toEqual([["recipes"]]);
  expect((await read()).workingUrl).toBe(SHARED);
});

test("a port that closed tells nobody, and a hive that moved nothing says nothing", async () => {
  const one = await face(0x31);
  const { port1, port2 } = new MessageChannel(); ports.push(port1, port2);
  const stop = serveHive({ hive: one.device, acts: null, backend: { locks: async () => [], holds: async () => false, news: async () => {}, handed: async () => {} } }, port1 as never, () => {});
  const door = await hiveOverPort(port2 as never);
  let told = 0;
  const unhear = door.onSeatsMoved(() => { told++; });
  await door.power(await one.device.storeBorn(one.circle), door.id);   // the birth moved a key: one word
  await expect.poll(() => told).toBe(1);
  await door.power("00".repeat(32), door.id).catch(() => null);   // a read moves nothing
  unhear(); stop();
  await one.device.storeBorn(one.circle);
  await new Promise((r) => setTimeout(r, 20));
  expect(told).toBe(1);
});
