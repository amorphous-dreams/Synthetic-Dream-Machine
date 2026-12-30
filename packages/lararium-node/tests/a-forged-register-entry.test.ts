/** What a forged or stale entry on a Nexus register reaches: the pen on a book, a seat after leaving, and another member's seat. */
import { REALM_MEMBER_PREFIX, landRealmMember, realmMembersFromDoc, signRealmMember } from "@lararium/mesh/realm-members";
import { ed25519SignerFromSeed } from "@lararium/mesh/ed25519-door";
import { trueMemberSeats } from "@lararium/keyhive/face-ways";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { Hive } from "@lararium/keyhive/hive";
import { admitGuest, bookSeats, foundNexusCircle, readNexusAdmission, readNexusCard, nexusAdmissionText, nexusCardText, type KeeperHome, type NexusAdmission, type HomeAbroad } from "@lararium/keyhive/nexus-home";
import { standRepoHomes } from "@lararium/keyhive/repo-homes";
import { hearthPinIndex } from "@lararium/mesh/admit-gate-pin";
import * as ed from "@noble/ed25519";
import { parseAutomergeUrl, repoAt, type AutomergeUrl, type Repo } from "@lararium/mesh/automerge-repo";
import { hex } from "@lararium/mesh/crypto";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import type { LinkHome } from "@lararium/mesh/gate-link";
import { privateDocUrl } from "@lararium/mesh/layer-address";
import { coSignRealmBagRegistration, foldRealmBags, proposeRealmBagRegistration, realmDocUrl, signRealmBagRegistration, writeRealmBagRegistration, type RealmBagRegistration, type StewardSigner } from "@lararium/mesh/realm-bag";
import { AUDIENCE, presenter, world } from "../../lararium-mesh/tests/face-gate-fixture.js";
import { faceGateServer, gateSessionRegistry } from "../src/face-gate-server.js";
import { gateSyncServer } from "../src/gate-sync-server.js";
import { openHiveFiles } from "../src/hive-files.js";
import { startNexusClientDial } from "../src/nexus-client-dial.js";

const downs: (() => unknown)[] = [];
afterEach(async () => { for (const down of downs.splice(0).reverse()) await down(); });
const seedOf = (byte: number): Uint8Array => new Uint8Array(32).fill(byte);
const NEXUS = "ab".repeat(32);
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

type House = Awaited<ReturnType<typeof house>>;

const SEED = { keeper: seedOf(0x5a), mallory: seedOf(0x6b), ann: seedOf(0x7c), stray: seedOf(0x8d) };
const pub = async (seed: Uint8Array): Promise<string> => hex(await ed.getPublicKeyAsync(seed));
const NYM = { keeper: await pub(SEED.keeper), mallory: await pub(SEED.mallory), ann: await pub(SEED.ann), stray: await pub(SEED.stray) };
/** Write that a circle stands behind `nym`, signed by whichever key the writer holds. */
const lands = async (at: House, register: AutomergeUrl, nym: string, circle: string, signer: Uint8Array): Promise<void> => {
  const member = { nexus: NEXUS, nym, circle };
  await landRealmMember(await doc(at.repo, register), member, await signRealmMember(member, ed25519SignerFromSeed(signer)));
};
/** A keeper with one book it keeps alone, and two members who read it. */
async function threeAtOneNexus(byte: number) {
  const keeper = await house(byte), mallory = await house(byte + 4), ann = await house(byte + 8), register = realmDocUrl(NEXUS), book = privateDocUrl("the ford ledger");
  await keeper.keeper.begins(idOf(register)); await say(keeper.repo, register, "Keeper");
  await keeper.keeper.begins(idOf(book)); await say(keeper.repo, book, "Salt");
  const far = await gate(keeper.links), homes: HomeAbroad[] = [], books = [{ bagUri: "lar:///ha.ka.ba/bags/ford", docUrl: book, keptBy: [NYM.keeper] } as never];
  for (const [at, who] of [[mallory, "mallory"], [ann, "ann"]] as const) {
    const home = await at.at(NEXUS); await joins(keeper.keeper, home, register);
    await far.dialled(at.hives, home.link, home.seeks); await home.begins(idOf(book));
    await lands(keeper, register, NYM[who], home.circle, SEED[who]);
    homes.push(home);
  }
  const trues = (admitted: readonly string[]) => trueMemberSeats(keeper.repo, async () => keeper.keeper, NEXUS, books, async () => admitted, async () => [NYM.keeper]);
  const seat = async (home: HomeAbroad) => (await bookSeats(keeper.keeper, book)).get(home.circle);
  await trues([NYM.mallory, NYM.ann]);
  for (const at of [mallory, ann]) await expect.poll(() => words(at.repo, book).catch(() => []), { timeout: 15_000 }).toEqual(["Salt"]);
  for (const at of [mallory, ann]) await expect.poll(() => words(at.repo, register).catch(() => []), { timeout: 15_000 }).toContain("Keeper");
  expect([await seat(homes[0]!), await seat(homes[1]!)], "CONTROL: both read, neither writes").toEqual(["read", "read"]);
  return { keeper, mallory, ann, register, book, homes: homes as [HomeAbroad, HomeAbroad], trues, seat };
}
/** What stands on the keeper's own copy of the register once it heard a member's word. */
const heardAt = async (at: House, register: AutomergeUrl, key: string): Promise<boolean> => (await words(at.repo, register)).includes(key);

