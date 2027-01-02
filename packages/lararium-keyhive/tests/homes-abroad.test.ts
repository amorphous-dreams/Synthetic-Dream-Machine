/** What a face keeps at another person's Nexus rests with that face alone: its own copy, its own Repo, and an end that names what found no rest. */
import { afterEach, expect, test, vi } from "vitest";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { addressOfDocument, openRepo, parseAutomergeUrl, repoAt, type AutomergeUrl, type Repo } from "@lararium/mesh/automerge-repo";
import { materializeSharedLarDoc, realmAnnounceDocUrl } from "@lararium/mesh/deterministic-doc";
import { makeIslandRepo, serveIsland, type IslandDocs } from "@lararium/mesh/island-repo-door";
import { hearthName } from "@lararium/mesh/hearth-roster";
import { privateDocUrl } from "@lararium/mesh/layer-address";
import { readAtRest } from "@lararium/mesh/rest-read";
import { HERM_WIKI_SLUG, hatWikiId } from "@lararium/mesh/wiki-recipe";
import * as A from "@automerge/automerge";
import { MemoryBackend, type DocumentAddress, type DocumentBackend, type DocumentRecord } from "@lararium/mesh/document-backend";
import { hex } from "@lararium/mesh/crypto";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { userIdOf } from "@lararium/mesh/user-id";
import { bookMayMove, houseHands } from "../src/face-ways.js";
import { foundNexusCircle } from "../src/nexus-home.js";
import { Hive } from "../src/hive.js";
import type { Fold, HiveBackend } from "../src/hive-backend.js";
import { docAtRest, standRepoHomes } from "../src/repo-homes.js";
import type { HiveRests } from "../src/vessel-hives.js";

const downs: (() => unknown)[] = [];
afterEach(async () => { for (const down of downs.splice(0).reverse()) await down(); });
const seedOf = (byte: number): Uint8Array => new Uint8Array(32).fill(byte), idOf = (url: string): string => parseAutomergeUrl(url as AutomergeUrl).documentId;
const NEXUS = "ab".repeat(32), BOARD = realmAnnounceDocUrl(NEXUS), within = { timeout: 10_000 };

/** Rests in memory that outlive a vessel; `full` turns every piece away, as a full disk does. */
function shelf() {
  const homes = new Map<string, HiveRests>(), full = new Set<string>();
  const rests = async (key: string): Promise<HiveRests> => {
    let archive: Uint8Array | null = null;
    const pieces = new Map<string, Map<string, Uint8Array>>(), folds = new Map<string, Fold[]>(), locks: (readonly [string, string])[] = [];
    const made = homes.get(key) ?? {
      archive: { read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); } },
      pieces: {
        names: async (store) => [...pieces.get(store)?.keys() ?? []], read: async (store, name) => pieces.get(store)?.get(name) ?? null, drop: async (store) => { pieces.delete(store); },
        write: async (store, name, piece) => { if (full.has(key)) throw new Error("ENOSPC: no room"); if (!pieces.has(store)) pieces.set(store, new Map()); pieces.get(store)!.set(name, piece.slice()); },
      },
      folds: { read: async (store) => folds.get(store) ?? [], write: async (store, fold) => { folds.set(store, [...folds.get(store) ?? [], fold]); }, drop: async (store) => { folds.delete(store); } },
      locks: { all: async () => locks, add: async (store, lock) => { if (!locks.some(([s, l]) => s === store && l === lock)) locks.push([store, lock]); } },
      close: () => {},
    } satisfies HiveRests;
    homes.set(key, made);
    return made;
  };
  return { rests, full };
}

