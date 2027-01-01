/** Two joints a vessel stands its islands on: a face's hive asked through a port, and one Repo over several faces' stores. */
import { afterEach, expect, test } from "vitest";
import { openRepo, type AutomergeUrl, type DocHandle } from "@lararium/mesh/automerge-repo";
import type { PieceRest } from "@lararium/mesh/piece-trade";
import { Hive } from "../src/hive.js";
import { HiveBackend } from "../src/hive-backend.js";
import { homesBackend } from "../src/homes-backend.js";
import { faceHomeOver } from "../src/face-home.js";
import { standVesselHives, type HiveRests, type HomeLit } from "../src/vessel-hives.js";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import { privateDocUrl } from "@lararium/mesh/layer-address";
import { automergeSave } from "@lararium/mesh/automerge";
import { addressOfDocument, parseAutomergeUrl, stringifyAutomergeUrl, type BinaryDocumentId } from "@lararium/mesh/automerge-repo";
import { HivePortRefused, hiveOverPort, hivesOverPort, serveHive, serveHives } from "../src/hive-port.js";

type Note = { word: string };
const hives: Hive[] = [], ports: MessagePort[] = [];
afterEach(async () => { for (const port of ports.splice(0)) port.close(); for (const hive of hives.splice(0)) await hive.close(); });

async function home(seed: number): Promise<{ hive: Hive; backend: HiveBackend; acts: null; pieces: Map<string, Map<string, Uint8Array>> }> {
  let archive: Uint8Array | null = null;
  const hive = await Hive.open({ seed: async () => new Uint8Array(32).fill(seed), rest: { read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); } } });
  hives.push(hive);
  const pieces = new Map<string, Map<string, Uint8Array>>(), at = (s: string) => pieces.get(s) ?? pieces.set(s, new Map()).get(s)!;
  const rest: PieceRest = { names: async (s) => [...at(s).keys()], read: async (s, n) => at(s).get(n) ?? null, write: async (s, n, p) => { at(s).set(n, Uint8Array.from(p)); }, drop: async (s) => { pieces.delete(s); } };
  return { hive, pieces, acts: null, backend: new HiveBackend({ hive, rest, folds: { read: async () => [], write: async () => {}, drop: async () => {} }, locks: { all: async () => [], add: async () => {} }, fault: (_where, error) => { throw error; } }) };
}
const channel = (): [MessagePort, MessagePort] => { const { port1, port2 } = new MessageChannel(); ports.push(port1 as never, port2 as never); return [port1 as never, port2 as never]; };
const stands = async (hive: Hive): Promise<string> => hive.storeBorn();

test("an island seats, reads and unseats through the port; news follows each act before it answers", async () => {
  const mine = await home(0x11), guest = await home(0x12), [vessel, island] = channel();
  let news = 0;
  serveHive({ hive: mine.hive, acts: null, backend: { locks: (id) => mine.backend.locks(id), holds: (id) => mine.backend.holds(id), news: async () => { news += 1; }, handed: async () => {} } }, vessel, () => {});
  const door = await hiveOverPort(island), store = await stands(mine.hive);
  expect(await door.knows(guest.hive.id)).toBe(false);
  const id = await door.meet(await guest.hive.card());
  expect([id, await door.knows(id), await door.power(store, id)]).toEqual([guest.hive.id, true, null]);
  await door.seat(store, id, "read");
  expect(news, "every act told the peers before it answered").toBe(5);
  expect([await door.power(store, id), (await door.seats(store)).get(id), await mine.hive.power(store, id)]).toEqual(["read", "read", "read"]);
  expect((await door.eventsFor(id)).length).toBeGreaterThan(0);
  await door.unseat(store, id);
  expect(await door.power(store, id)).toBeNull();
});

test("a share made before the first word seats a guest on the very lock that word then rests under", async () => {
  const mine = await home(0x15), guest = await home(0x16), [vessel, island] = channel();
  serveHive(mine, vessel, () => {});
  const door = await hiveOverPort(island), id = await door.meet(await guest.hive.card());
  const layer = privateDocUrl("a shared layer"), named = parseAutomergeUrl(layer).documentId;
  const [lock, ...more] = await door.locks(named);
  expect([lock === undefined, more]).toEqual([false, []]);
  await door.seat(lock!, id, "read");
  const repo = openRepo({ backend: mine.backend }), made = await repo.import<Note>(automergeSave(pinnedDoc<Note>({ word: "bread" })), { docId: parseAutomergeUrl(layer).documentId });
  await repo.flush();
  expect([made.doc()?.word, [...mine.pieces.keys()], await door.locks(named)]).toEqual(["bread", [lock], [lock]]);
  expect([await door.holds(named), await door.holds(parseAutomergeUrl(privateDocUrl("another layer")).documentId)], "a door knows its document by the id a url writes").toEqual([true, false]);
  await expect(door.holds("a wiki's name"), "a spelling no url writes refuses, never reads as absent").rejects.toThrow("document-unnamed");
  await guest.hive.meet(await mine.hive.card()); await guest.hive.hear(await door.eventsFor(id));
  const [piece] = [...mine.pieces.get(lock!)!.values()];
  expect(await guest.hive.open(lock!, piece!)).not.toBeNull();
});

