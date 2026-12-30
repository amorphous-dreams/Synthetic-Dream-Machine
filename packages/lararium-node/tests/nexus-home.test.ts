/** A face keeps a home of its own at each Nexus: two gates share no word about it, and two people there write one book. */
import { landRealmMember, signRealmMember } from "@lararium/mesh/realm-members";
import { ed25519SignerFromSeed } from "@lararium/mesh/ed25519-door";
import { booksBeginAbroad, booksForMembers, readersFrom, trueHomesAbroad, trueMemberSeats } from "@lararium/keyhive/face-ways";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { Hive } from "@lararium/keyhive/hive";
import { endSeatAbroad, hearNewsAbroad, sayMissedAbroad, seatAbroadByCard, seatSiblingsAbroad, standSeatAbroad, type AbroadPorts } from "@lararium/keyhive/face-abroad-seats";
import { admitGuest, bookSeats, foundNexusCircle, NexusSeatWaits, readNexusAdmission, readNexusCard, nexusAdmissionText, nexusCardText, seatMembers, type KeeperHome, type NexusAdmission, type HomeAbroad } from "@lararium/keyhive/nexus-home";
import { standRepoHomes } from "@lararium/keyhive/repo-homes";
import { hearthPinIndex } from "@lararium/mesh/admit-gate-pin";
import * as A from "@automerge/automerge";
import * as ed from "@noble/ed25519";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { NOWHERE_ABROAD, facesAbroad } from "@lararium/mesh/face-abroad";
import { addressOfDocument, parseAutomergeUrl, repoAt, type AutomergeUrl, type Repo } from "@lararium/mesh/automerge-repo";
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
  try { const { circle } = await foundNexusCircle(hive); circles.set(dir, circle); return circle; } finally { await hive.close(); await rests.close(); }
}

