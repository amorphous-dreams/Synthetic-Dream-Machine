/** A wiki's share lands on real hives and real documents: the owner's own layer takes its guests, and each guest's catalog learns its name. */
import { hiveOverPort, serveHive } from "../src/hive-port.js";
import { SeatNeedsCard, unseatOnLocks } from "../src/share-seat.js";
import { afterEach, expect, test } from "vitest";
import { automergeSave } from "@lararium/mesh/automerge";
import { addressOfDocument, openRepo, parseAutomergeUrl, type DocHandle, type Repo } from "@lararium/mesh/automerge-repo";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { privateDocUrl } from "@lararium/mesh/layer-address";
import type { PieceRest } from "@lararium/mesh/piece-trade";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import { sharedWikiStores } from "@lararium/mesh/wiki-stores";
import { Hive } from "../src/hive.js";
import { HiveBackend } from "../src/hive-backend.js";
import { layerStanding } from "../src/layer-standing.js";
import { landSharedLayer, type SharedLayerGuest, type SharedLayerLanding } from "../src/share-layer.js";

const hives: Hive[] = [], repos: Repo[] = [];
afterEach(async () => { for (const repo of repos.splice(0)) await repo.shutdown(); for (const hive of hives.splice(0)) await hive.close(); });

const open = async (seed: number): Promise<Hive> => {
  let archive: Uint8Array | null = null;
  const hive = await Hive.open({ seed: async () => new Uint8Array(32).fill(seed), rest: { read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); } } });
  hives.push(hive);
  return hive;
};
/** One face on one device: a cold key's circle, the device seated in it, its home and its own catalog. */
async function face(seed: number) {
  const [cold, hive] = [await open(seed), await open(seed + 1)];
  await cold.meet(await hive.card()); await hive.meet(await cold.card());
  const circle = await cold.circleBorn(hive.id);
  await hive.hear(await cold.eventsFor(hive.id));
  const pieces = new Map<string, Map<string, Uint8Array>>(), at = (s: string) => pieces.get(s) ?? pieces.set(s, new Map()).get(s)!;
  const rest: PieceRest = { names: async (s) => [...at(s).keys()], read: async (s, n) => at(s).get(n) ?? null, write: async (s, n, p) => { at(s).set(n, Uint8Array.from(p)); }, drop: async (s) => { pieces.delete(s); } };
  const backend = new HiveBackend({ hive, circle, rest, folds: { read: async () => [], write: async () => {}, drop: async () => {} }, locks: { all: async () => [], add: async () => {} }, fault: (_where, error) => { throw error; } });
  const repo = openRepo({ backend }); repos.push(repo);
  const begun = new Set<string>();
  const door: SharedLayerLanding["owner"]["door"] = {
    id: hive.id, card: () => hive.card(), meet: (card) => hive.meet(card), eventsFor: (who) => hive.eventsFor(who), hear: (events) => hive.hear(events),
    seat: (on, who, power) => hive.seat(on, who, power), unseat: (on, who, keeping) => hive.unseat(on, who, keeping), seats: (on) => hive.seats(on),
    locks: (id) => backend.locks(addressOfDocument(id)), holds: (id) => backend.holds(addressOfDocument(id)), begins: async (id) => { begun.add(id); },
  };
  const catalog = await repo.create<LarDoc>(emptyLarDoc()) as DocHandle<LarDoc>;
  const own = (slug: string): string => privateDocUrl(`${circle}/${slug}`);
  /** The first word in this face's own layer of a wiki. */
  const write = async (slug: string, title: string): Promise<DocHandle<LarDoc>> => {
    const id = parseAutomergeUrl(own(slug) as never).documentId;
    const layer = await repo.find<LarDoc>(id).catch(() => repo.import<LarDoc>(automergeSave(pinnedDoc(emptyLarDoc() as never)), { docId: id }));
    await layer.change((d) => { d.tiddlers[title] = { tiddler: { title, text: "x" } } as never; });
    await repo.flush();
    return layer;
  };
  const stands = async (slug: string) => layerStanding({ catalog: catalog.doc(), own, hive: async () => ({ id: hive.id, power: (on, who) => hive.power(on, who), handed: (id, locks) => backend.handed(addressOfDocument(id), locks) }), begun: async (url) => backend.holds(addressOfDocument(parseAutomergeUrl(url as never).documentId)) }, slug);
  return { cold, hive, circle, door, catalog, own, write, stands, begun, pieces };
}
type Face = Awaited<ReturnType<typeof face>>;
const guest = (who: Face, access: "read" | "write"): SharedLayerGuest => ({ circle: who.circle, access, door: who.door, catalog: who.catalog });
const share = (owner: Face, guests: readonly SharedLayerGuest[], more: Partial<SharedLayerLanding> = {}) =>
  landSharedLayer({ slug: "recipes", handedAs: "recipes", url: owner.own("recipes"), owner: { circle: owner.circle, door: owner.door }, guests, ...more });