test("a member who writes their own circle behind the keeper's key gains no pen on the keeper's book", async () => {
  const { keeper, mallory, register, book, homes: [hers], trues, seat } = await threeAtOneNexus(0x11);
  await lands(mallory, register, NYM.keeper, hers.circle, SEED.mallory);
  await expect.poll(() => heardAt(keeper, register, `${REALM_MEMBER_PREFIX}${NYM.keeper}/${hers.circle}`), { timeout: 15_000 }).toBe(true);
  await trues([NYM.mallory, NYM.ann]);
  expect(await seat(hers)).toBe("read");
  await say(mallory.repo, book, "Forged").catch(() => {});
  await say(keeper.repo, book, "Later");
  await expect.poll(() => words(mallory.repo, book), { timeout: 15_000 }).toContain("Later");
  expect(await words(keeper.repo, book)).toEqual(["Later", "Salt"]);
});

test("a member who wrote their circle behind another member's key loses their seats once their admit ends", async () => {
  const { keeper, mallory, register, homes: [hers], trues, seat } = await threeAtOneNexus(0x31);
  await lands(mallory, register, NYM.ann, hers.circle, SEED.mallory);
  await expect.poll(() => heardAt(keeper, register, `${REALM_MEMBER_PREFIX}${NYM.ann}/${hers.circle}`), { timeout: 15_000 }).toBe(true);
  await trues([NYM.ann]);   // Mallory's admit ended
  expect(await seat(hers)).toBeUndefined();
});

test("a member who rewrites the register takes no other member's seat", async () => {
  const { keeper, mallory, register, homes: [, theirs], trues, seat } = await threeAtOneNexus(0x51);
  await (await doc(mallory.repo, register)).change((d) => { delete d.tiddlers[`${REALM_MEMBER_PREFIX}${NYM.ann}/${theirs.circle}`]; });
  await lands(mallory, register, NYM.stray, theirs.circle, SEED.stray);   // a key Mallory drew, so its signature holds
  await expect.poll(() => heardAt(keeper, register, `${REALM_MEMBER_PREFIX}${NYM.stray}/${theirs.circle}`), { timeout: 15_000 }).toBe(true);
  expect(realmMembersFromDoc((await doc(keeper.repo, register)).doc(), NEXUS).get(NYM.stray), "CONTROL: the stray key's own word reads").toEqual([theirs.circle]);
  await trues([NYM.mallory, NYM.ann]);
  expect(await seat(theirs), "Ann's admit still stands").toBe("read");
  await trues([NYM.mallory]);   // and only its end unseats her
  expect(await seat(theirs)).toBeUndefined();
});

const FORD = "lar:///ha.ka.ba/bags/ford", TAKEN = "lar:///ha.ka.ba/bags/taken";
const hand = (who: keyof typeof SEED): StewardSigner => ({ signer: NYM[who], sign: ed25519SignerFromSeed(SEED[who]) });
/** The same three, with every book standing on the register by the signatures a registration carries. */
async function threeByTheRegister(byte: number) {
  const three = await threeAtOneNexus(byte), { keeper, register, book } = three;
  const parts = (bagUri: string) => ({ realmId: NEXUS, bagUri, docUrl: book, readTier: "contract" as const });
  const writes = async (at: House, rec: RealmBagRegistration, by: string): Promise<void> => {
    await (await doc(at.repo, register)).change((d) => { writeRealmBagRegistration(d, rec, by, true); }); await repoAt(at.repo, register).flush();
  };
  const registers = async (at: House, bagUri: string, ...hands: StewardSigner[]): Promise<void> => writes(at, await signRealmBagRegistration(parts(bagUri), hands), hands[0]!.signer);
  const standing = async () => foldRealmBags((await doc(keeper.repo, register)).doc(), NEXUS);
  const trues = async (admitted: readonly string[] = [NYM.mallory, NYM.ann]) => trueMemberSeats(keeper.repo, async () => keeper.keeper, NEXUS, (await standing()).values(), async () => admitted, async () => [NYM.keeper]);
  return { ...three, parts, writes, registers, standing, trues };
}

