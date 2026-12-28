/** A face keeps a home of its own at each Nexus: two gates share no word about it, and two people there write one book. */
import { booksForMembers } from "../src/nexus-seats.js";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { Hive } from "@lararium/keyhive/hive";
import { admitGuest, foundNexusCircle, readNexusAdmission, readNexusCard, nexusAdmissionText, nexusCardText, seatMembers, type KeeperHome, type NexusAdmission, type HomeAbroad } from "@lararium/keyhive/nexus-home";
import { standRepoHomes } from "@lararium/keyhive/repo-homes";
import { hearthPinIndex } from "@lararium/mesh/admit-gate-pin";
import { addressOfDocument, parseAutomergeUrl, type AutomergeUrl, type Repo } from "@lararium/mesh/automerge-repo";
import { hex } from "@lararium/mesh/crypto";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import type { LinkHome } from "@lararium/mesh/gate-link";
import { privateDocUrl } from "@lararium/mesh/layer-address";
import { realmDocUrl } from "@lararium/mesh/realm-bag";
import { AUDIENCE, presenter, world } from "../../lararium-mesh/tests/face-gate-fixture.js";
import { faceGateServer, gateSessionRegistry } from "../src/face-gate-server.js";
import { gateSyncServer } from "../src/gate-sync-server.js";
import { openHiveFiles } from "../src/hive-files.js";
import { startNexusClientDial } from "../src/nexus-client-dial.js";

const downs: (() => unknown)[] = [];
afterEach(async () => { for (const down of downs.splice(0).reverse()) await down(); });
const seedOf = (byte: number): Uint8Array => new Uint8Array(32).fill(byte);
const NEXUS = "ab".repeat(32), OTHER = "cd".repeat(32);
const idOf = (url: AutomergeUrl): string => parseAutomergeUrl(url).documentId;

const circles = new Map<string, string>();
/** The face's circle, founded once on the rest its home opens on. */
async function founded(dir: string, seed: Uint8Array): Promise<string> {
  const held = circles.get(dir);
  if (held) return held;
  const rests = await openHiveFiles(join(dir, "face")), hive = await Hive.open({ seed: async () => seed.slice(), rest: rests.archive });
  try { const circle = await foundNexusCircle(seed, hive); circles.set(dir, circle); return circle; } finally { await hive.close(); await rests.close(); }
}

/** One vessel as a boot stands it, on rests that outlive each standing. */
async function house(byte: number, kept?: string) {
  const dir = kept ?? await mkdtemp(join(tmpdir(), "lar-nexus-home-"));
  if (!kept) downs.push(() => rm(dir, { recursive: true, force: true }));
  const circle = await founded(dir, seedOf(byte + 1));
  const homes = await standRepoHomes({ place: { key: "place", seed: async () => seedOf(byte) }, rests: (key) => openHiveFiles(join(dir, key)), acts: () => ({ enacts: async () => { throw new Error("no act asked here"); } }), fault: (where, error) => { throw new Error(where, { cause: error }); } });
  let closed: Promise<void> | null = null;
  const close = (): Promise<void> => closed ??= homes.repo.shutdown().then(() => homes.hives.close());
  downs.push(close);
  const home = await homes.light("face", seedOf(byte + 1), circle);
  const keeper: KeeperHome = { hive: home.hive, backend: home.backend, circle, begins: (id) => homes.hives.begins(id, "face") };
  return { ...homes, dir, home, circle, keeper, close, at: (nexus: string, held: string | null = null) => homes.nexusHome("face", { atomSeed: seedOf(byte + 1), nexus, circle: held }) };
}

/** Stand a gate over a vessel's homes. It keeps every message it heard. */
async function gate(homes: () => readonly LinkHome[]) {
  const heard: Uint8Array[] = [];
  const listening = (): readonly LinkHome[] => homes().map((home) => ({ ...home, backend: { ...home.backend, link: (link) => home.backend.link(link), unlink: (link) => home.backend.unlink(link), trade: { hear: (link, message) => { heard.push(message.slice()); return home.backend.trade.hear(link, message); } } } }));
  const gateSync = gateSyncServer({ homes: listening, fault: (where, error) => { throw new Error(where, { cause: error }); } });
  const registry = gateSessionRegistry((channel, session) => gateSync.onOpen(channel, session)), w = await world({ sessions: registry.table }), server = faceGateServer();
  server.stand({ gate: w.gate, pin: w.pin });
  const http = createServer();
  http.on("upgrade", (req, socket, head) => { if (!server.handleUpgrade(req, socket, head)) socket.destroy(); });
  await new Promise<void>((resolve) => http.listen(0, "127.0.0.1", () => resolve()));
  downs.push(async () => { gateSync.close(); registry.close(); server.close(); await new Promise<void>((resolve) => http.close(() => resolve())); });
  const dialled = async (hives: { darken(key: string): Promise<void> }, home: LinkHome, seeks: () => Promise<readonly string[]>) => {
    const p = await presenter(w, "a guest"), pins = hearthPinIndex();
    pins.put("hearth-far", w.pin);
    const dial = startNexusClientDial({ syncUrl: `ws://127.0.0.1:${(http.address() as { port: number }).port}/ws`, pins, hearth: "hearth-far", nexus: w.pin.nexus, aud: AUDIENCE, hives,
      homes: [{ home: "guest", ...home, seeks, presentation: { certificate: p.certificate, signer: p.signer, arm: p.arm, history: p.history } }] });
    downs.push(() => dial.stop());
    await expect.poll(() => dial.dials.dial("guest")!.state, { timeout: 15_000 }).toMatchObject({ state: "connected" });
    return dial;
  };
  return { heard, peers: () => gateSync.links().map((link) => link.peer), dialled };
}

