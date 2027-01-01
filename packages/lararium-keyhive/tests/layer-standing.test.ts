/** Where a face stands in a wiki: its own computed layer, or a layer another face shared and the hive seats it on. */
import { afterEach, expect, test } from "vitest";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { layerDocUrl, wikiAddressKey } from "@lararium/mesh/layer-address";
import { nameWikiStore } from "@lararium/mesh/wiki-stores";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { Hive } from "../src/hive.js";
import { landLayerSeats } from "../src/layer-seats.js";
import { layerStanding } from "../src/layer-standing.js";
import { handedEntry } from "../src/share-apply.js";
import { handedSlugOf } from "@lararium/mesh/handed-wiki";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { landRecords, storedLarRecord, storedRecord } from "@lararium/mesh/stored-record";
import { plainRecordOrNull } from "@lararium/mesh/stored-value";

const hives: Hive[] = [];
afterEach(async () => { for (const hive of hives.splice(0)) await hive.close(); });
async function face(seed: number): Promise<{ device: Hive; circle: string }> {
  const open = async (n: number): Promise<Hive> => {
    const hive = await Hive.open({ seed: async () => new Uint8Array(32).fill(n), rest: { read: async () => null, swap: async () => {} } });
    hives.push(hive); return hive;
  };
  const [cold, device] = [await open(seed), await open(seed + 1)];
  await cold.meet(await device.card()); await device.meet(await cold.card());
  const circle = await cold.circleBorn(device.id);
  await device.hear(await cold.eventsFor(device.id));
  return { device, circle };
}
/** A face's hive as `layerStanding` asks it; the home hears of locks elsewhere. */
const doorTo = (hive: Hive) => ({ id: hive.id, power: (on: string, who: string) => hive.power(on, who), handed: async () => {} });
const layerOf = (name: number): string => layerDocUrl(wikiAddressKey(new Uint8Array(32).fill(name), "recipes"), "working");

test("a face stands in its own layer with nothing founded; a share stands in only once the hive seats it, and never over the face's own words", async () => {
  const owner = await face(0x41), guest = await face(0x51), second = await face(0x61);
  for (const giver of [owner, second]) {
    await guest.device.meet(await giver.device.card()); await giver.device.meet(await guest.device.card());
    await giver.device.hear(await guest.device.eventsFor(guest.device.id));
  }
  const repo = openRepo({ backend: new MemoryBackend() });
  const catalog = await repo.create<LarDoc>(emptyLarDoc());
  const locks = new Map<string, readonly string[]>(), mine = { url: layerOf(5), owner: null, writes: true };
  let words = false;
  const handed: [string, string[]][] = [];
  const stands = () => layerStanding({ hive: async () => ({ id: guest.device.id, power: (on, who) => guest.device.power(on, who), handed: async (id, locks) => { handed.push([id, [...locks]]); } }), catalog: catalog.doc(), own: () => mine.url, begun: () => words }, "recipes");
  expect(await stands()).toEqual({ stands: mine, aside: [] });

  const share = async (giver: typeof owner, name: number, access: "read" | "write"): Promise<void> => {
    const url = layerOf(name), lock = locks.get(documentIdOfUrl(url)!)?.[0] ?? await giver.device.storeBorn(giver.circle);
    locks.set(documentIdOfUrl(url)!, [lock]);
    await nameWikiStore(catalog, "recipes", url, "test", { owner: giver.circle, locks: [lock] });
    if (name === 6 && access === "read") expect((await stands()).stands, "a name in the catalog seats nobody").toEqual(mine);
    if (name === 6 && access === "read") expect(handed, "and the home trusts the named lock before any seat lands, so a late seat opens it").toEqual([[documentIdOfUrl(url)!, [lock]]]);
    await landLayerSeats(giver.device, { slug: "recipes", stores: [lock], keeps: [giver.circle], members: [{ circle: guest.circle, access }] });
    await guest.device.hear(await giver.device.eventsFor(guest.device.id));
  };
  await share(owner, 6, "read");
  expect(await stands()).toEqual({ stands: { url: layerOf(6), owner: owner.circle, writes: false }, aside: [] });
  await share(owner, 6, "write");
  expect((await stands()).stands.writes).toBe(true);
  words = true;
  expect(await stands()).toEqual({ stands: mine, aside: [{ url: layerOf(6), owner: owner.circle, writes: true }] });
  words = false;
  // A wiki the guest made itself keeps its own layer while that layer stands empty, so its first word never lands in the owner's.
  const BAG = bagUri("recipes");
  await landRecords(catalog, { [BAG]: storedLarRecord(BAG, { text: "automerge:mine", kind: "registry" }, "test") as never });
  expect((await stands()).stands, "the guest's own wiki of that word").toEqual(mine);
  await landRecords(catalog, { [BAG]: storedRecord(handedEntry(plainRecordOrNull(storedLarRecord(BAG, { text: "automerge:theirs", kind: "registry" }, "test") as never)!)) as never });
  expect((await stands()).stands.owner, "CONTROL: a wiki that came by the share stands on the owner's layer").toBe(owner.circle);
  await share(second, 7, "read");
  await expect(stands()).rejects.toMatchObject({ reason: "working-layer-two-realms" });
  await repo.shutdown();
});