test("one island reaches the hive of each lit face by key; a dark face has no door, and darkening one closes its doors alone", async () => {
  const place = await home(0x17), worn = await home(0x18), sibling = await home(0x19), [vessel, island] = channel();
  const lit = new Map([["worn", worn], ["sibling", sibling]]);
  let dark: (key: string) => void = () => {};
  const stop = serveHives({ place, face: (key) => lit.get(key) ?? null, begins: () => {}, onDark: (hear) => { dark = hear; return () => { dark = () => {}; }; } }, vessel), door = hivesOverPort(island);
  const [w, s, p] = await Promise.all([door("worn"), door("sibling"), door(null)]);
  expect([w.id, s.id, p.id]).toEqual([worn.hive.id, sibling.hive.id, place.hive.id]);
  const store = await stands(sibling.hive);
  expect([await s.power(store, s.id), await w.power(store, w.id)], "a door answers from its own hive alone").toEqual(["admin", null]);
  await expect(door("never-lit")).rejects.toThrow("hive-dark");
  lit.delete("sibling"); dark("sibling");
  await expect(s.power(store, s.id)).rejects.toThrow("hive-port-closed");
  await expect(door("sibling")).rejects.toThrow("hive-dark");
  expect(await w.power(store, w.id), "the worn face's door still answers").toBeNull();
  stop();
  await expect(w.power(store, w.id)).rejects.toThrow("hive-port-closed");
});

test("a refusal crosses by its words, a closed port refuses what waits, and no ask reaches a seal", async () => {
  const mine = await home(0x13), [vessel, island] = channel();
  const stop = serveHive(mine, vessel, () => {});
  const door = await hiveOverPort(island);
  await expect(door.seats("ab".repeat(32))).rejects.toBeInstanceOf(HivePortRefused);
  const answers: unknown[] = [];
  island.addEventListener("message", (e: MessageEvent) => { answers.push(e.data); });
  island.postMessage({ hive: "ask", n: 900, act: "seal", args: [await stands(mine.hive), new Uint8Array(1)] });
  island.postMessage({ hive: "ask", n: 901, act: "close", args: [] });
  expect(await door.power(await stands(mine.hive), mine.hive.id), "the port still answers after both").toBe("admin");
  expect(answers.map((a) => (a as { n: number }).n).filter((n) => n >= 900)).toEqual([]);
  stop();
  const waits = door.card();
  vessel.close();
  await expect(waits).rejects.toThrow(/hive-port-closed/);
  await expect(door.card()).rejects.toThrow(/hive-port-closed/);
});

test("a port that closes before its hive names itself refuses the door", async () => {
  const [vessel, island] = channel(), door = hiveOverPort(island);
  vessel.close();
  await expect(door).rejects.toThrow(/closed before its hive named itself/);
});

test("one Repo over a face's home and the place's: each document keeps to its own home, and a new one is the face's", async () => {
  const face = await home(0x21), place = await home(0x22);
  const canon = await openRepo({ backend: place.backend }).create<Note>({ word: "canon" });
  const repo = openRepo({ backend: homesBackend(() => [face.backend, place.backend]) });
  const read = await repo.find<Note>(canon.url);
  expect(read.doc()?.word).toBe("canon");
  await read.change((d) => { d.word = "edited in the face's wiki"; });
  const own = await repo.create<Note>({ word: "mine" });
  await repo.flush();
  expect([[...face.pieces.keys()].length, [...place.pieces.keys()].length]).toEqual([1, 1]);
  expect((await place.hive.seats([...place.pieces.keys()][0]!)).has(face.hive.id), "the face took no seat").toBe(false);
  const later = openRepo({ backend: homesBackend(() => [place.backend, face.backend]) });
  expect((await later.find<Note>(canon.url)).doc()?.word).toBe("edited in the face's wiki");
  expect((await later.find<Note>(own.url)).doc()?.word).toBe("mine");
});