const doc = (repo: Repo, url: AutomergeUrl) => materializeSharedLarDoc(repo, url, "test");
const say = async (repo: Repo, url: AutomergeUrl, word: string): Promise<void> => { await (await doc(repo, url)).change((d) => { d.tiddlers[word] = { title: word } as never; }); await repo.flush(); };
const words = async (repo: Repo, url: AutomergeUrl): Promise<string[]> => Object.keys((await repo.find<{ tiddlers?: object }>(url)).doc()?.tiddlers ?? {}).sort();
/** The guest's card and the keeper's answer, each through the text a person carries. */
const joins = async (keeper: KeeperHome, guest: HomeAbroad, register: AutomergeUrl): Promise<NexusAdmission> => {
  const admission = readNexusAdmission(nexusAdmissionText(await admitGuest(keeper, register, readNexusCard(nexusCardText(await guest.card()))!)))!;
  await guest.admitted(register, admission);
  return admission;
};

/** Every value that could name a key, a circle, a lock, an address or a piece: 32 mixed bytes in a run, raw or in hex. */
function names(messages: readonly Uint8Array[]): Set<string> {
  const out = new Set<string>();
  for (const message of messages) {
    for (const [found] of new TextDecoder("latin1").decode(message).matchAll(/[0-9a-f]{64}/g)) if (new Set(found).size > 6) out.add(found);
    for (let at = 0; at + 32 <= message.length; at++) { const run = message.subarray(at, at + 32); if (new Set(run).size >= 25) out.add(hex(run)); }
  }
  return out;
}

test("one face at two people's gates: nothing either gate holds of it stands at the other, and its first home stays unnamed at both", async () => {
  const guest = await house(0x21), one = await house(0x31), two = await house(0x41);
  await say(guest.repo, privateDocUrl("the guest's own notes"), "Diary");
  const crossed = async (keeper: Awaited<ReturnType<typeof house>>, nexus: string) => {
    const register = realmDocUrl(nexus), far = await gate(keeper.links), home = await guest.at(nexus), card = await home.card();
    await keeper.keeper.begins(idOf(register)); await say(keeper.repo, register, "Keeper");
    await joins(keeper.keeper, home, register);
    await far.dialled(guest.hives, home.link, home.seeks);
    await say(guest.repo, register, "Guest");
    await expect.poll(() => words(keeper.repo, register), { timeout: 15_000 }).toEqual(["Guest", "Keeper"]);
    await expect.poll(far.peers, { timeout: 15_000 }).toEqual([home.key]);
    return { home, register, holds: names([...far.heard, card.card, ...card.records, new TextEncoder().encode(home.key), new TextEncoder().encode(card.circle)]) };
  };
  const first = await crossed(one, NEXUS), second = await crossed(two, OTHER);
  expect(first.holds.size).toBeGreaterThan(20);
  expect([...first.holds].filter((name) => second.holds.has(name)), "a value both gates hold would join the two views of one person").toEqual([]);
  for (const secret of [guest.home.hive.id, guest.circle, guest.hives.place.hive.id]) for (const { holds } of [first, second]) expect(holds.has(secret)).toBe(false);
  expect(guest.links().map(({ key }) => key.id), "a home at another person's Nexus answers at no gate of this vessel").toEqual([guest.hives.place.hive.id, guest.home.hive.id]);
});

test("CONTROL: one home that dials both gates shows them one key", async () => {
  const guest = await house(0x22), one = await house(0x32), two = await house(0x42), gates = [await gate(one.links), await gate(two.links)];
  for (const far of gates) await far.dialled(guest.hives, guest.linkOf("face")!, async () => []);
  for (const far of gates) await expect.poll(far.peers, { timeout: 15_000 }).toEqual([guest.home.hive.id]);
});