/** One vessel with two faces lit; `worn` names the one that sits in the seat. */
async function vessel(kept = shelf(), circles: string[] = []) {
  const faults: unknown[] = [], keys = ["a1".repeat(32), "b2".repeat(32)] as const, seat = { worn: keys[0] as string };
  const homes = await standRepoHomes({ place: { key: "place", seed: async () => seedOf(1) }, rests: kept.rests, worn: () => seat.worn, acts: () => ({ enacts: async () => { throw new Error("no act asked here"); } }), fault: (_where, error) => { faults.push(error); } });
  let closed: Promise<void> | null = null;
  const close = (): Promise<void> => closed ??= homes.repo.shutdown().then(() => homes.hives.close());
  downs.push(close);
  const faces = [];
  for (const [at, key] of keys.entries()) {
    const seed = seedOf(0x20 + at);
    if (circles[at] === undefined) { const hive = await Hive.open({ seed: async () => seed.slice(), rest: (await kept.rests(key)).archive }); try { circles[at] = (await foundNexusCircle(hive)).circle; } finally { await hive.close(); } }
    const first = await homes.light(key, seed, circles[at]!);
    faces.push({ key, first, abroad: await homes.nexusHome(key, { atomSeed: seed, nexus: NEXUS, circle: async (hive) => circles[at + 2] ??= (await foundNexusCircle(hive)).circle }) });
  }
  return { ...homes, faults, seat, faces: faces as [typeof faces[0], typeof faces[0]], close, circles, again: async () => { await close(); return vessel(kept, circles); }, full: kept.full };
}
const words = async (repo: Repo, url: string): Promise<string[]> => Object.keys((await repo.find<LarDoc>(url as AutomergeUrl)).doc()?.tiddlers ?? {}).sort();
const say = async (repo: Repo, url: string, word: string): Promise<void> => { await (await materializeSharedLarDoc(repo, url as AutomergeUrl, "test")).change((d) => { d.tiddlers[word] = { title: word } as never; }); await repoAt(repo, url).flush(); };
/** An island over the documents one face reads. */
const island = (docs: IslandDocs): Repo => { const { port1, port2 } = new MessageChannel(), stop = serveIsland(docs, port1 as never, () => true), repo = makeIslandRepo({ docsPort: port2 as never }); downs.push(async () => { await repo.shutdown(); stop(); }); return repo; };

test("two faces of one person hold two copies of one Nexus's board, and the vessel's own Repo holds none", async () => {
  const at = await vessel(), [one, two] = at.faces;
  await say(at.repo, BOARD, "from the first");
  expect(await words(one.abroad.repo, BOARD)).toEqual(["from the first"]);
  at.seat.worn = two.key;
  await say(at.repo, BOARD, "from the second");
  expect(await words(two.abroad.repo, BOARD), "the second face's copy opens from nothing the first one took in").toEqual(["from the second"]);
  expect(await words(one.abroad.repo, BOARD)).toEqual(["from the first"]);
  expect(Object.keys((await docAtRest(at.repo, BOARD))!.tiddlers), "read at rest, the worn face's copy answers").toEqual(["from the second"]);
  at.seat.worn = "";
  expect(await docAtRest(at.repo, BOARD)).toBeNull();
  await expect(at.repo.find(BOARD, { signal: AbortSignal.timeout(300) }), "worn by nobody, the vessel holds no copy").rejects.toThrow();
});

test("a wiki's island reads the copy of the face it stands for, and a wiki the place holds reads neither", async () => {
  const at = await vessel(), [one, two] = at.faces;
  await say(one.abroad.repo, BOARD, "Salt"); await say(two.abroad.repo, BOARD, "Rope");
  expect(await words(island(at.docsOfWiki("daemon")), BOARD)).toEqual(["Salt"]);
  expect(await words(island(at.docsOfWiki(hatWikiId(hearthName(two.key), "daemon"))), BOARD)).toEqual(["Rope"]);
  await expect(island(at.docsOfWiki(HERM_WIKI_SLUG)).find(BOARD as AutomergeUrl, { signal: AbortSignal.timeout(300) })).rejects.toThrow();
  // The seat turns while the first face's island stands on: each goes on reading its own.
  const standing = island(at.docsOfWiki("daemon"));
  at.seat.worn = two.key;
  await say(standing, BOARD, "Barley");
  await expect.poll(() => words(one.abroad.repo, BOARD), within).toEqual(["Barley", "Salt"]);
  expect(await words(two.abroad.repo, BOARD)).toEqual(["Rope"]);
});

