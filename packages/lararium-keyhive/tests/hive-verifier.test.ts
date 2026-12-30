/** Whether a lit face may read or write a bag, answered from its own books and its own hive, on real hives. */
import { afterEach, expect, test } from "vitest";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { bagUri } from "@lararium/mesh/lar-uris";
import { REALM_BAG_DOMAIN } from "@lararium/mesh/domains";
import { REALM_ID_TIDDLER, realmBookHeld, realmDocPointer, realmDocUrl, realmPacePointer, realmStandingPointer, realmStewardPointer } from "@lararium/mesh/realm-bag";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { LARARIUM_BAG, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { Hive } from "../src/hive.js";
import { hiveVerifier, type VerifiedFace } from "../src/hive-verifier.js";
import type { HeldLayer } from "../src/layer-standing.js";

const hives: Hive[] = [];
afterEach(async () => { for (const hive of hives.splice(0)) await hive.close(); });
const open = async (seed: number): Promise<Hive> => {
  const hive = await Hive.open({ seed: async () => new Uint8Array(32).fill(seed), rest: { read: async () => null, swap: async () => {} } });
  hives.push(hive);
  return hive;
};
async function face(seed: number) {
  const [cold, device] = [await open(seed), await open(seed + 1)];
  await cold.meet(await device.card()); await device.meet(await cold.card());
  const circle = await cold.circleBorn(device.id);
  await device.hear(await cold.eventsFor(device.id));
  return { device, circle, catalog: emptyLarDoc() as LarDoc, own: new Set<string>() };
}
type Face = Awaited<ReturnType<typeof face>>;
const NOTES = bagUri("notes"), URL = "automerge:2k5mPHFyYQLTWa4nUpdPbzgXxLwR";
/** A share hands a bag's entry over: the grantee's catalog names the owner's document, the hand-over's stamp and its locks. */
const handOver = (to: Face, locks: readonly string[]): void => {
  const entry = storedLarRecord(NOTES, { text: URL, kind: "registry" }, "test") as unknown as { meta?: Record<string, unknown> };
  entry.meta = { ...(entry.meta ?? {}), shareHanded: "stamp", shareLocks: locks.join(" ") };
  to.catalog.tiddlers[NOTES] = entry as never;
};
const said: [string, readonly string[]][] = [];
const verifierOver = (lit: Record<string, Face & { working?: VerifiedFace["working"]; laid?: VerifiedFace["laid"]; realm?: VerifiedFace["realm"] }>) => hiveVerifier({
  face: async (presenter) => {
    const one = lit[presenter];
    if (!one) return { refused: `hive-unreached: face ${presenter} stands shut on this island` };
    return { door: async () => ({ id: one.device.id, power: (lock, who) => one.device.power(lock, who), handed: async (id, locks) => { said.push([id, locks]); } }), catalog: async () => one.catalog, owns: (bag) => one.own.has(bag), ...(one.working ? { working: one.working } : {}), ...(one.laid ? { laid: one.laid } : {}), ...(one.realm ? { realm: one.realm } : {}) };
  },
});

test("a face writes the bags its own books name; a face that stands shut has no door; nobody answers for a bag no book names", async () => {
  const owner = await face(0x11);
  owner.own.add(NOTES);
  const verifier = verifierOver({ owner });
  expect(await verifier.verify({ presenter: "owner", bagUrl: NOTES, access: "edit" })).toEqual({ ok: true, reason: "own" });
  expect((await verifier.verify({ presenter: "stranger", bagUrl: NOTES, access: "read" })).reason).toMatch(/^hive-unreached: /);
  expect((await verifier.verify({ presenter: "owner", bagUrl: bagUri("elsewhere"), access: "read" })).reason).toMatch(/^bag-unnamed: /);
  owner.catalog.tiddlers[bagUri("elsewhere")] = storedLarRecord(bagUri("elsewhere"), { text: URL, kind: "registry" }, "test") as never;
  expect((await verifier.verify({ presenter: "owner", bagUrl: bagUri("elsewhere"), access: "edit" })).ok, "a bag the face's own catalog minted").toBe(true);
});

test("a bag another face handed over answers from the hive: a reader reads and holds no pen, a writer writes, and an ended seat answers no, even where the vessel's list still names the bag", async () => {
  const owner = await face(0x21), guest = await face(0x31);
  await owner.device.meet(await guest.device.card()); await guest.device.meet(await owner.device.card());
  await owner.device.hear(await guest.device.eventsFor(guest.device.id));
  const lock = await owner.device.storeBorn(owner.circle);
  const hears = async (): Promise<void> => { await guest.device.hear(await owner.device.eventsFor(guest.device.id)); };
  guest.own.add(NOTES);   // the vessel's list names every bag the catalog names, a handed one too
  handOver(guest, [lock]);
  const verifier = verifierOver({ guest }), ask = (access: "read" | "edit") => verifier.verify({ presenter: "guest", bagUrl: NOTES, access });
  expect((await ask("read")).reason, "a name in the catalog seats nobody").toMatch(/^no-seat: /);
  expect(said.at(-1), "the home hears which locks the entry names, seated yet or not").toEqual(["2k5mPHFyYQLTWa4nUpdPbzgXxLwR", [lock]]);
  await owner.device.seat(lock, guest.circle, "read"); await hears();
  expect(await ask("read")).toEqual({ ok: true, reason: "seated" });
  expect((await ask("edit")).reason).toMatch(/^read-only-seat: /);
  await owner.device.unseat(lock, guest.circle, []); await owner.device.seat(lock, guest.circle, "edit"); await hears();
  expect(await ask("edit")).toEqual({ ok: true, reason: "seated" });
  await owner.device.unseat(lock, guest.circle, []); await hears();
  expect((await ask("read")).ok).toBe(false);
});

test("a book a realm shares answers from the realm's list: a member reads, a keeper it names writes, and house canon, a stranger's word and one's own bag never answer there", async () => {
  const one = await face(0x51), realm = "nexus-ford", BOOK = bagUri("ford"), mine = "aa".repeat(32), hers = "bb".repeat(32);
  const lands = (key: string, text: string): void => { one.catalog.tiddlers[key] = storedLarRecord(key, { text }, "test") as never; };
  const shared = (keptBy: readonly string[], bag = BOOK, expiry?: number): void => lands(realmStandingPointer(realm), JSON.stringify([{ kind: REALM_BAG_DOMAIN, realmId: realm, bagUri: bag, docUrl: URL, keptBy, readTier: "contract", signatures: [], ...(expiry === undefined ? {} : { expiry }) }]));
  lands(realmDocPointer(realm), realmDocUrl(realm)); shared([hers]);
  const verifier = verifierOver({ one: { ...one, realm: async (bag) => realmBookHeld(one.catalog, bag) }, beside: one });
  const ask = (access: "read" | "edit", bag = BOOK, presenter = "one") => verifier.verify({ presenter, bagUrl: bag, access });
  expect(await ask("read")).toEqual({ ok: true, reason: "realm-book" });
  expect((await ask("edit")).reason, "no steward of this vessel stands there").toMatch(/^read-only-seat: /);
  lands(realmStewardPointer(realm), mine);
  expect((await ask("edit")).reason, "an ask no keeper answered gives no pen").toMatch(/^read-only-seat: /);
  shared([hers, mine]);
  expect(await ask("edit")).toEqual({ ok: true, reason: "realm-book" });
  shared([hers, mine], BOOK, 12); lands(realmPacePointer(realm), "12");
  expect(await ask("edit"), "the lease stands through its last roll").toEqual({ ok: true, reason: "realm-book" });
  lands(realmPacePointer(realm), "13");
  expect((await ask("edit")).reason, "the lease ran out").toMatch(/^read-only-seat: /);
  expect(await ask("read"), "an expired book reads on").toEqual({ ok: true, reason: "realm-book" });
  expect((await ask("edit", BOOK, "beside")).reason, "the list speaks for the face it names alone").toMatch(/^bag-unnamed: /);
  expect((await ask("read", bagUri("elsewhere"))).reason).toMatch(/^bag-unnamed: /);
  shared([hers, mine], LARARIUM_BAG); lands(REALM_ID_TIDDLER, realm);
  expect(realmBookHeld(one.catalog, LARARIUM_BAG), "CONTROL: the realm's list names house canon").toEqual({ writes: true });
  expect((await ask("edit", LARARIUM_BAG)).ok).toBe(false);
});

test("a wiki's working layer answers by where the face stands: its own layer writes, a shared one by its seat; a wiki this island never laid asks for a mount first", async () => {
  const one = await face(0x41);
  let layer: HeldLayer = { url: URL, owner: null, writes: true };
  const laid = new Set<string>();
  const verifier = verifierOver({ one: { ...one, working: async () => layer, laid: (slug) => laid.has(slug) } });
  const working = wikiSlotUri("recipes", "working"), ask = (bagUrl: string, access: "read" | "edit") => verifier.verify({ presenter: "one", bagUrl, access });
  expect(await ask(working, "edit")).toMatchObject({ ok: false, kind: "layers-unlaid", bagUrl: working });
  laid.add("recipes");
  expect(await ask(working, "edit")).toEqual({ ok: true, reason: "own-layer" });
  layer = { url: URL, owner: "another circle", writes: false };
  expect(await ask(working, "read")).toEqual({ ok: true, reason: "seated" });
  expect((await ask(working, "edit")).reason).toMatch(/^read-only-seat: .*lares wiki share recipes/);
  expect(await ask(wikiSlotUri("recipes", "personal"), "edit"), "its personal layer stands at an address only its own name computes").toEqual({ ok: true, reason: "own" });
});
