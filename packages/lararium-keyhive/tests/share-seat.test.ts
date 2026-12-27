/** A bag's grant between two people lands on real hives: the owner's hive seats the grantee's circle, and takes the seat back. */
import { afterEach, expect, test } from "vitest";
import { automergeSave } from "@lararium/mesh/automerge";
import { addressOfDocument, openRepo, parseAutomergeUrl, type Repo } from "@lararium/mesh/automerge-repo";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { privateDocUrl } from "@lararium/mesh/layer-address";
import type { PieceRest } from "@lararium/mesh/piece-trade";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import { Hive } from "../src/hive.js";
import { HiveBackend } from "../src/hive-backend.js";
import { seatGrantee, unseatGrantee, type SharedSeat } from "../src/share-seat.js";

const hives: Hive[] = [], repos: Repo[] = [];
afterEach(async () => { for (const repo of repos.splice(0)) await repo.shutdown(); for (const hive of hives.splice(0)) await hive.close(); });

const open = async (seed: number): Promise<Hive> => {
  const hive = await Hive.open({ seed: async () => new Uint8Array(32).fill(seed), rest: { read: async () => null, swap: async () => {} } });
  hives.push(hive);
  return hive;
};
/** One person's face on one device: a circle of its own, its home, and the door an island asks. */
async function person(seed: number) {
  const [cold, hive] = [await open(seed), await open(seed + 1)];
  await cold.meet(await hive.card()); await hive.meet(await cold.card());
  const circle = await cold.circleBorn(hive.id);
  await hive.hear(await cold.eventsFor(hive.id));
  const pieces = new Map<string, Map<string, Uint8Array>>(), at = (s: string) => pieces.get(s) ?? pieces.set(s, new Map()).get(s)!;
  const rest: PieceRest = { names: async (s) => [...at(s).keys()], read: async (s, n) => at(s).get(n) ?? null, write: async (s, n, p) => { at(s).set(n, Uint8Array.from(p)); }, drop: async (s) => { pieces.delete(s); } };
  const backend = new HiveBackend({ hive, circle, rest, folds: { read: async () => [], write: async () => {}, drop: async () => {} }, locks: { all: async () => [], add: async () => {} }, fault: (_where, error) => { throw error; } });
  const repo = openRepo({ backend }); repos.push(repo);
  const handed: [string, readonly string[]][] = [];
  const door: SharedSeat["owner"]["door"] & SharedSeat["grantee"]["door"] = {
    id: hive.id, card: () => hive.card(), meet: (card) => hive.meet(card), eventsFor: (who) => hive.eventsFor(who), hear: (events) => hive.hear(events),
    seat: (on, who, power) => hive.seat(on, who, power), unseat: (on, who, keeping) => hive.unseat(on, who, keeping), seats: (on) => hive.seats(on),
    locks: (id) => backend.locks(addressOfDocument(id)), holds: (id) => backend.holds(addressOfDocument(id)), begins: async () => {},
    handed: async (id, locks) => { handed.push([id, locks]); await backend.handed(addressOfDocument(id), locks); },
  };
  /** A word in a bag of this person's own. Answers the bag's address and each sealed piece by its lock. */
  const writes = async (bag: string, title: string): Promise<string> => {
    const url = privateDocUrl(`${circle}/${bag}`), id = parseAutomergeUrl(url as never).documentId;
    const doc = await repo.find<LarDoc>(id).catch(() => repo.import<LarDoc>(automergeSave(pinnedDoc(emptyLarDoc() as never)), { docId: id }));
    await doc.change((d) => { d.tiddlers[title] = { tiddler: { title, text: "x" } } as never; });
    await repo.flush();
    return url;
  };
  return { hive, circle, door, writes, pieces, handed };
}
type Person = Awaited<ReturnType<typeof person>>;
const between = (url: string, owner: Person, grantee: Person): SharedSeat => ({ url, owner: { circle: owner.circle, door: owner.door }, grantee: { circle: grantee.circle, door: grantee.door } });
/** Whether a person's own device opens the newest piece under a lock. */
const opens = async (who: Person, owner: Person, lock: string): Promise<boolean> => {
  await who.hive.hear(await owner.hive.eventsFor(who.hive.id));
  const piece = [...owner.pieces.get(lock)!.values()].at(-1)!;
  return await who.hive.open(lock, piece) !== null;
};

test("a grant to a person of another circle seats that circle on the bag, so their own device opens its words; a replay moves nothing", async () => {
  const owner = await person(0x21), reader = await person(0x31), stranger = await person(0x41);
  const url = await owner.writes("notes", "Bread");
  const landed = await seatGrantee({ ...between(url, owner, reader), access: "read" });
  expect(landed.fresh).toBe(true);
  expect(landed.locks).toHaveLength(1);
  const [lock] = landed.locks;
  expect((await owner.hive.seats(lock!)).get(reader.circle), "the circle holds the seat, so each of its devices reads").toBe("read");
  expect(await reader.hive.power(lock!, reader.hive.id)).toBe("read");
  expect(await opens(reader, owner, lock!)).toBe(true);
  expect(reader.handed, "the reader's home trusts the lock the grant handed over").toEqual([[parseAutomergeUrl(url as never).documentId, [lock]]]);
  await stranger.hive.meet(await owner.hive.card());
  expect(await opens(stranger, owner, lock!), "a person no grant names opens nothing").toBe(false);
  expect((await seatGrantee({ ...between(url, owner, reader), access: "read" })).fresh).toBe(false);
});

test("a writer the entry now names a reader loses the pen and keeps reading; the grant taken back ends the seat and closes later words", async () => {
  const owner = await person(0x51), writer = await person(0x61), other = await person(0x71);
  const url = await owner.writes("notes", "Bread");
  const { locks: [lock] } = await seatGrantee({ ...between(url, owner, writer), access: "edit" });
  await seatGrantee({ ...between(url, owner, other), access: "read" });
  expect(await writer.hive.power(lock!, writer.hive.id)).toBe("edit");
  expect((await seatGrantee({ ...between(url, owner, writer), access: "read" })).fresh).toBe(true);
  await writer.hive.hear(await owner.hive.eventsFor(writer.hive.id));
  expect(await writer.hive.power(lock!, writer.hive.id)).toBe("read");
  expect(await unseatGrantee(between(url, owner, writer))).toBe(true);
  expect(await writer.hive.power(lock!, writer.hive.id), "the grantee's own hive heard its seat end").toBeNull();
  expect((await owner.hive.seats(lock!)).get(other.circle), "another grantee keeps its seat").toBe("read");
  await owner.writes("notes", "Soup");
  expect(await opens(writer, owner, lock!), "a word written after the seat ended stays closed").toBe(false);
  expect(await opens(other, owner, lock!)).toBe(true);
  expect(await unseatGrantee(between(url, owner, writer)), "a replay ends nothing").toBe(false);
});