test("the house's own engine starts before anybody wears a face, and reads what the worn face keeps abroad from then on", async () => {
  const at = await vessel(), [one, two] = at.faces;
  at.seat.worn = "";
  const engine = island(at.docsOfWorn);
  await say(one.abroad.repo, BOARD, "Salt"); await say(two.abroad.repo, BOARD, "Rope");
  at.seat.worn = one.key;
  expect(await words(engine, BOARD)).toEqual(["Salt"]);
});

test("the wear turns with a book open: each word stays with the face that opened it, and a fresh opening reads the other face's copy alone", async () => {
  const at = await vessel(), [one, two] = at.faces, engine = island(at.docsOfWorn);
  await say(one.abroad.repo, BOARD, "Salt"); await say(two.abroad.repo, BOARD, "Rope");
  expect(await words(engine, BOARD)).toEqual(["Salt"]);
  at.seat.worn = two.key;
  // A home that names the document calls every open session to look again.
  await at.hives.begins(idOf(BOARD), two.abroad.key);
  await say(engine, BOARD, "Barley");
  await expect.poll(() => words(one.abroad.repo, BOARD), within).toEqual(["Barley", "Salt"]);
  expect([await words(engine, BOARD), await words(two.abroad.repo, BOARD)]).toEqual([["Barley", "Salt"], ["Rope"]]);
  await engine.removeFromCache(idOf(BOARD) as never);
  expect(await words(engine, BOARD)).toEqual(["Rope"]);
  await say(engine, BOARD, "Oats");
  await expect.poll(() => words(two.abroad.repo, BOARD), within).toEqual(["Oats", "Rope"]);
  expect(await words(one.abroad.repo, BOARD)).toEqual(["Barley", "Salt"]);
});

/** Every record one store holds of a document. */
async function recordsHeld(store: Pick<DocumentBackend, "open">, id: DocumentAddress): Promise<DocumentRecord[]> {
  const records: DocumentRecord[] = [], reading = store.open(id);
  for await (const event of reading.events) { if (event.type === "records") records.push(...event.records); if (event.type === "local-load-complete" || event.type === "failure") break; }
  await reading.close();
  return records;
}
/** The tiddlers one home's own store holds of a document. */
const rested = async (home: { backend: HiveBackend }, url: string): Promise<string[]> => Object.keys((await readAtRest(home.backend, addressOfDocument(idOf(url))))?.tiddlers ?? {}).sort();
const recordsOf = (home: { backend: HiveBackend }, url: string) => recordsHeld(home.backend, addressOfDocument(idOf(url)));

test("a book a face shares abroad keeps one copy there, and a word that reaches the old one late goes on to it whole", async () => {
  const at = await vessel(), [one, two] = at.faces, book = privateDocUrl("the ford ledger");
  await at.hives.begins(idOf(book), one.key); await say(at.repo, book, "Salt");
  await one.abroad.shares(book);
  expect(await words(one.abroad.repo, book)).toEqual(["Salt"]);
  await say(at.repo, book, "written abroad");
  expect([await rested(one.first, book), await rested(one.abroad, book)], "the vessel's Repo writes the one copy, and the old one takes nothing").toEqual([["Salt"], ["Salt", "written abroad"]]);
  // Another device wrote this before it heard of the move: it arrives at the first home's store, as its link brings it.
  const store = new MemoryBackend(), elsewhere = openRepo({ backend: store }), theirs = await elsewhere.import<LarDoc>(A.save((await repoAt(at.docsOf(one.key).repoOf(book), book).find<LarDoc>(book)).doc()!), { docId: idOf(book) as never });
  await theirs.change((d) => { d.tiddlers["Barley"] = { title: "Barley" } as never; });
  await elsewhere.flush();
  await one.first.backend.store(addressOfDocument(idOf(book)), await recordsHeld(store, addressOfDocument(idOf(book))));
  await expect.poll(() => words(one.abroad.repo, book), within).toEqual(["Barley", "Salt", "written abroad"]);
  await one.abroad.repo.flush();
  const again = await at.again();
  expect(await words(again.repo, book), "after a start the first reader opens the one copy, before any realm folds").toEqual(["Barley", "Salt", "written abroad"]);
  expect(two.abroad.names(idOf(book)), "the other face never names it").toBe(false);
});