test("RED: a wiki another person handed over never opens empty before its seat lands; it says it has not arrived, and opens once it has", async () => {
  const owner = await face(0x71), guest = await face(0x81);
  await guest.device.meet(await owner.device.card()); await owner.device.meet(await guest.device.card());
  await owner.device.hear(await guest.device.eventsFor(guest.device.id));
  const catalog = await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc()), lock = await owner.device.storeBorn(owner.circle);
  const maker = "3c".repeat(32), slug = handedSlugOf(maker, "garden"), own = layerOf(5), url = layerOf(6), mine = { url: own, owner: null, writes: true };
  let words = false;
  const stands = (of = slug) => layerStanding({ hive: async () => doorTo(guest.device), catalog: catalog.doc(), own: () => own, begun: () => words }, of);
  const entry = storedRecord(handedEntry(plainRecordOrNull(storedLarRecord(bagUri(slug), { text: "automerge:theirs", kind: "registry" }, "test") as never)!, [lock], maker, "garden")) as never;
  await landRecords(catalog, { [bagUri(slug)]: entry, [recipeUri("catalog", slug)]: entry });
  await nameWikiStore(catalog, slug, url, "test", { owner: owner.circle, locks: [lock] });
  await expect(stands(), "the catalog names Ana's garden and no seat stands yet").rejects.toMatchObject({ reason: "not-here-yet" });
  // CONTROL: a house wiki somebody shared stays the face's own room, seat or no seat.
  await nameWikiStore(catalog, "lararium", url, "test", { owner: owner.circle, locks: [lock] });
  expect((await stands("lararium")).stands).toEqual(mine);
  // CONTROL: words already saved under it still open.
  words = true;
  expect((await stands()).stands).toEqual(mine);
  words = false;
  await owner.device.seat(lock, guest.circle, "read");
  await guest.device.hear(await owner.device.eventsFor(guest.device.id));
  expect((await stands()).stands).toEqual({ url, owner: owner.circle, writes: false });
});

test("a wiki whose share ended opens on the guest's own layer, whatever the catalog still names", async () => {
  const guest = await face(0x91), stranger = await face(0xa1), maker = "3c".repeat(32), slug = handedSlugOf(maker, "garden"), own = layerOf(5);
  const catalog = await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc()), lock = await stranger.device.storeBorn(stranger.circle);
  const entry = handedEntry(plainRecordOrNull(storedLarRecord(bagUri(slug), { text: "automerge:theirs", kind: "registry" }, "test") as never)!, [lock], maker, "garden");
  const ended = storedRecord({ ...entry, meta: { ...entry.meta, shareEnded: "yes" } } as never) as never;
  await landRecords(catalog, { [bagUri(slug)]: ended, [recipeUri("catalog", slug)]: ended });
  await nameWikiStore(catalog, slug, layerOf(6), "test", { owner: stranger.circle, locks: [lock] });
  expect((await layerStanding({ hive: async () => doorTo(guest.device), catalog: catalog.doc(), own: () => own, begun: () => false }, slug)).stands).toMatchObject({ url: own, owner: null, ended: true });
});

test("RED: a shared wiki whose seat went to another circle of this person says whom to ask; one handed to this circle says it still travels", async () => {
  const owner = await face(0xb1), guest = await face(0xc1), older = await face(0xd1), maker = "3c".repeat(32), slug = handedSlugOf(maker, "garden"), own = layerOf(5), url = layerOf(6);
  await guest.device.meet(await owner.device.card()); await owner.device.meet(await guest.device.card());
  await owner.device.hear(await guest.device.eventsFor(guest.device.id));
  const lock = await owner.device.storeBorn(owner.circle);
  const says = async (to: string | undefined, circle: string | null = guest.circle, door = doorTo(guest.device)): Promise<string> => {
    const catalog = await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc());
    const entry = storedRecord(handedEntry(plainRecordOrNull(storedLarRecord(bagUri(slug), { text: "automerge:theirs", kind: "registry" }, "test") as never)!, [lock], maker, "garden", false, "Ana", [], to)) as never;
    await landRecords(catalog, { [bagUri(slug)]: entry, [recipeUri("catalog", slug)]: entry });
    await nameWikiStore(catalog, slug, url, "test", { owner: owner.circle, locks: [lock] });
    return layerStanding({ hive: async () => door, circle: circle ?? undefined, catalog: catalog.doc(), own: () => own, begun: () => false }, slug)
      .then(({ stands }) => (stands.owner === null ? "own" : "theirs"), (error: unknown) => { expect(error).toMatchObject({ reason: "not-here-yet" }); return (error as Error).message; });
  };
  expect(await says(older.circle)).toMatch(/Ask its maker to share it again/);
  expect(await says(guest.circle), "the seat still travels to this circle").toMatch(/opens once a device that carries it links/);
  expect(await says(undefined), "an entry that names no circle blames nobody").toMatch(/opens once a device that carries it links/);
  // A device fresh from its join has heard nothing yet, its own circle included: the entry names the circle it wears, so nobody gets bothered.
  const fresh = await face(0xe1);
  expect(await fresh.device.power(guest.circle, fresh.device.id), "CONTROL: that hive knows nothing of the circle").toBeNull();
  expect(await says(guest.circle, guest.circle, doorTo(fresh.device))).toMatch(/opens once a device that carries it links/);
  expect(await says(`0x${guest.circle.toUpperCase()}`), "one circle in two spellings").toMatch(/opens once a device that carries it links/);
  expect(await says(older.circle, null), "a vessel that names no circle blames nobody").toMatch(/opens once a device that carries it links/);
  // CONTROL: once the maker shares it again the seat speaks, whatever circle the entry still names.
  await owner.device.seat(lock, guest.circle, "read"); await guest.device.hear(await owner.device.eventsFor(guest.device.id));
  expect(await says(older.circle)).toBe("theirs");
});
