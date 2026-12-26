/** Two vessels' hives link over a real local socket: one dials per home, the other's gate answers with the sought home. */
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { standVesselHives, type HiveRests } from "@lararium/keyhive/vessel-hives";
import { hearthPinIndex } from "@lararium/mesh/admit-gate-pin";
import { openRepo } from "@lararium/mesh/automerge-repo";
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
    syncUrl: `ws://127.0.0.1:${(http.address() as { port: number }).port}/ws`, pins, hearth: "hearth-far", nexus: w.pin.nexus, aud: AUDIENCE, hives: near.hives,
    homes: [{ home: "face", seed: seedOf(near.faceByte), backend: nearFace.backend, seeks: () => circleSeeks(nearFace.hive, circle),
      presentation: { certificate: p.certificate, signer: p.signer, arm: p.arm, history: p.history } }],
  });
  downs.push(() => dial.stop());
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
}, 60_000);