test("a move that stopped part way leaves the book readable, and the next start ends it with the old records still there", async () => {
  const at = await vessel(), [one] = at.faces, book = privateDocUrl("a half moved ledger"), id = addressOfDocument(idOf(book));
  await at.hives.begins(idOf(book), one.key); for (const word of ["Salt", "Rope", "Barley"]) await say(at.repo, book, word);
  // A change whose id begins with a zero byte, one in 256, closes a fragment that stands for all before it: one more word then makes two records.
  while ((await recordsOf(one.first, book)).length < 2) await say(at.repo, book, "Salt");
  const old = await recordsOf(one.first, book), store = one.abroad.backend.store.bind(one.abroad.backend);
  expect(old.length).toBeGreaterThan(1);
  one.abroad.backend.store = async (to, records) => { await store(to, records.slice(0, 1)); throw new Error("the power went"); };
  await expect(one.abroad.shares(book)).rejects.toThrow("the power went");
  one.abroad.backend.store = store;
  expect(await words(at.repo, book), "the old copy still answers").toEqual(["Barley", "Rope", "Salt"]);
  expect((await recordsOf(one.abroad, book)).length, "CONTROL: part of it stands abroad").toBe(1);
  const again = await at.again(), [first] = again.faces;
  expect(first.abroad.names(idOf(book))).toBe(true);
  expect([await words(again.repo, book), (await recordsOf(first.first, book)).length]).toEqual([["Barley", "Rope", "Salt"], old.length]);
  expect((await recordsHeld(first.abroad.backend, id)).length).toBe(old.length);
});

test("a book whose history names another face of the house gets refused, though the page says so no longer", async () => {
  const at = await vessel(), faces = () => [
    { group: "worn", secret: seedOf(0x61), petNames: ["Kai"] },
    { group: "engineer", secret: seedOf(0x62), petNames: ["Kai the engineer"] },
  ];
  const mine = userIdOf(hex(seedOf(0x61)), "daemon")!, theirs = userIdOf(hex(seedOf(0x62)), "daemon")!, bagUri = "lar:///ha.ka.ba/bags/ford";
  let shown = false, told = "";
  const asks = async (book: string) => bookMayMove({ realm: NEXUS, bagUri, docUrl: book, first: null, home: undefined, ways: { all: () => new Map(), names: () => new Map() }, hands: () => houseHands(at.repo, "worn", faces()), read: (url) => docAtRest(at.repo, url),
    planes: { realms: () => [NEXUS], plane: () => ({ standing: async () => new Map(shown ? [[bagUri, { docUrl: book } as never]] : []) }) } }).then(() => "shares", (error: { reason: string; message: string }) => { told = error.message; return error.reason; });
  const book = async (name: string, ...hands: string[]): Promise<string> => {
    const url = privateDocUrl(name), page = await materializeSharedLarDoc(at.repo, url as AutomergeUrl, "test");
    for (const modifier of hands) page.change((d) => { d.tiddlers["Salt"] = storedLarRecord("Salt", { text: "x", modifier, creator: hands[0]! }, "test"); });
    await at.repo.flush();
    return url;
  };
  expect(await asks(await book("mine alone", mine, "Kai", "somebody else")), "CONTROL").toBe("shares");
  expect(await asks(await book("an older value", theirs, mine))).toBe("book-names-two-faces");
  expect(told, "the answer names neither the hand nor the face").not.toMatch(new RegExp(`${theirs}|engineer`));
  expect(await asks(await book("a pet name in words", mine, "Kai the engineer", mine))).toBe("book-names-two-faces");
  expect(await asks(await book("a forgotten wiki", mine, userIdOf(hex(seedOf(0x62)), "a wiki no catalog names")!, mine)), "an id nobody here can place").toBe("book-names-a-stranger");
  const gone = await book("a page that left", theirs); (await at.repo.find<LarDoc>(gone as AutomergeUrl)).change((d) => { delete d.tiddlers["Salt"]; }); await at.repo.flush();
  expect(await words(at.repo, gone)).toEqual([]);
  expect(await asks(gone)).toBe("book-names-two-faces");
  shown = true;
  expect(await asks(gone), "a book its readers already hold hides nothing by a refusal").toBe("shares");
});