test("a document no home holds reads as not here, and opens at the next asking once a home makes it readable", async () => {
  const face = await home(0x31), other = await home(0x32), stranger = await home(0x33);
  const made = await openRepo({ backend: stranger.backend }).create<Note>({ word: "theirs" });
  const seen = (url: AutomergeUrl, repo: ReturnType<typeof openRepo>): Promise<DocHandle<Note>> => repo.find<Note>(url);
  await expect(seen(made.url, openRepo({ backend: homesBackend(() => [face.backend, other.backend]) }))).rejects.toThrow();
  const id = await stranger.hive.meet(await other.hive.card()), [store] = [...stranger.pieces.keys()];
  await stranger.hive.seat(store!, id, "read");
  await other.hive.hear(await stranger.hive.eventsFor(id));
  for (const [name, piece] of stranger.pieces.get(store!)!) await other.backend.trade.add(store!, piece).then((as) => { expect(as).toBe(name); });
  expect((await seen(made.url, openRepo({ backend: homesBackend(() => [face.backend, other.backend]) }))).doc()?.word).toBe("theirs");
});

test("a vessel lights two faces under one Repo: each document rests at the face it was begun for, and a darkened face's answers no more", async () => {
  const shut: number[] = [], homes = new Map<number, { rests: () => HiveRests; pieces: Map<string, Map<string, Uint8Array>> }>();
  const lit = (seed: number): HomeLit => {
    const home = homes.get(seed) ?? (() => {
      let archive: Uint8Array | null = null;
      const pieces = new Map<string, Map<string, Uint8Array>>(), locks: [string, string][] = [], at = (s: string) => pieces.get(s) ?? pieces.set(s, new Map()).get(s)!;
      const made = { pieces, rests: (): HiveRests => ({
        archive: { read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); } },
        pieces: { names: async (s) => [...pieces.get(s)?.keys() ?? []], read: async (s, n) => at(s).get(n) ?? null, write: async (s, n, p) => { at(s).set(n, Uint8Array.from(p)); }, drop: async (s) => { pieces.delete(s); } },
        folds: { read: async () => [], write: async () => {}, drop: async () => {} }, locks: { all: async () => [...locks], add: async (s, l) => { locks.push([s, l]); } },
        close: () => { shut.push(seed); },
      }) };
      homes.set(seed, made); return made;
    })();
    return { seed: async () => new Uint8Array(32).fill(seed), rests: home.rests() };
  };
  const faults: unknown[] = [], vessel = await standVesselHives(lit(0x31), (_where, error) => { faults.push(error); });
  const repo = openRepo({ backend: vessel.backend }), blank = automergeSave(pinnedDoc<Note>({ word: "" }));
  const [first] = await Promise.all([vessel.light("one", lit(0x32)), vessel.light("one", lit(0x32)), vessel.light("two", lit(0x33))]);
  expect(vessel.face("one")).toBe(first);
  const urls = await Promise.all((["one", "two", null] as const).map(async (face, n) => {
    const id = new Uint8Array(32).fill(0xa0 + n) as BinaryDocumentId, url = stringifyAutomergeUrl({ documentId: id });
    vessel.begins(parseAutomergeUrl(url).documentId, face);
    const doc = await repo.import<Note>(blank, { docId: parseAutomergeUrl(url).documentId });
    await doc.change((d) => { d.word = String(face); }); return url;
  }));
  await repo.flush();
  expect([0x31, 0x32, 0x33].map((seed) => homes.get(seed)!.pieces.size), "one lock each, at its own home").toEqual([1, 1, 1]);
  const [vesselEnd, islandEnd] = channel(), stopDoors = serveHives(vessel, vesselEnd), handed = hivesOverPort(islandEnd), [door, other] = await Promise.all([handed("one"), handed("two")]);
  expect(door.id).toBe(first!.hive.id);
  // An island says through a face's door that a document begins there; a name never moves one a home already holds.
  const island = faceHomeOver(repo, door), fresh = await island.create<Note>({ word: "begun by the island" });
  expect((await island.stand<Note>(fresh.documentId, { word: "begun twice" })).doc()?.word, "an address a home holds opens as it stands").toBe("begun by the island");
  await other.begins(parseAutomergeUrl(urls[0]!).documentId);
  expect([await door.holds(fresh.documentId), await other.holds(fresh.documentId), (await repo.find<Note>(urls[0]!)).doc()!.word]).toEqual([true, false, "one"]);
  await vessel.darken("one");
  await expect(repo.flush(), "a home that left rested its own work, so the next save waits on nothing there").resolves.toBeUndefined();
  await expect(door.seats("ab".repeat(32)), "a dark face's door closed with it").rejects.toThrow("hive-port-closed");
  await expect(handed("one")).rejects.toThrow("hive-dark");
  expect(await other.power("ab".repeat(32), other.id).catch((e: Error) => e.message), "the other face's door still answers").not.toMatch("hive-port-closed");
  stopDoors();
  await repo.shutdown(); await vessel.close();
  expect(shut.sort()).toEqual([0x31, 0x32, 0x33]);

  const again = await standVesselHives(lit(0x31), (_where, error) => { faults.push(error); }), later = openRepo({ backend: again.backend });
  await again.light("two", lit(0x33));
  expect((await later.find<Note>(urls[1]!)).doc()!.word, "a home finds its own document with nobody naming it").toBe("two");
  await expect(later.find<Note>(urls[0]!)).rejects.toThrow();
  await later.shutdown(); await again.close();
  expect(faults).toEqual([]);
});