test("a member who registers the keeper's book again under another name gains no pen on it", async () => {
  const { keeper, mallory, book, homes: [hers], seat, registers, standing, trues } = await threeByTheRegister(0x71);
  await registers(keeper, FORD, hand("keeper")); await trues();
  expect(await seat(hers), "CONTROL: the keeper's own registration gives her none").toBe("read");
  await registers(mallory, TAKEN, hand("mallory"));
  await expect.poll(async () => (await standing()).size, { timeout: 15_000 }).toBe(2);
  await trues();
  expect.soft(await seat(hers)).toBe("read");
  await say(mallory.repo, book, "Forged").catch(() => {});
  await say(keeper.repo, book, "Later");
  await expect.poll(() => words(mallory.repo, book), { timeout: 15_000 }).toContain("Later");
  expect(await words(keeper.repo, book)).toEqual(["Later", "Salt"]);
});

test("a key a member drew signs for the keeper's own circle and keeps the book beside hers: still no pen", async () => {
  const { keeper, mallory, register, homes: [hers], seat, registers, standing, trues } = await threeByTheRegister(0x91);
  await registers(keeper, FORD, hand("keeper"));
  await lands(mallory, register, NYM.stray, keeper.circle, SEED.stray);
  await registers(mallory, TAKEN, hand("mallory"), hand("stray"));
  await expect.poll(async () => (await standing()).size, { timeout: 15_000 }).toBe(2);
  await expect.poll(() => heardAt(keeper, register, `${REALM_MEMBER_PREFIX}${NYM.stray}/${keeper.circle}`), { timeout: 15_000 }).toBe(true);
  await trues();
  expect(await seat(hers)).toBe("read");
});

test("a book the keeper registered nowhere opens to nobody new by a member's word, and whoever left loses their seat on it", async () => {
  const { keeper, mallory, homes: [hers, theirs], seat, parts, writes, standing, trues } = await threeByTheRegister(0xb1);
  const page = privateDocUrl("a page the keeper shares with nobody");
  await keeper.keeper.begins(idOf(page)); await say(keeper.repo, page, "Mine");
  await writes(mallory, await signRealmBagRegistration({ ...parts(TAKEN), docUrl: page }, [hand("mallory")]), NYM.mallory);
  await writes(mallory, await signRealmBagRegistration(parts(FORD), [hand("mallory")]), NYM.mallory);
  await expect.poll(async () => (await standing()).size, { timeout: 15_000 }).toBe(2);
  await trues([NYM.ann]);   // Mallory's admit ended
  const readers = await bookSeats(keeper.keeper, page);
  expect([readers.get(hers.circle), readers.get(theirs.circle)]).toEqual([undefined, undefined]);
  expect([await seat(hers), await seat(theirs)]).toEqual([undefined, "read"]);
});

test("a keeper hands the pen on: they sign beside the member who asked, and that member writes", async () => {
  const { keeper, ann, book, homes: [hers, theirs], seat, parts, writes, registers, standing, trues } = await threeByTheRegister(0xd1);
  await registers(keeper, FORD, hand("keeper")); await registers(keeper, "lar:///ha.ka.ba/bags/ford-too", hand("keeper"));
  const asked = await proposeRealmBagRegistration(parts(FORD), [hand("ann")], [NYM.keeper]);
  await (await doc(ann.repo, realmDocUrl(NEXUS))).change((d) => { writeRealmBagRegistration(d, asked, NYM.ann, false); });
  await trues();
  expect(await seat(theirs), "CONTROL: asking alone gives no pen").toBe("read");
  await writes(keeper, await coSignRealmBagRegistration(asked, hand("keeper")), NYM.keeper);
  expect((await standing()).get(FORD)!.keptBy).toEqual([NYM.keeper, NYM.ann].sort());
  await trues();
  expect([await seat(hers), await seat(theirs)]).toEqual(["read", "edit"]);
  expect(await trues(), "one book under two names settles: a second run moves nothing").toBe(false);
  await expect.poll(async () => { await say(ann.repo, book, "Barley").catch(() => {}); return words(keeper.repo, book); }, { timeout: 15_000 }).toEqual(["Barley", "Salt"]);
});