test("the person hears who would lose their reach before a book moves", async () => {
  const at = await vessel(), [one, two] = at.faces, book = privateDocUrl("a ledger others read"), bagUri = "lar:///ha.ka.ba/bags/ford";
  await at.hives.begins(idOf(book), one.key); await say(at.repo, book, "Salt");
  const phone = await Hive.open({ seed: async () => seedOf(0x51), rest: { read: async () => null, swap: async () => {} } }); downs.push(() => phone.close());
  let told = "";
  const first = { hive: one.first.hive, backend: one.first.backend, circle: at.circles[0]! }, standing = new Map<string, ReadonlyMap<string, never>>();
  const asks = (as: { home?: undefined; away?: readonly string[] } = {}) => bookMayMove({ realm: NEXUS, bagUri, docUrl: book, first, home: "home" in as ? undefined : one.abroad, hands: async () => ({ mine: new Set<string>(), others: new Set<string>() }), read: async () => null, ways: { all: () => new Map((as.away ?? []).map((nexus) => [nexus, {} as never])), names: () => new Map([[phone.id, "old phone"]]) }, planes: { realms: () => [NEXUS, ...standing.keys()], plane: (realm) => ({ standing: async () => standing.get(realm) ?? new Map() }) } }).then(() => "moves", (error: { reason: string; message: string }) => { told = error.message; return error.reason; });
  expect(await asks()).toBe("moves");
  standing.set("cd".repeat(32), new Map([[bagUri, { docUrl: book } as never]]));
  expect(await asks(), "one copy serves one Nexus").toBe("book-shared-elsewhere");
  expect(await asks({ home: undefined }), "two realms the first home serves read one copy").toBe("moves");
  expect(await asks({ home: undefined, away: ["cd".repeat(32)] }), "the other realm keeps it in a home abroad").toBe("book-shared-elsewhere");
  standing.clear();
  // A second device of this face sits in its circle at home, and keeps no home at that Nexus yet.
  await first.hive.meet(await phone.card()); await first.hive.seat(first.circle, phone.id, "edit");
  expect(await asks()).toBe("book-misses-a-device");
  expect(told, "it names the device and the act that ends its seat").toMatch(/old phone.*lares edge kapae device=/s);
  // The other face of this house takes a seat on it.
  for (const lock of await first.backend.trusts(addressOfDocument(idOf(book)))) { await first.hive.hear(await two.first.hive.eventsFor(two.first.hive.id)); await first.hive.meet(await two.first.hive.card()); await first.hive.seat(lock, at.circles[1]!, "read"); }
  expect(await asks()).toBe("book-read-at-home");
});

test("a face that goes dark closes its home abroad too, and a word that found no rest there gets named", async () => {
  const at = await vessel(), [one, two] = at.faces;
  await say(one.abroad.repo, BOARD, "Salt");
  at.full.add(one.abroad.key);
  await say(one.abroad.repo, BOARD, "Barley").catch(() => {});
  const said = vi.spyOn(console, "error").mockImplementation(() => {});
  await at.hives.darken(one.key);
  expect(said.mock.calls.flat().filter((line) => String(line).includes("leaves with them unsaved"))).toEqual([expect.stringContaining("\"Barley\"")]);
  said.mockRestore();
  await expect(one.abroad.repo.find(BOARD)).rejects.toThrow(/shut down/);
  expect(await words(island(at.docsOf(two.key)), BOARD).catch(() => "no word yet")).toBe("no word yet");
});
