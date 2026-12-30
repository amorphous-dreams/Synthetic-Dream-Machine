/** ONE GATE NEVER ANSWERS FOR TWO FACES OF ONE PERSON: a member of a Nexus calls twice and seeks a key of each. */
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { Hive } from "@lararium/keyhive/hive";
import { admitGuest, foundNexusCircle, readNexusAdmission, readNexusCard, nexusAdmissionText, nexusCardText, type KeeperHome, type NexusAdmission, type HomeAbroad } from "@lararium/keyhive/nexus-home";
import { standRepoHomes } from "@lararium/keyhive/repo-homes";
import { hearthPinIndex } from "@lararium/mesh/admit-gate-pin";
import { parseAutomergeUrl, repoAt, type AutomergeUrl, type Repo } from "@lararium/mesh/automerge-repo";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import type { LinkHome } from "@lararium/mesh/gate-link";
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
  const homes = await standRepoHomes({ place: { key: "place", seed: async () => seedOf(byte) }, rests: (key) => openHiveFiles(join(dir, key)), worn: () => "face", acts: () => ({ enacts: async () => { throw new Error("no act asked here"); } }), fault: () => {} });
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
  const gateSync = gateSyncServer({ homes: listening, fault: () => {} });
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



const circlesOf = new Map<string, string>();
/** Every act asked before this one has landed in the vessel's documents. */
const homesTurn = (homes: { readonly repo: Repo }): Promise<void> => homes.repo.flush();
/** One vessel with two faces lit, each with a home of its own at one Nexus. */
async function twoFaces(byte: number, again?: { readonly dir: string; readonly lights: readonly string[] }) {
  const dir = again?.dir ?? await mkdtemp(join(tmpdir(), "lar-two-faces-")); if (!again) downs.push(() => rm(dir, { recursive: true, force: true }));
  const homes = await standRepoHomes({ place: { key: "place", seed: async () => seedOf(byte) }, rests: (key) => openHiveFiles(join(dir, key)), worn: () => "one", acts: () => ({ enacts: async () => { throw new Error("no act asked here"); } }), fault: () => {} });
  let closed: Promise<void> | null = null;
  const close = (): Promise<void> => closed ??= homes.repo.shutdown().then(() => homes.hives.close());
  downs.push(close);
  const abroad: HomeAbroad[] = [];
  for (const [at, key] of ["one", "two"].entries()) {
    if (again && !again.lights.includes(key)) continue;
    const seed = seedOf(byte + 1 + at);
    if (again) { await homes.light(key, seed, circlesOf.get(`${dir}/${key}`)!); abroad.push(await homes.nexusHome(key, { atomSeed: seed, nexus: NEXUS, circle: async () => circlesOf.get(`${dir}/${key}/abroad`)! })); continue; }
    const rests = await openHiveFiles(join(dir, key)), hive = await Hive.open({ seed: async () => seed.slice(), rest: rests.archive });
    let circle: string; try { ({ circle } = await foundNexusCircle(hive)); } finally { await hive.close(); await rests.close(); }
    circlesOf.set(`${dir}/${key}`, circle);
    await homes.light(key, seed, circle);
    const home = await homes.nexusHome(key, { atomSeed: seed, nexus: NEXUS, circle: async (own) => (await foundNexusCircle(own)).circle });
    circlesOf.set(`${dir}/${key}/abroad`, home.circle);
    abroad.push(home);
  }
  return { homes, dir, close, abroad: abroad as [HomeAbroad, HomeAbroad] };
}

test("a member who seeks a key of each face at one gate meets one of them at most", async () => {
  const { homes, abroad: [one, two] } = await twoFaces(0x21), member = await house(0x31), register = realmDocUrl(NEXUS);
  // Each face joined, so every member reads both keys off the register's circles.
  await member.keeper.begins(idOf(register)); await say(member.repo, register, "Keeper");
  // One goes there first. Its home opens the register before the other's does.
  for (const home of [one, two]) { await joins(member.keeper, home, register); await home.opens; await expect.poll(() => homes.links(undefined, NEXUS).some(({ key }) => key.id === one.key), { timeout: 15_000 }).toBe(true); }
  const far = await gate(() => homes.links(undefined, NEXUS)), met: string[] = [];
  for (const { key } of [one, two]) {
    const dial = await far.dialled(member.hives, member.linkOf("face")!, async () => [key]);
    await expect.poll(() => member.home.backend.trade.peers.length, { timeout: 15_000 }).toBeGreaterThan(0);
    met.push(...member.home.backend.trade.peers);
    await dial.stop();
    await expect.poll(() => member.home.backend.trade.peers.length, { timeout: 15_000 }).toBe(0);
  }
  expect([one.key, two.key].filter((key) => met.includes(key)), "one door that proves both keys says one person holds both").toEqual([one.key]);
});

test("the door stays with the face that went first, over a restart and while that face stands dark", async () => {
  const { homes, dir, close, abroad: [one, two] } = await twoFaces(0x41), member = await house(0x51), register = realmDocUrl(NEXUS);
  await member.keeper.begins(idOf(register)); await say(member.repo, register, "Keeper");
  const answers = new Map<string, NexusAdmission>(), at = (stood: { links(group?: string, nexus?: string): readonly LinkHome[] }) => stood.links(undefined, NEXUS).map(({ key }) => key.id);
  for (const home of [one, two]) { answers.set(home.key, await joins(member.keeper, home, register)); await home.opens; await expect.poll(() => at(homes).includes(one.key), { timeout: 15_000 }).toBe(true); }
  await close();
  const alone = await twoFaces(0x41, { dir, lights: ["two"] }), [back] = alone.abroad;
  expect(back.key, "CONTROL: the second face's home there stands again").toBe(two.key);
  await back.admitted(register, answers.get(two.key)!); await back.opens;
  await homesTurn(alone.homes);
  expect(at(alone.homes), "a second face answers nobody there").not.toContain(two.key);
  await alone.close();
  const both = await twoFaces(0x41, { dir, lights: ["one", "two"] });
  for (const home of both.abroad) { await home.admitted(register, answers.get(home.key)!); await home.opens; }
  await expect.poll(() => at(both.homes), { timeout: 15_000 }).toContain(one.key);
  expect(at(both.homes)).not.toContain(two.key);
});
