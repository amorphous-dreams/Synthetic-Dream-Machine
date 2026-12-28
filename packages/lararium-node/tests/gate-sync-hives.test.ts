/** Two vessels' hives link over a real local socket: one dials per home, the other's gate answers with the sought home. */
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { standRepoHomes } from "@lararium/keyhive/repo-homes";
import { standVesselHives, type HiveRests } from "@lararium/keyhive/vessel-hives";
import { hearthPinIndex } from "@lararium/mesh/admit-gate-pin";
import { addressOfDocument, openRepo, parseAutomergeUrl, type AutomergeUrl, type Repo } from "@lararium/mesh/automerge-repo";
import { faceLinkBoards } from "@lararium/mesh/board-link";
import { crossroadsDocUrl, kapaeAntigenDocUrl, whoBoardDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import type { LinkHome } from "@lararium/mesh/gate-link";
import { circleSeeks } from "@lararium/mesh/home-dials";
import { wireKey } from "@lararium/mesh/proven-wire";
import { AUDIENCE, presenter, world } from "../../lararium-mesh/tests/face-gate-fixture.js";
import { faceGateServer, gateSessionRegistry } from "../src/face-gate-server.js";
import { gateSyncServer } from "../src/gate-sync-server.js";
import { openHiveFiles } from "../src/hive-files.js";
import { startNexusClientDial } from "../src/nexus-client-dial.js";

const downs: (() => unknown)[] = [];
afterEach(async () => { for (const down of downs.splice(0).reverse()) await down(); });

const seedOf = (byte: number): Uint8Array => new Uint8Array(32).fill(byte);
const fault = (where: string, error: unknown): void => { throw new Error(where, { cause: error }); };

/** One vessel: a place hive and one face hive, at rest in files. */
async function vessel(placeByte: number, faceByte: number) {
  const dir = await mkdtemp(join(tmpdir(), "lar-gate-hives-"));
  downs.push(() => rm(dir, { recursive: true, force: true }));
  const rests = (name: string): Promise<HiveRests> => openHiveFiles(join(dir, name));
  const hives = await standVesselHives({ seed: async () => seedOf(placeByte), rests: await rests("place") }, fault);
  downs.push(() => hives.close());
  const light = async (circle?: string) => hives.light("face", { seed: async () => seedOf(faceByte), rests: await rests("face"), ...(circle ? { circle } : {}) });
  return { hives, light, placeByte, faceByte };
}

/** One home calls a gate that answers from `homes`, over a real local socket. */
async function called({ homes, hives, home, seeks }: { homes: () => readonly LinkHome[]; hives: { darken(key: string): Promise<void> }; home: LinkHome; seeks: () => Promise<readonly string[]> }) {
  const gateSync = gateSyncServer({ homes, fault });
  const registry = gateSessionRegistry((channel, session) => gateSync.onOpen(channel, session));
  const w = await world({ sessions: registry.table });
  const server = faceGateServer();
  server.stand({ gate: w.gate, pin: w.pin });
  const http = createServer();
  http.on("upgrade", (req, socket, head) => { if (!server.handleUpgrade(req, socket, head)) socket.destroy(); });
  await new Promise<void>((resolve) => http.listen(0, "127.0.0.1", () => resolve()));
  downs.push(async () => { gateSync.close(); registry.close(); server.close(); await new Promise<void>((resolve) => http.close(() => resolve())); });

  const p = await presenter(w, "dialing vessel"), pins = hearthPinIndex();
  pins.put("hearth-far", w.pin);
  const dial = startNexusClientDial({
    syncUrl: `ws://127.0.0.1:${(http.address() as { port: number }).port}/ws`, pins, hearth: "hearth-far", nexus: w.pin.nexus, aud: AUDIENCE, hives,
    homes: [{ home: "face", ...home, seeks, presentation: { certificate: p.certificate, signer: p.signer, arm: p.arm, history: p.history } }],
  });
  downs.push(() => dial.stop());
  return { dial, gateSync };
}

test("two vessels link their hives over a local socket and one change crosses", async () => {
  const near = await vessel(0x71, 0x72), far = await vessel(0x73, 0x74);
  let nearFace = await near.light(), farFace = await far.light();
  await nearFace.hive.meet(await farFace.hive.card());
  await farFace.hive.meet(await nearFace.hive.card());
  const circle = await farFace.hive.circleBorn(nearFace.hive.id);
  await nearFace.hive.hear(await farFace.hive.eventsFor(nearFace.hive.id));
  // Each face lights anew on its rest, now naming the circle its new stores belong to.
  await near.hives.darken("face"); await far.hives.darken("face");
  nearFace = await near.light(circle); farFace = await far.light(circle);

  const homes = () => [{ key: wireKey(seedOf(far.placeByte)), backend: far.hives.place.backend }, { key: wireKey(seedOf(far.faceByte)), backend: farFace.backend }];
  const { dial, gateSync } = await called({ homes, hives: near.hives, home: { key: wireKey(seedOf(near.faceByte)), backend: nearFace.backend }, seeks: () => circleSeeks(nearFace.hive, circle) });
  await expect.poll(() => dial.dials.dial("face")!.state, { timeout: 15_000 }).toMatchObject({ state: "connected", peer: farFace.hive.id });
  await expect.poll(() => gateSync.links().map((link) => link.peer)).toEqual([nearFace.hive.id]);

  const farRepo = openRepo({ backend: farFace.backend }), nearRepo = openRepo({ backend: nearFace.backend });
  const made = await farRepo.create<{ word?: string }>({});
  await farRepo.flush();
  const query = nearRepo.query<{ word?: string }>(made.url);
  const word = new Promise<string>((resolve) => {
    const read = () => {
      const state = query.state();
      if (state.status !== "ready") return;
      const look = () => { const said = state.handle.doc()?.word; if (said) resolve(said); };
      state.handle.on("change", look); look();
    };
    query.subscribe(read); read();
  });
  await made.change((doc) => { doc.word = "crossed"; });
  await farRepo.flush();
  expect(await word).toBe("crossed");
});

/** One vessel as a boot stands it: a Repo over the place's home and one face's, its links carrying the boards named here. */
async function house(placeByte: number, faceByte: number, boards: () => ReadonlySet<string>) {
  const dir = await mkdtemp(join(tmpdir(), "lar-gate-boards-"));
  downs.push(() => rm(dir, { recursive: true, force: true }));
  const homes = await standRepoHomes({ place: { key: "place", seed: async () => seedOf(placeByte) }, rests: (key) => openHiveFiles(join(dir, key)), acts: () => ({ enacts: async () => { throw new Error("no act asked here"); } }), boards, fault });
  downs.push(() => homes.hives.close());
  const own = homes.hives.place.hive, circle = await own.circleBorn(own.id);
  return { ...homes, home: await homes.light("face", seedOf(faceByte), circle) };
}
const NEXUS = "ab".repeat(32), MACHINE = "ef".repeat(32);
const says = async (repo: Repo, url: AutomergeUrl, word: string) => {
  const board = await materializeSharedLarDoc(repo, url, "board:test");
  await board.change((doc) => { doc.tiddlers[word] = { title: word } as never; });
};
const heard = async (repo: Repo, url: AutomergeUrl) => Object.keys((await materializeSharedLarDoc(repo, url, "board:test")).doc()!.tiddlers ?? {}).sort();

test("a face's link carries the boards it names to the far place, and names none that tells which machine calls", async () => {
  const named = () => faceLinkBoards([NEXUS]);
  const near = await house(0x81, 0x82, named), far = await house(0x83, 0x84, named);
  await near.home.hive.meet(await far.home.hive.card());
  const deny = kapaeAntigenDocUrl(NEXUS), late = whoBoardDocUrl(NEXUS), alone = crossroadsDocUrl(MACHINE);
  await says(far.repo, deny, "before");
  for (const url of [deny, late, alone]) await heard(near.repo, url);
  const asked: string[] = [], tap = near.linkOf("face")!.backend;
  const { dial } = await called({ homes: far.links, hives: near.hives, seeks: async () => [far.home.hive.id], home: { key: wireKey(seedOf(0x82)), backend: {
    link: (link) => { const send = link.send; Object.assign(link, { send: (message: Uint8Array) => { asked.push(new TextDecoder().decode(message)); send(message); } }); return tap.link(link); },
    unlink: tap.unlink, trade: tap.trade } } });
  await expect.poll(() => dial.dials.dial("face")!.state, { timeout: 15_000 }).toMatchObject({ state: "connected", peer: far.home.hive.id });

  await expect.poll(() => heard(near.repo, deny), { timeout: 15_000 }).toEqual(["before"]);
  await says(near.repo, alone, "home");
  await says(near.repo, late, "a name");
  await expect.poll(() => heard(far.repo, late), { timeout: 15_000 }).toEqual(["a name"]);
  await says(far.repo, late, "heard");
  await expect.poll(() => heard(near.repo, late), { timeout: 15_000 }).toEqual(["a name", "heard"]);

  expect(await heard(far.repo, alone)).toEqual([]);
  const store = (url: AutomergeUrl) => addressOfDocument(parseAutomergeUrl(url).documentId);
  expect(asked.some((message) => message.includes(store(late)))).toBe(true);
  expect(asked.some((message) => message.includes(store(alone)))).toBe(false);
  expect(asked.some((message) => message.includes(near.hives.place.hive.id))).toBe(false);
});