test("a share before the first word seats the guest on the lock that word then rests under; the guest stands in the layer and opens it", async () => {
  const owner = await face(0x21), reader = await face(0x31);
  expect((await reader.stands("recipes")).stands.owner).toBeNull();
  const landed = await share(owner, [guest(reader, "write")]);
  expect(landed).toMatchObject({ seated: [reader.circle], removed: [], demoted: [] });
  expect(landed.locks).toHaveLength(1);
  expect([...owner.begun], "the layer began in the owner's own home").toEqual([parseAutomergeUrl(owner.own("recipes") as never).documentId]);
  expect(await reader.stands("recipes")).toEqual({ stands: { url: owner.own("recipes"), owner: owner.circle, writes: true }, aside: [] });
  await owner.write("recipes", "Bread");
  // A seal may move the key, so its news travels ahead of the piece (the backend tells every linked peer).
  await reader.hive.hear(await owner.hive.eventsFor(reader.hive.id));
  const [piece] = [...owner.pieces.get(landed.locks[0]!)!.values()];
  expect(await reader.hive.open(landed.locks[0]!, piece!), "the guest's own device opens the owner's word").not.toBeNull();
  // A replay moves no seat and writes no second name.
  const names = JSON.stringify(reader.catalog.doc());
  expect(await share(owner, [guest(reader, "write")])).toMatchObject({ seated: [], removed: [], demoted: [] });
  expect(JSON.stringify(reader.catalog.doc())).toBe(names);
});

test("a writer turned reader keeps reading and loses the pen; an ended share ends the seat and takes the name out of the guest's catalog", async () => {
  const owner = await face(0x41), reader = await face(0x51);
  await share(owner, [guest(reader, "write")]);
  expect(await share(owner, [guest(reader, "read")])).toMatchObject({ seated: [], removed: [], demoted: [reader.circle] });
  expect((await reader.stands("recipes")).stands).toMatchObject({ owner: owner.circle, writes: false });
  const ended = await share(owner, [], { ends: "all", catalogOf: async (circle) => (circle === reader.circle ? reader.catalog : null) });
  expect(ended).toMatchObject({ seated: [], removed: [reader.circle], demoted: [] });
  await reader.hive.hear(await owner.hive.eventsFor(reader.hive.id));
  expect(sharedWikiStores(reader.catalog.doc(), "recipes").size).toBe(0);
  expect((await reader.stands("recipes")).stands.owner, "the guest stands in its own layer again").toBeNull();
  expect(await owner.hive.power(ended.locks[0]!, owner.hive.id), "the owner keeps its own seat").toBe("edit");
});

test("with no hand behind it, a new seat on a layer that holds words refuses and moves nothing; a layer nobody wrote yet takes the seat", async () => {
  const owner = await face(0x61), reader = await face(0x71);
  await owner.write("recipes", "Bread");
  const names = JSON.stringify(reader.catalog.doc());
  await expect(share(owner, [guest(reader, "read")], { handless: "`lares wiki share recipes`" })).rejects.toThrow(/^seat-needs-a-hand: .*lares wiki share recipes/);
  expect(JSON.stringify(reader.catalog.doc()), "a refused landing names nothing").toBe(names);
  expect((await reader.stands("recipes")).stands.owner).toBeNull();
  const fresh = await landSharedLayer({ slug: "garden", handedAs: "garden", url: owner.own("garden"), owner: { circle: owner.circle, door: owner.door }, guests: [guest(reader, "read")], handless: "`lares wiki share garden`" });
  expect(fresh.seated).toEqual([reader.circle]);
  // A person's hand gives the seat on the standing layer.
  expect((await share(owner, [guest(reader, "read")])).seated).toEqual([reader.circle]);
});

