/** A face's Keyhive events at its island's rest: a start replays only the landings its archive leaves out, and no stop loses one. */
import { expect, test, vi } from "vitest";
import { memorySealedStoreRest, type SealedStoreRest } from "@lararium/mesh/sealed-store-rest";
import { readVeilRest, restVeilArchive, veilEventLandings } from "@lararium/mesh/veil-rest";
import type { EventRecord } from "../src/event-store.js";
import { InMemoryEventStore } from "../src/event-store.js";
import { KeyhiveProvider } from "../src/keyhive-provider.js";
import { RestedEventStore, type HomeEvents } from "../src/rested-event-store.js";

const seed = new Uint8Array(32).fill(7), face = "group-a";
const event = (n: number, more: Partial<EventRecord> = {}): EventRecord => ({ hash: "", variant: "DELEGATED", bytes: new Uint8Array([n, n]), ...more });
const read = (records: readonly EventRecord[]): number[] => records.map((r) => r.bytes[0]!).sort((a, b) => a - b);
const storeAt = (rest: SealedStoreRest, taken: Iterable<string> = [], home?: HomeEvents): RestedEventStore => new RestedEventStore({ rest, seed, face, taken, ...(home ? { home } : {}) });

test("events that fire together rest as one landing, and an event at rest writes nothing", async () => {
  const rest = memorySealedStoreRest(), store = storeAt(rest);
  await Promise.all([1, 2, 3].map((n) => store.put(event(n))));
  expect(await veilEventLandings(rest, face)).toHaveLength(1);
  await storeAt(rest).put(event(2), event(4));
  expect(await veilEventLandings(rest, face)).toHaveLength(2);
  await storeAt(rest).put(event(1), event(4));
  expect(await veilEventLandings(rest, face)).toHaveLength(2);
  expect(read(await storeAt(rest).list())).toEqual([1, 2, 3, 4]);
  expect(await new RestedEventStore({ rest, seed, face: "group-b" }).list(), "another face reads none").toEqual([]);
});

test("RED: two writers of one face, neither knowing the other, lose no event, and neither's archive names the other's", async () => {
  const rest = memorySealedStoreRest(), one = storeAt(rest), two = storeAt(rest);
  await Promise.all([one.put(event(1)), two.put(event(2))]);
  expect(read(await storeAt(rest, one.taken()).list())).toEqual([2]);
  expect(read(await storeAt(rest, two.taken()).list())).toEqual([1]);
});

test("RED: a put whose rest fails says so, names nothing as taken, and the next put lands", async () => {
  const rest = memorySealedStoreRest(); let fails = true;
  const store = storeAt({ ...rest, put: async (kind, name, bytes) => { if (fails) throw new Error("disk full"); await rest.put(kind, name, bytes); }, get: rest.get.bind(rest), list: rest.list.bind(rest) });
  await expect(store.put(event(1))).rejects.toThrow("disk full");
  expect(store.taken()).toEqual([]);
  fails = false;
  await store.put(event(1));
  expect(read(await storeAt(rest).list())).toEqual([1]);
});

test("a torn event leaves its landing: the rest of it stops replaying, the torn one is offered at each start, and nothing grows", async () => {
  const rest = memorySealedStoreRest();
  await storeAt(rest).put(event(1), event(2), event(3));
  let taken: readonly string[] = [];
  for (const expected of [[1, 2, 3], [2], [2]]) {
    const store = storeAt(rest, taken);
    expect(read(await store.list())).toEqual(expected);
    await store.tookList([event(2).bytes]);
    taken = store.taken();
  }
  expect(await veilEventLandings(rest, face)).toHaveLength(2);
  await storeAt(rest).put(event(9, { unread: true }));
  expect(read(await storeAt(rest, taken).list())).toEqual([2, 9]);
});

test("the secret home's events come to the rest once for each set of names", async () => {
  const rest = memorySealedStoreRest(), standing = [event(1), event(2)];
  const list = vi.fn(async () => standing), home: HomeEvents = { names: async () => standing.map((_, i) => `n${i}`), list };
  const first = storeAt(rest, [], home);
  expect(read(await first.list())).toEqual([1, 2]);
  await first.tookList([]);
  expect(await storeAt(rest, first.taken(), home).list()).toEqual([]);
  expect(list).toHaveBeenCalledTimes(1);
  standing.push(event(3));
  expect(read(await storeAt(rest, first.taken(), home).list())).toEqual([3]);
  // A put before any read brings them too, and claims none of them for its hive.
  const other = memorySealedStoreRest(), writer = storeAt(other, [], home);
  await writer.put(event(8));
  expect(read(await storeAt(other, writer.taken(), home).list())).toEqual([1, 2, 3]);
});

test("a sibling's landings cross once, and cross again only while no archive names them", async () => {
  const rest = memorySealedStoreRest(), sibling = new RestedEventStore({ rest, seed, face: "group-b" }), worn = storeAt(rest);
  await sibling.put(event(1), event(2));
  const crossing = await sibling.beyond(worn);
  expect(crossing.owed).toHaveLength(2);
  expect((await sibling.beyond(worn)).owed).toHaveLength(2);
  crossing.took();
  expect((await sibling.beyond(worn)).owed).toHaveLength(0);
  expect((await sibling.beyond(storeAt(rest, worn.taken()))).owed).toHaveLength(0);
});

test("a real hive: a removal landed after the archive stands at the next start, a start with nothing new replays nothing, and a lost archive rebuilds", async () => {
  const rest = memorySealedStoreRest(), BAG = "lar:///ha.ka.ba/bags/one";
  let replayed = 0;
  const light = async (lost = false) => {
    const veil = await readVeilRest(rest, seed, face), stands = veil.state === "opens" && !lost ? veil : null;
    const store = storeAt(rest, stands?.taken), hive = new KeyhiveProvider();
    await hive.init({ seed, eventStore: store, ...(stands ? { archiveBytes: stands.archive } : {}) });
    replayed = (await hive.hydrateFromEventStore()).ingested;
    return { hive, sealArchive: async () => { await hive.settleEvents(); const took = store.taken(); await restVeilArchive(rest, seed, face, await hive.exportArchive(), null, undefined, took); } };
  };
  const guest = new KeyhiveProvider(); await guest.init({ seed: new Uint8Array(32).fill(9), eventStore: new InMemoryEventStore() });
  const first = await light();
  const { id } = await first.hive.receiveContactCard(await guest.contactCard());
  const { docId } = await first.hive.registerBag(BAG);
  const { delegationId } = await first.hive.delegate({ audience: id, bagUrl: BAG, access: "read" });
  const ask = async (hive: KeyhiveProvider) => { hive.adoptBag(BAG, docId); return (await hive.verify({ presenter: id, bagUrl: BAG, access: "read" } as never)).ok; };
  await first.sealArchive();
  expect(await ask(first.hive)).toBe(true);
  await first.hive.revoke(delegationId);
  await first.hive.settleEvents(); await first.hive.dispose();   // the stop comes before any archive names the removal

  const second = await light();
  expect(replayed).toBeGreaterThan(0);
  expect(await ask(second.hive), "the removal stands").toBe(false);
  await second.sealArchive(); await second.hive.dispose();

  const third = await light();
  expect(replayed).toBe(0);
  expect(await ask(third.hive)).toBe(false);
  await third.hive.dispose();
  const rebuilt = await light(true);
  expect(replayed).toBeGreaterThan(0);
  expect(await ask(rebuilt.hive), "from the seed and every landing").toBe(false);
  await Promise.all([rebuilt.hive.dispose(), guest.dispose()]);
});