test("two people keep one book: a member reads it, gains the pen, and both read every word, after each vessel stands again too", async () => {
  const keeper = await house(0x51), guest = await house(0x61), register = realmDocUrl(NEXUS), book = privateDocUrl("the ford ledger");
  await keeper.keeper.begins(idOf(register)); await say(keeper.repo, register, "Keeper");
  await keeper.keeper.begins(idOf(book)); await say(keeper.repo, book, "Salt");
  const far = await gate(keeper.links), home = await guest.at(NEXUS), admission = await joins(keeper.keeper, home, register);
  await far.dialled(guest.hives, home.link, home.seeks);

  await expect.poll(() => words(guest.repo, register).catch(() => []), { timeout: 15_000 }).toEqual(["Keeper"]);

  // A member reads the book once the keeper seats the circle on it.
  await guest.hives.begins(idOf(book), home.key);
  expect(await seatMembers(keeper.keeper, register, [{ url: book, writers: new Set() }], [home.circle], [])).toBe(true);
  expect(await seatMembers(keeper.keeper, register, [{ url: book, writers: new Set() }], [home.circle], []), "a second run moves nothing").toBe(false);
  await expect.poll(() => words(guest.repo, book).catch(() => []), { timeout: 15_000 }).toEqual(["Salt"]);

  // The keeper names the guest a keeper of the book too, and the guest writes in it.
  await seatMembers(keeper.keeper, register, [{ url: book, writers: new Set([home.circle]) }], [home.circle], []);
  const [lock] = await keeper.home.backend.locks(addressOfDocument(idOf(book)));
  await expect.poll(() => home.hive.power(lock!, home.hive.id), { timeout: 15_000 }).toBe("edit");
  await say(guest.repo, book, "Barley");
  await expect.poll(() => words(keeper.repo, book), { timeout: 15_000 }).toEqual(["Barley", "Salt"]);
  await say(keeper.repo, book, "Rope");
  await expect.poll(() => words(guest.repo, book), { timeout: 15_000 }).toEqual(["Barley", "Rope", "Salt"]);

  // The guest's vessel stands again: the circle keeps its name, and the admission said again opens the same words with no peer near.
  await guest.close();
  const again = await house(0x61, guest.dir), stood = await again.at(NEXUS, home.circle);
  expect(stood.key).toBe(home.key);
  await stood.admitted(register, admission); await again.hives.begins(idOf(book), stood.key);
  expect(await words(again.repo, register)).toEqual(["Keeper"]);
  expect(await words(again.repo, book)).toEqual(["Barley", "Rope", "Salt"]);
});

test("a member who left reads no later word, and whoever stays reads on", async () => {
  const keeper = await house(0x71), leaver = await house(0x81), stays = await house(0x91), register = realmDocUrl(NEXUS), book = privateDocUrl("the ford ledger");
  await keeper.keeper.begins(idOf(register)); await say(keeper.repo, register, "Keeper");
  await keeper.keeper.begins(idOf(book)); await say(keeper.repo, book, "Salt");
  const far = await gate(keeper.links), guests = [];
  for (const guest of [leaver, stays]) {
    const home = await guest.at(NEXUS); await joins(keeper.keeper, home, register);
    await far.dialled(guest.hives, home.link, home.seeks); await guest.hives.begins(idOf(book), home.key);
    guests.push(home);
  }
  const books = [{ url: book, writers: new Set<string>() }], [gone, here] = guests.map(({ circle }) => circle) as [string, string];
  await seatMembers(keeper.keeper, register, books, [gone, here], []);
  for (const guest of [leaver, stays]) await expect.poll(() => words(guest.repo, book).catch(() => []), { timeout: 15_000 }).toEqual(["Salt"]);
  expect(await seatMembers(keeper.keeper, register, books, [here], [gone])).toBe(true);
  await say(keeper.repo, book, "Later");
  await expect.poll(() => words(stays.repo, book), { timeout: 15_000 }).toEqual(["Later", "Salt"]);
  expect(await words(leaver.repo, book)).toEqual(["Salt"]);
});

test("a home stands on the circle it founded and refuses one it never sat in, so another face's consent lights nothing", async () => {
  const guest = await house(0xa1), home = await guest.at(NEXUS), again = await guest.at(NEXUS, home.circle);
  expect(again).toBe(home);
  await expect(guest.at(OTHER, home.circle)).rejects.toThrow(/nexus-circle-unknown/);
  expect((await guest.at(OTHER)).circle).not.toBe(home.circle);
  await guest.hives.darken("face");
  await expect(guest.at(NEXUS, home.circle), "a dark face keeps no home elsewhere").rejects.toThrow(/hive-dark/);
});

test("a realm opens its own books to a member and never the house's live canon", () => {
  const ford = { bagUri: "lar:///ha.ka.ba/bags/ford" }, canon = { bagUri: "lar:///ha.ka.ba/bags/lararium" };
  expect(booksForMembers([canon, ford])).toEqual([ford]);
});