test("two faces share one name with each other and neither answers for the other: each stands in its own words", async () => {
  const one = await face(0x81), two = await face(0x91);
  await one.write("recipes", "Bread"); await two.write("recipes", "Soup");
  await share(one, [guest(two, "write")]); await share(two, [guest(one, "write")]);
  const [a, b] = [await one.stands("recipes"), await two.stands("recipes")];
  expect([a.stands.owner, b.stands.owner], "a face's own words never hide behind a share").toEqual([null, null]);
  expect([a.aside.map((l) => l.owner), b.aside.map((l) => l.owner)], "and the share shows beside them").toEqual([[two.circle], [one.circle]]);
});

test("a circle named with its 0x prefix reads as the same circle: the share seats the guest and leaves the owner's own seat alone", async () => {
  const owner = await face(0x61), reader = await face(0x71);
  const landed = await landSharedLayer({ slug: "recipes", handedAs: "recipes", url: owner.own("recipes"), owner: { circle: `0x${owner.circle}`, door: owner.door }, guests: [{ ...guest(reader, "read"), circle: `0x${reader.circle}` }] });
  expect(landed).toMatchObject({ seated: [reader.circle], removed: [], demoted: [] });
  expect((await share(owner, [guest(reader, "read")])).seated).toEqual([]);
});

/** A second device of a face, seated in its circle, reading the same lock. Its own share list starts blank. */
async function besides(owner: Face, seed: number): Promise<{ hive: Hive; door: Face["door"] }> {
  const hive = await open(seed);
  await hive.meet(await owner.hive.card()); await owner.hive.meet(await hive.card());
  await owner.hive.seat(owner.circle, hive.id, "edit");
  await hive.hear(await owner.hive.eventsFor(hive.id));
  return { hive, door: { ...owner.door, id: hive.id, card: () => hive.card(), meet: (card) => hive.meet(card), eventsFor: (who) => hive.eventsFor(who), hear: (events) => hive.hear(events),
    seat: (on, who, power) => hive.seat(on, who, power), unseat: (on, who, keeping) => hive.unseat(on, who, keeping), seats: (on) => hive.seats(on) } };
}

test("the desktop shares with a reader, and the laptop whose list never heard of them lands its own and leaves them be", async () => {
  const desktop = await face(0x41), ben = await face(0x51);
  await desktop.write("recipes", "soup");
  const { locks } = await share(desktop, [guest(ben, "read")]);
  const laptop = await besides(desktop, 0x61);
  expect(await laptop.hive.seats(locks[0]!), "the lock tells the laptop who reads").toSatisfy((seats: Map<string, unknown>) => seats.has(ben.circle.replace(/^0x/, "")));
  const landed = await landSharedLayer({ slug: "recipes", handedAs: "recipes", url: desktop.own("recipes"), owner: { circle: desktop.circle, door: laptop.door }, guests: [] });
  expect(landed).toMatchObject({ removed: [], beside: [ben.circle.replace(/^0x/, "")] });
});

test("two devices each seat one guest: one device's ending refuses by name, for the guest reads on", async () => {
  const desktop = await face(0x41), ben = await face(0x51);
  await desktop.write("recipes", "soup");
  const { locks } = await share(desktop, []), lock = locks[0]!, laptop = await besides(desktop, 0x61);
  await laptop.hive.hear(await desktop.hive.eventsFor(laptop.hive.id));
  await laptop.hive.meet(await ben.hive.card()); await ben.hive.meet(await laptop.hive.card()); await laptop.hive.hear(await ben.hive.eventsFor(ben.hive.id));
  const who = ben.circle.replace(/^0x/, "");
  await laptop.hive.seat(lock, who, "read"); await share(desktop, [guest(ben, "read")]);
  await desktop.hive.hear(await laptop.hive.eventsFor(desktop.hive.id));
  const landed = await share(desktop, [], { ends: [who] });
  expect([landed.removed, [...landed.held]]).toEqual([[], [[who, [lock]]]]);
  expect((await desktop.hive.seats(lock)).has(who)).toBe(true);
});

