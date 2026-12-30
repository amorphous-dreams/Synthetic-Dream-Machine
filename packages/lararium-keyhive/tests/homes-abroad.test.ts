/** What a face keeps at another person's Nexus rests with that face alone: its own copy, its own Repo, and an end that names what found no rest. */
import { afterEach, expect, test, vi } from "vitest";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { addressOfDocument, parseAutomergeUrl, repoAt, type AutomergeUrl, type Repo } from "@lararium/mesh/automerge-repo";
import { materializeSharedLarDoc, realmAnnounceDocUrl } from "@lararium/mesh/deterministic-doc";
import { makeIslandRepo, serveIsland, type IslandDocs } from "@lararium/mesh/island-repo-door";
import { hearthName } from "@lararium/mesh/hearth-roster";
import { privateDocUrl } from "@lararium/mesh/layer-address";
import { readAtRest } from "@lararium/mesh/rest-read";
import { HERM_WIKI_SLUG, hatWikiId } from "@lararium/mesh/wiki-recipe";
import { foundNexusCircle } from "../src/nexus-home.js";
import { Hive } from "../src/hive.js";
import type { Fold } from "../src/hive-backend.js";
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
  return { ...homes, faults, seat, faces: faces as [typeof faces[0], typeof faces[0]], close, again: async () => { await close(); return vessel(kept, circles); }, full: kept.full };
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

test("a book a face began at home and shares abroad stays level in both homes, and reads whole after the vessel stands again", async () => {
  const at = await vessel(), [one, two] = at.faces, book = privateDocUrl("the ford ledger");
  await at.hives.begins(idOf(book), one.key); await say(at.repo, book, "Salt");
  await one.abroad.keeps(book); await one.abroad.follows(book, one.first.backend);
  expect(await words(one.abroad.repo, book)).toEqual(["Salt"]);
  await say(one.abroad.repo, book, "from abroad");
  await expect.poll(async () => (await readAtRest(one.first.backend, addressOfDocument(idOf(book))))?.tiddlers, within).toHaveProperty("from abroad");
  await one.abroad.repo.flush();
  const again = await at.again(), home = again.faces[0].abroad;
  await home.keeps(book);
  expect(await words(home.repo, book)).toEqual(["Salt", "from abroad"]);
  expect(two.abroad.names(idOf(book)), "the other face never names it").toBe(false);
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
