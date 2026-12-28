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
import { bagUri } from "@lararium/mesh/lar-uris";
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