test("a device that gave a guest no seat learns across its vessel's port that the seat answers to the card", async () => {
  const desktop = await face(0x41), ben = await face(0x51), who = ben.circle.replace(/^0x/, "");
  const { locks } = await share(desktop, [guest(ben, "read")]), laptop = await besides(desktop, 0x61), { port1, port2 } = new MessageChannel();
  const stop = serveHive({ hive: laptop.hive, acts: null, backend: { news: async () => {} } } as unknown as Parameters<typeof serveHive>[0], port1 as never, () => {});
  const over = await hiveOverPort(port2 as never);
  expect((await over.seats(locks[0]!)).has(who)).toBe(true);
  await expect(unseatOnLocks(over, [locks[0]!], who)).rejects.toBeInstanceOf(SeatNeedsCard);
  stop(); port1.close(); port2.close();
});

test("two devices each let one guest in: once both said the same line, in either order, the guest leaves with no card", async () => {
  for (const first of ["desktop", "laptop"] as const) {
    const desktop = await face(0x41), ben = await face(0x51), who = ben.circle.replace(/^0x/, "");
    await desktop.write("recipes", "soup");
    const { locks } = await share(desktop, []), lock = locks[0]!, laptop = await besides(desktop, 0x61);
    await laptop.hive.hear(await desktop.hive.eventsFor(laptop.hive.id));
    await laptop.hive.meet(await ben.hive.card()); await ben.hive.meet(await laptop.hive.card()); await laptop.hive.hear(await ben.hive.eventsFor(ben.hive.id));
    await laptop.hive.seat(lock, who, "read"); await share(desktop, [guest(ben, "read")]);
    const link = async (): Promise<void> => { await desktop.hive.hear(await laptop.hive.eventsFor(desktop.hive.id)); await laptop.hive.hear(await desktop.hive.eventsFor(laptop.hive.id)); };
    await link();
    const says = { desktop: () => share(desktop, [], { ends: [who] }), laptop: () => landSharedLayer({ slug: "recipes", handedAs: "recipes", url: desktop.own("recipes"), owner: { circle: desktop.circle, door: laptop.door }, guests: [], ends: [who] }) };
    expect([...(await says[first]()).held.keys()], `${first} first`).toEqual([who]); await link();
    expect((await says[first === "desktop" ? "laptop" : "desktop"]()).held.size).toBe(0); await link();
    expect([(await desktop.hive.seats(lock)).has(who), (await laptop.hive.seats(lock)).has(who)]).toEqual([false, false]);
  }
});

test("before a lost laptop goes, the desktop vouches for the guest its own share names: that one stays and the desktop alone can end them; the laptop's other guest leaves", async () => {
  const desktop = await face(0x41), kai = await face(0x51), ben = await face(0x71);
  await desktop.write("recipes", "soup");
  const { locks } = await share(desktop, []), lock = locks[0]!, laptop = await besides(desktop, 0x61), bare = (one: Face): string => one.circle.replace(/^0x/, "");
  for (const one of [kai, ben]) {
    await laptop.hive.meet(await one.hive.card()); await one.hive.meet(await laptop.hive.card()); await laptop.hive.hear(await one.hive.eventsFor(one.hive.id));
    await laptop.hive.seat(lock, bare(one), "read");
  }
  await desktop.hive.hear(await laptop.hive.eventsFor(desktop.hive.id));
  const landed = await share(desktop, [guest(kai, "read")], { vouch: true });
  expect(landed).toMatchObject({ seated: [], demoted: [], beside: [bare(ben)] });
  await desktop.cold.meet(await laptop.hive.card()); await desktop.cold.hear(await desktop.hive.eventsFor(desktop.cold.id));
  await desktop.cold.unseat(desktop.circle, laptop.hive.id, [desktop.hive.id]);
  await desktop.hive.hear(await desktop.cold.eventsFor(desktop.hive.id));
  const stays = async (one: Face): Promise<boolean> => (await desktop.hive.seats(lock)).has(bare(one));
  expect([await stays(kai), await stays(ben)]).toEqual([true, false]);
  await share(desktop, [], { ends: [bare(kai)] }); expect(await stays(kai)).toBe(false);
});