test("a document asked for before its home lights reads there once the home stands", async () => {
  const place = await home(0x51), face = await home(0x52), homes = [place.backend] as [HiveBackend, ...HiveBackend[]];
  const made = await openRepo({ backend: face.backend }).create<Note>({ word: "founded" });
  let moved: () => Promise<void> = async () => {};
  const repo = openRepo({ backend: homesBackend(() => homes, undefined, (hear) => { moved = hear; }) });
  await expect(repo.find<Note>(made.url), "control: the place alone holds no such document").rejects.toThrow();
  homes.push(face.backend);
  await moved();
  const read = await repo.find<Note>(made.url);
  expect(read.doc()?.word).toBe("founded");
  await read.change((d) => { d.word = "edited"; });
  await repo.flush();
  expect([face.pieces.size, place.pieces.size], "the edit rests at the face's home, never the place's").toEqual([1, 0]);
});

test("RED: a document somebody glanced at before anyone named its home rests at the home named for it, never the place's", async () => {
  const place = await home(0x53), face = await home(0x54), named = new Map<string, HiveBackend>();
  let moved: (id?: string) => Promise<void> = async () => {};
  const repo = openRepo({ backend: homesBackend(() => [place.backend, face.backend], (id) => { const home = named.get(id); return home ? [home] : []; }, (hear) => { moved = hear; }) });
  const url = privateDocUrl("a glanced layer"), docId = parseAutomergeUrl(url).documentId, at = addressOfDocument(docId);
  await expect(repo.find<Note>(url), "control: nobody holds it yet").rejects.toThrow();
  named.set(at, face.backend);
  await moved(at);
  const layer = await repo.import<Note>(automergeSave(pinnedDoc<Note>({ word: "" })), { docId });
  await layer.change((d) => { d.word = "the face's own"; });
  await repo.flush();
  expect([face.pieces.size, place.pieces.size]).toEqual([1, 0]);
});

test("RED: a copy the place began before anyone named the document never answers for the home that holds it by name", async () => {
  const place = await home(0x51), face = await home(0x52), url = privateDocUrl("a register"), id = parseAutomergeUrl(url).documentId, at = addressOfDocument(id);
  const bytes = automergeSave(pinnedDoc<Note>({ word: "blank" }));
  // Two halves of one address: a command with the face dark leaves the pinned first change at the place; the face's home holds the words.
  const early = openRepo({ backend: homesBackend(() => [place.backend]) });
  await early.import<Note>(bytes, { docId: id }); await early.flush();
  const own = openRepo({ backend: face.backend }), held = await own.import<Note>(bytes, { docId: id });
  await held.change((d) => { d.word = "bread"; }); await own.flush();
  const homes = (named: boolean) => openRepo({ backend: homesBackend(() => [place.backend, face.backend], (one) => named && one === at ? [face.backend] : []) });
  expect((await homes(false).find<Note>(url)).doc()?.word, "CONTROL: nobody named it, so the place answers first").toBe("blank");
  expect((await homes(true).find<Note>(url)).doc()?.word).toBe("bread");
});

test("a store with no document open asks afresh which home stands, and a flush waits for it", async () => {
  const id = addressOfDocument(parseAutomergeUrl(privateDocUrl("gathered")).documentId), log: string[] = [];
  const stand = (name: string, holds: boolean) => { const at = { dark: false, holds: async () => holds, waits: async () => {}, flush: async () => { log.push(`flush ${name}`); },
    store: async () => { if (at.dark) throw new Error("hive-closed"); log.push(name); } }; return at; };
  const place = stand("place", false), first = stand("face", true), again = stand("face again", true);
  let homes: readonly unknown[] = [place, first];
  const backend = homesBackend(() => homes as never);
  await backend.store(id, []); first.dark = true; homes = [place];
  await backend.store(id, []);
  homes = [place, again];
  const late = backend.store(id, []); await backend.flush!(); await late;
  expect(log, "the face that left gets nothing, and the one that lit again gets the next word").toEqual(["face", "place", "face again", "flush face again"]);
});