/** One vessel as a boot stands it, on rests that outlive each standing. */
async function house(byte: number, kept?: string, as?: { readonly byte: number }) {
  if (as) byte = as.byte;
  const dir = kept ?? await mkdtemp(join(tmpdir(), "lar-nexus-home-"));
  if (!kept) downs.push(() => rm(dir, { recursive: true, force: true }));
  const circle = await founded(dir, seedOf(byte + 1));
  const homes = await standRepoHomes({ place: { key: "place", seed: async () => seedOf(byte) }, rests: (key) => openHiveFiles(join(dir, key)), worn: () => "face", acts: () => ({ enacts: async () => { throw new Error("no act asked here"); } }), fault: (where, error) => { throw new Error(where, { cause: error }); } });
  let closed: Promise<void> | null = null;
  const close = (): Promise<void> => closed ??= homes.repo.shutdown().then(() => homes.hives.close());
  downs.push(close);
  const home = await homes.light("face", seedOf(byte + 1), circle);
  const keeper: KeeperHome = { hive: home.hive, backend: home.backend, circle, begins: (id) => homes.hives.begins(id, "face") };
  return { ...homes, homes, byte, dir, home, circle, keeper, close, seed: seedOf(byte + 1), at: (nexus: string) => homes.nexusHome("face", { atomSeed: seedOf(byte + 1), nexus, circle: async (hive) => kept ? (await hive.seats(circles.get(`${dir}@${nexus}`)!), circles.get(`${dir}@${nexus}`)!) : foundNexusCircle(hive).then(({ circle: born }) => { circles.set(`${dir}@${nexus}`, born); return born; }) }) };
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
const say = async (repo: Repo, url: AutomergeUrl, word: string): Promise<void> => { await (await doc(repo, url)).change((d) => { d.tiddlers[word] = { title: word } as never; }); await repoAt(repo, url).flush(); };
const words = async (repo: Repo, url: AutomergeUrl): Promise<string[]> => Object.keys((await repoAt(repo, url).find<{ tiddlers?: object }>(url)).doc()?.tiddlers ?? {}).sort();
/** The guest's card and the keeper's answer, each through the text a person carries. */
const joins = async (keeper: KeeperHome, guest: HomeAbroad, register: AutomergeUrl): Promise<NexusAdmission> => {
  const admission = readNexusAdmission(nexusAdmissionText(await admitGuest(keeper, register, readNexusCard(nexusCardText({ ...await guest.card(), sig: "" }))!)))!;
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

test("a guest shares a book of their own: whoever keeps the Nexus reads it, though the members' board names no founder", async () => {
  const keeper = await house(0x23), guest = await house(0x25), register = realmDocUrl(NEXUS), book = privateDocUrl("the guest's ledger"), nym = hex(await ed.getPublicKeyAsync(seedOf(0x5a)));
  await keeper.keeper.begins(idOf(register)); await say(keeper.repo, register, "Keeper");
  await guest.hives.begins(idOf(book), "face"); await say(guest.repo, book, "Salt"); await say(guest.repo, book, "Rope");
  const far = await gate(keeper.links), home = await guest.at(NEXUS), books = [{ bagUri: "lar:///ha.ka.ba/bags/ledger", docUrl: book, keptBy: [nym] } as never];
  await joins(keeper.keeper, home, register); await far.dialled(guest.hives, home.link, home.seeks);
  const member = { nexus: NEXUS, nym, circle: home.circle };
  await landRealmMember(await doc(keeper.repo, register), member, await signRealmMember(member, ed25519SignerFromSeed(seedOf(0x5a))));
  await expect.poll(() => words(guest.repo, register).catch(() => []), { timeout: 15_000 }).toContain("Keeper");
  await booksBeginAbroad(KEPT, home, books);
  await expect.poll(async () => { await trueMemberSeats(guest.repo, async () => home, NEXUS, books, async () => [nym], async () => [nym]); return (await bookSeats(home, book)).get(keeper.keeper.circle); }, { timeout: 15_000 }).toBe("read");
  // The register names who keeps the book, and the keeper's vessel folds that once.
  await trueMemberSeats(keeper.repo, async () => keeper.keeper, NEXUS, books, async () => [nym], async () => []);
  await expect.poll(() => words(keeper.repo, book).catch(() => []), { timeout: 15_000 }).toEqual(["Rope", "Salt"]);
  await say(guest.repo, book, "Peat");
  await expect.poll(() => words(keeper.repo, book), { timeout: 15_000 }).toEqual(["Peat", "Rope", "Salt"]);
  // The register's word on one book trusts the guest's hand on that book alone: a page it never named reaches the vessel and opens nothing.
  const loose = privateDocUrl("a page nobody registered"), at = addressOfDocument(idOf(loose)), unnamed = [{ bagUri: "lar:///ha.ka.ba/bags/loose", docUrl: loose, keptBy: [nym] } as never];
  await home.begins(idOf(loose)); await say(guest.repo, loose, "Mine");
  await trueMemberSeats(guest.repo, async () => home, NEXUS, unnamed, async () => [nym], async () => [nym]);
  await expect.poll(() => keeper.keeper.backend.holds(at), { timeout: 15_000 }).toBe(true);
  await say(guest.repo, book, "Reed");
  await expect.poll(() => words(keeper.repo, book), { timeout: 15_000 }).toContain("Reed");
  expect(await keeper.keeper.backend.trusts(at)).toEqual([]);
  // Nor does it hand a guest the keeper's own book: registered again under another name, that book still takes words under the keeper's lock alone.
  const mine = privateDocUrl("the keeper's book"), own = addressOfDocument(idOf(mine)), claimed = [{ bagUri: "lar:///ha.ka.ba/bags/taken", docUrl: mine, keptBy: [nym] } as never];
  await keeper.keeper.begins(idOf(mine)); await say(keeper.repo, mine, "Keeper's");
  const [lock] = await keeper.keeper.backend.trusts(own);
  await home.begins(idOf(mine)); await say(guest.repo, mine, "Taken");
  await trueMemberSeats(guest.repo, async () => home, NEXUS, claimed, async () => [nym], async () => [nym]);
  await trueMemberSeats(keeper.repo, async () => keeper.keeper, NEXUS, claimed, async () => [nym], async () => []);
  const [other] = (await home.backend.trusts(own)).filter((one) => one !== lock);
  await expect.poll(() => keeper.home.hive.power(other!, keeper.home.hive.id), { timeout: 15_000 }).toBe("read");
  await say(guest.repo, book, "Oats"); await expect.poll(() => words(keeper.repo, book), { timeout: 15_000 }).toContain("Oats");
  expect(await keeper.keeper.backend.trusts(own)).toEqual([lock]);
  expect(await words(keeper.repo, mine)).toEqual(["Keeper's"]);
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
  await home.begins(idOf(book));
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
  const again = await house(0x61, guest.dir), stood = await again.at(NEXUS);
  expect(stood.key).toBe(home.key);
  await stood.admitted(register, admission); await stood.begins(idOf(book));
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
    await far.dialled(guest.hives, home.link, home.seeks); await home.begins(idOf(book));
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

test("a home stands once however often somebody asks, and a dark face keeps none elsewhere", async () => {
  const guest = await house(0xa1), home = await guest.at(NEXUS);
  expect(await guest.at(NEXUS)).toBe(home);
  expect((await guest.at(OTHER)).circle).not.toBe(home.circle);
  await guest.hives.darken("face");
  await expect(guest.at(NEXUS)).rejects.toThrow(/hive-dark/);
});

/** A face's record that hears nothing, where a test reads no devices. */
const KEPT: Pick<AbroadPorts, "nexus" | "record"> = { nexus: NEXUS, record: { read: () => NOWHERE_ABROAD, say: async () => {} } };
const CARD = seedOf(0xee), CARD_KEY = hex(await ed.getPublicKeyAsync(CARD));
/** One face's devices, each with its own copy of the face's record; `meet` stands for the link between them. */
function devices(names: readonly string[]) {
  const born = A.from(emptyLarDoc() as unknown as Record<string, unknown>), mine = new Set(names);
  const copies = new Map(names.map((name) => [name, A.clone(born) as unknown as A.Doc<LarDoc>]));
  const ports = (name: string, stand: (circle: Parameters<AbroadPorts["stand"]>[0]) => Promise<HomeAbroad | null>): AbroadPorts => ({
    nexus: NEXUS, device: name, mine: async () => mine, stand,
    record: { read: () => facesAbroad(copies.get(name)).get(NEXUS) ?? NOWHERE_ABROAD, say: async (write) => { copies.set(name, A.change(copies.get(name)!, write)); } },
  });
  const meet = (): void => { let all = [...copies.values()].reduce((one, other) => A.merge(A.clone(one), other)); for (const name of copies.keys()) { all = A.clone(all); copies.set(name, all); } };
  return { ports, meet, lose: (name: string) => { mine.delete(name); } };
}
type House = Awaited<ReturnType<typeof house>>;
const standing = (at: House) => (circle: Parameters<AbroadPorts["stand"]>[0]) => at.homes.nexusHome("face", { atomSeed: at.seed, nexus: NEXUS, circle });

/** A keeper with a book, and one person's laptop that joined and holds the pen. */
async function joinedFromTheLaptop(byte: number) {
  const keeper = await house(byte), laptop = await house(byte + 2), phone = await house(byte + 4), register = realmDocUrl(NEXUS), book = privateDocUrl("the ford ledger"), face = devices(["laptop", "phone"]);
  await keeper.keeper.begins(idOf(register)); await say(keeper.repo, register, "Keeper");
  await keeper.keeper.begins(idOf(book)); await say(keeper.repo, book, "Salt");
  const one = face.ports("laptop", standing(laptop)), two = face.ports("phone", standing(phone));
  const home = (await standSeatAbroad(one, { cardKey: CARD_KEY }))!, admission = await joins(keeper.keeper, home, register);
  await home.keeps(book);
  await seatMembers(keeper.keeper, register, [{ url: book, writers: new Set([home.circle]) }], [home.circle], []);
  const far = await gate(keeper.links);
  await far.dialled(laptop.hives, home.link, home.seeks);
  await expect.poll(async () => (await home.backend.locks(addressOfDocument(idOf(book)))).length, { timeout: 15_000 }).toBeGreaterThan(0);
  /** The phone's home as its record seats it, with the keeper's answer said. */
  const phoneStands = async (): Promise<HomeAbroad> => {
    face.meet();
    await expect(standSeatAbroad(two), "nobody seated the phone yet").rejects.toThrow(NexusSeatWaits);
    face.meet(); await seatSiblingsAbroad(one, home); face.meet();
    const stood = (await standSeatAbroad(two))!;
    await stood.admitted(register, admission); await stood.keeps(book);
    return stood;
  };
  return { keeper, laptop, phone, register, book, face, one, two, home, far, admission, phoneStands };
}

test("a second device of the joiner sits in the same circle, and reads and writes the book through its sibling's hearth", async () => {
  const { keeper, laptop, phone, register, book, home, one, face, admission, phoneStands } = await joinedFromTheLaptop(0x11), stood = await phoneStands();
  expect(stood.circle, "one face, one circle").toBe(home.circle);
  expect(await stood.siblings()).toEqual([home.key]);

  // Its vessel opens the register as the boot does, before any link stands: it begins none of its own beside the keeper's.
  for (const lock of admission.locks) expect(await stood.hive.knows(lock), "the keeper's answer teaches the phone the register's lock").toBe(true);
  await doc(phone.repo, register);

  // The laptop's own gate shows that home to its sibling alone.
  expect(laptop.links().map(({ key }) => key.id)).not.toContain(home.key);
  expect(laptop.links("another face").map(({ key }) => key.id)).not.toContain(home.key);
  const hearth = await gate(() => laptop.links(laptop.circle));
  await hearth.dialled(phone.hives, stood.link, stood.siblings);
  await expect.poll(hearth.peers, { timeout: 15_000 }).toEqual([stood.key]);
  await expect.poll(() => words(phone.repo, register), { timeout: 15_000 }).toEqual(["Keeper"]);
  await expect.poll(() => words(phone.repo, book).catch(() => []), { timeout: 15_000 }).toEqual(["Salt"]);
  await say(phone.repo, book, "Barley");
  await expect.poll(() => words(keeper.repo, book), { timeout: 15_000 }).toEqual(["Barley", "Salt"]);
  await say(keeper.repo, book, "Rope");
  await expect.poll(() => words(phone.repo, book), { timeout: 15_000 }).toEqual(["Barley", "Rope", "Salt"]);

  // A second run says nothing new.
  const said = JSON.stringify([...one.record.read().news]);
  await seatSiblingsAbroad(one, home); face.meet();
  expect(JSON.stringify([...one.record.read().news])).toBe(said);
});

test("a book moved before a phone joined the face: the phone hears where it went, and opens the one copy as its home stands", async () => {
  const laptop = await house(0xc1), phone = await house(0xc3), book = privateDocUrl("the ford ledger"), face = devices(["laptop", "phone"]);
  const one = face.ports("laptop", standing(laptop)), two = face.ports("phone", standing(phone)), home = (await standSeatAbroad(one, { cardKey: CARD_KEY }))!;
  for (const at of [laptop, phone]) { await at.hives.begins(idOf(book), "face"); await say(at.repo, book, "Salt"); }
  const books = [{ bagUri: "lar:///ha.ka.ba/bags/ford", docUrl: book } as never];
  await booksBeginAbroad(one, home, books);
  expect([...one.record.read().books]).toEqual([book]);
  await say(phone.repo, book, "written late");
  // The phone's vessel trues the face's homes off the record alone; no realm folds there.
  const faults: string[] = [], opens = () => trueHomesAbroad({ ways: { all: () => new Map([[NEXUS, two.record.read()]]), at: () => two, names: () => new Map() }, own: null, fault: (_at, error) => { faults.push(String(error)); }, opened: () => {} });
  face.meet(); await opens();
  expect(faults).toEqual([expect.stringContaining("book-went-abroad: 1 of this face's books")]);
  face.meet(); await seatSiblingsAbroad(one, home); face.meet();
  const stood = (await opens()).get(NEXUS)!;
  expect(stood.names(idOf(book))).toBe(true);
  expect(await words(stood.repo, book), "and its late word went over").toEqual(["Salt", "written late"]);
  expect(faults).toHaveLength(1);
});

test("a phone that took its seat after the card left, and before the keeper answered, reads and writes the book too", async () => {
  const keeper = await house(0xd1), laptop = await house(0xd3), phone = await house(0xd5), register = realmDocUrl(NEXUS), book = privateDocUrl("the ford ledger"), shelf = privateDocUrl("the ford shelf"), face = devices(["laptop", "phone"]);
  await keeper.keeper.begins(idOf(register)); await say(keeper.repo, register, "Keeper");
  await keeper.keeper.begins(idOf(book)); await say(keeper.repo, book, "Salt");
  await keeper.keeper.begins(idOf(shelf)); await say(keeper.repo, shelf, "Rope");
  const one = face.ports("laptop", standing(laptop)), two = face.ports("phone", standing(phone)), home = (await standSeatAbroad(one, { cardKey: CARD_KEY }))!, card = await home.card();
  face.meet(); await expect(standSeatAbroad(two)).rejects.toThrow(NexusSeatWaits);
  face.meet(); await seatSiblingsAbroad(one, home); face.meet();
  const stood = (await standSeatAbroad(two))!, admission = await admitGuest(keeper.keeper, register, card);
  for (const each of [home, stood]) { await each.admitted(register, admission); }
  await seatMembers(keeper.keeper, register, [{ url: book, writers: new Set([home.circle]) }, { url: shelf, writers: new Set() }], [home.circle], []);
  for (const each of [home, stood]) { await each.keeps(book); await each.keeps(shelf); }
  const hearth = await gate(() => laptop.links(laptop.circle)), far = await gate(keeper.links);
  await hearth.dialled(phone.hives, stood.link, stood.siblings);
  await far.dialled(laptop.hives, home.link, home.seeks);
  await stood.opens;   // the laptop hands the key over; only then does a vessel open the register
  await doc(phone.repo, register);
  await expect.poll(() => words(laptop.repo, book).catch(() => []), { timeout: 15_000 }).toEqual(["Salt"]);
  await expect.poll(() => words(phone.repo, register).catch(() => []), { timeout: 15_000 }).toEqual(["Keeper"]);
  await expect.poll(() => words(phone.repo, book).catch(() => []), { timeout: 15_000 }).toEqual(["Salt"]);
  await expect.poll(() => words(phone.repo, shelf).catch(() => []), { timeout: 15_000 }).toEqual(["Rope"]);   // a book it only reads
  await say(phone.repo, book, "Barley");
  await expect.poll(() => words(keeper.repo, book), { timeout: 15_000 }).toEqual(["Barley", "Salt"]);
});

test("two devices that each accepted while apart read one circle's name once they meet, and sit in both", async () => {
  const laptop = await house(0xb1), phone = await house(0xb3), face = devices(["laptop", "phone"]), one = face.ports("laptop", standing(laptop)), two = face.ports("phone", standing(phone));
  const [a, b] = [(await standSeatAbroad(one, { cardKey: CARD_KEY }))!, (await standSeatAbroad(two, { cardKey: CARD_KEY }))!], both = [a.circle, b.circle].sort();
  expect(a.circle).not.toBe(b.circle);
  face.meet(); await seatSiblingsAbroad(one, a); await seatSiblingsAbroad(two, b); face.meet();
  await hearNewsAbroad(one, a.hive); await hearNewsAbroad(two, b.hive);
  for (const { hive } of [a, b]) for (const circle of both) expect([...(await hive.seats(circle)).keys()]).toEqual(expect.arrayContaining([a.key, b.key]));
  // Each vessel stands again: both name the first circle.
  for (const [vessel, ports] of [[laptop, one], [phone, two]] as const) {
    await vessel.close();
    const again = await house(0, vessel.dir, vessel);
    expect((await standSeatAbroad({ ...ports, stand: standing(again) }))!.circle).toBe(both[0]);
  }
});

test("a lost device loses its seat abroad by the card, even the one that joined; whoever it seated reads on", async () => {
  const { keeper, laptop, phone, register, book, face, two, home, phoneStands } = await joinedFromTheLaptop(0xc1), stood = await phoneStands();
  const far = await gate(keeper.links);
  await far.dialled(phone.hives, stood.link, stood.seeks);
  await expect.poll(() => words(phone.repo, book).catch(() => []), { timeout: 15_000 }).toEqual(["Salt"]);
  await expect(endSeatAbroad(two, seedOf(0xdd), stood, "laptop"), "another card ends nothing").rejects.toThrow(/circle-abroad-shut/);
  expect([...(await stood.hive.seats(home.circle)).keys()]).toContain(home.key);

  face.lose("laptop");
  expect(await endSeatAbroad(two, CARD, stood, "laptop")).toBe(true);
  expect([...(await stood.hive.seats(home.circle)).keys()]).not.toContain(home.key);
  expect([...(await stood.hive.seats(home.circle)).keys()]).toContain(stood.key);
  expect(await endSeatAbroad(two, CARD, stood, "laptop"), "a second run finds nothing left").toBe(false);
  await expect.poll(async () => [...(await keeper.home.hive.seats(home.circle)).keys()].includes(home.key), { timeout: 15_000 }).toBe(false);
  await say(keeper.repo, book, "Later");
  await expect.poll(() => words(phone.repo, book), { timeout: 15_000 }).toEqual(["Later", "Salt"]);
  expect(await words(laptop.repo, book), "the lost one reads no later word").toEqual(["Salt"]);
  expect(await words(phone.repo, register)).toContain("Keeper");
});

test("the card seats a new device abroad where no other device answers, and it opens the earlier words", async () => {
  const { keeper, book, register, face, one, home, admission } = await joinedFromTheLaptop(0x91), fresh = await house(0x99), more = face.ports("phone", standing(fresh));
  await sayMissedAbroad(one, home);   // the backup, as the laptop cut it
  face.meet();
  await expect(standSeatAbroad(more)).rejects.toThrow(NexusSeatWaits);
  await seatAbroadByCard(more, CARD);
  const stood = (await standSeatAbroad(more))!;
  expect(stood.circle).toBe(home.circle);
  await stood.admitted(register, admission); await stood.keeps(book);
  const far = await gate(keeper.links);
  await far.dialled(fresh.hives, stood.link, stood.seeks);
  await expect.poll(() => words(fresh.repo, book).catch(() => []), { timeout: 15_000 }).toEqual(["Salt"]);
});

test("a realm opens its own books to a member and never the house's live canon", () => {
  const ford = { bagUri: "lar:///ha.ka.ba/bags/ford" }, canon = { bagUri: "lar:///ha.ka.ba/bags/lararium" };
  expect(booksForMembers([canon, ford])).toEqual([ford]);
});

test("two founders each keep a lock on one register and the seats of the book each made; a third who joined through one reads both", async () => {
  const a = await house(0x71), b = await house(0x81), c = await house(0x91), register = realmDocUrl(NEXUS);
  const [ha, hb, hc] = [await a.at(NEXUS), await b.at(NEXUS), await c.at(NEXUS)];
  const ford = privateDocUrl("the ford's book"), glen = privateDocUrl("the glen's book"), books = [[ford, "lar:///ha.ka.ba/bags/ford"], [glen, "lar:///ha.ka.ba/bags/glen"]].map(([docUrl, bagUri]) => ({ docUrl, bagUri }) as never);
  for (const [host, home] of [[a, ha], [b, hb]] as const) { await home.keepsRegister(register); await say(host.repo, register, home.circle); }
  await joins(ha, hb, register); const toA = await joins(hb, ha, register);
  // Each book begins in its maker's first home, before anybody shares it.
  await a.keeper.begins(idOf(ford)); await say(a.repo, ford, "Salt");
  await b.keeper.begins(idOf(glen)); await say(b.repo, glen, "Peat");
  const [gateA, gateB] = [await gate(() => a.links(undefined, NEXUS)), await gate(() => b.links(undefined, NEXUS))];
  // Both call each other, so two links stand between the same two homes.
  await gateA.dialled(b.hives, hb.link, hb.seeks); await gateB.dialled(a.hives, ha.link, ha.seeks);
  await expect.poll(() => words(a.repo, register), { timeout: 15_000 }).toEqual([ha.circle, hb.circle].sort());
  await expect.poll(() => words(b.repo, register), { timeout: 15_000 }).toEqual([ha.circle, hb.circle].sort());

  for (const home of [ha, hb]) await booksBeginAbroad(KEPT, home, books);
  const kept = [{ url: ford, writers: new Set<string>() }, { url: glen, writers: new Set<string>() }];
  await seatMembers(ha, register, kept, [ha.circle, hb.circle], []); await seatMembers(hb, register, kept, [ha.circle, hb.circle], []);
  await expect.poll(() => words(b.repo, ford).catch(() => []), { timeout: 15_000 }).toEqual(["Salt"]);
  await expect.poll(() => words(a.repo, glen).catch(() => []), { timeout: 15_000 }).toEqual(["Peat"]);
  expect([...await bookSeats(ha, ford)].filter(([who]) => who === hb.circle), "the maker names the other founder a reader").toEqual([[hb.circle, "read"]]);
  expect(await seatMembers(hb, register, kept, [ha.circle, hb.circle], []), "a second run moves nothing").toBe(false);

  // The third joins through B and calls B alone. A seats that circle on its own book once the word of it arrives.
  await joins(hb, hc, register);
  await gateB.dialled(c.hives, hc.link, hc.seeks);
  await booksBeginAbroad(KEPT, hc, books);
  await seatMembers(hb, register, kept, [ha.circle, hc.circle], []);
  await expect.poll(async () => { await seatMembers(ha, register, [{ url: ford, writers: new Set([hc.circle]) }], [hb.circle, hc.circle], []); return (await bookSeats(ha, ford)).get(hc.circle); }, { timeout: 15_000 }).toBe("edit");
  await expect.poll(() => words(c.repo, glen).catch(() => []), { timeout: 15_000 }).toEqual(["Peat"]);
  await expect.poll(() => words(c.repo, ford).catch(() => []), { timeout: 15_000 }).toEqual(["Salt"]);
  await expect.poll(async () => (await bookSeats(hc, ford)).get(hc.circle), { timeout: 15_000 }).toBe("edit");
  await say(c.repo, ford, "Barley");
  for (const host of [a, b]) await expect.poll(() => words(host.repo, ford), { timeout: 15_000 }).toEqual(["Barley", "Salt"]);

  // Neither gate ever met the first home of the founder who called it, though the books began there.
  for (const [far, caller] of [[gateA, b], [gateB, a]] as const) for (const secret of [caller.home.hive.id, caller.circle]) expect(names(far.heard).has(secret)).toBe(false);

  // A stands again on the same rests: the keeper's answer opens the register, and the book reads from the home that shows it.
  await a.close();
  const again = await house(0x71, a.dir), home = await again.at(NEXUS);
  await home.admitted(register, toA); await booksBeginAbroad(KEPT, home, books);
  await expect.poll(() => words(again.repo, ford), { timeout: 15_000 }).toEqual(["Barley", "Salt"]);
  await gateB.dialled(again.hives, home.link, home.seeks);
  await say(b.repo, glen, "Heather");
  await expect.poll(() => words(again.repo, glen), { timeout: 15_000 }).toEqual(["Heather", "Peat"]);
});

test("a book's readers: who reads, who writes, whom the maker still has to seat, and whose card never came", () => {
  const members = new Map([["ann", ["c-ann"]], ["ben", ["c-ben", "c-ben-2"]], ["cal", ["c-cal"]], ["me", ["c-me"]]]), seats = new Map([["c-ann", "read"], ["c-ben-2", "edit"], ["c-me", "edit"]] as const);
  expect(readersFrom(["me", "cal", "ben", "ann", "dee"], members, seats, { keys: new Set(["me"]), circle: "c-me" })).toEqual({
    reads: [{ name: "ann", writes: false }, { name: "ben", writes: true }], waits: [{ name: "cal", for: "seat" }, { name: "dee", for: "card" }] });
  // Ann signs for the maker's own circle too: she stays on the list, and the maker's seat says nothing of her pen.
  expect(readersFrom(["me", "ann"], new Map([["ann", ["c-ann", "c-me"]], ["me", ["c-me"]]]), seats, { keys: new Set(["me"]), circle: "c-me" }).reads).toEqual([{ name: "ann", writes: false }]);
});
