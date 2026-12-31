/**
 * burn-node — the CONTENT-layer civic scenario (X6): burning a Handle forfeits access to NEW shared
 * content, forward-only, while the anon FLOOR persists. keyhive revoke + re-key enforce it — no watcher.
 * ShadowTalk's "a blown SIN burned", made cryptographic (veil-ladder#the-price · #the-base-model).
 *
 * Two roles dance over a shared volume (the same calls persona-content-crossing.test proves in-process,
 * their outputs shipped between containers): the FOUNDER delegates a read, encrypts v1, then REVOKES and
 * encrypts v2; the DEVICE reads v1 (before the burn) and must FAIL to read v2 (after), while it still
 * re-reads v1 AND its OWN floor content. The DEVICE carries the verdict (exit 0 = the cut ran forward).
 *
 * Env: LAR_BURN_ROLE (founder|device) · LAR_BURN_SHARED (req, shared volume)
 * Meme: lar:///ha.ka.ba/lares/api/pono/the-veil-ladder (#the-price · #the-base-model)
 */

import { Hive, memoryRest } from "@lararium/keyhive/hive";
import { envOf, b64, unb64, ProbeVolume, runProbeRole } from "./probe-ceremony.js";

const SHARED = envOf("LAR_BURN_SHARED");
const ROLE   = envOf("LAR_BURN_ROLE", "device");
const standHive = (n: number): Promise<Hive> => Hive.open({ seed: async () => new Uint8Array(32).fill(n), rest: memoryRest() });
const said = (word: string): Uint8Array => new TextEncoder().encode(word);
/** The word, or null where this hive holds no key for it. */
const read = async (hive: Hive, store: string, sealed: Uint8Array): Promise<string | null> => { const word = await hive.open(store, sealed); return word && new TextDecoder().decode(word.plain); };
const putList = (vol: ProbeVolume, name: string, us: readonly Uint8Array[]): void => vol.putText(name, JSON.stringify(us.map(b64)));
const readList = (vol: ProbeVolume, name: string): Uint8Array[] => (JSON.parse(vol.readText(name)) as string[]).map(unb64);

async function runFounder(vol: ProbeVolume, founder: Hive): Promise<void> {
  // Introduce (bidirectional cards), then seat a reader on the shared store.
  vol.putBytes("founder-card", await founder.card());
  await vol.waitFor("device-card", "device card");
  const deviceAgentId = await founder.meet(vol.readBytes("device-card"));
  const store = await founder.storeBorn();
  vol.putText("doc-id", store);
  await founder.seat(store, deviceAgentId, "read");

  // v1 — BEFORE the burn: the handle still holds.
  vol.putBytes("ct-v1", (await founder.seal(store, said("v1 — the handle still holds"))).bytes);
  putList(vol, "events-1", await founder.eventsFor(deviceAgentId));
  vol.mark("phase-1-ready");
  console.log(`[burn-node] FOUNDER seated the device + shared v1`);

  await vol.waitFor("device-read-v1", "device to read v1");

  // BURN — revoke the handle's membership (a convergent CRDT op), then re-key by encrypting anew.
  await founder.unseat(store, deviceAgentId);
  vol.putBytes("ct-v2", (await founder.seal(store, said("v2 — after the burn"))).bytes);
  putList(vol, "events-2", await founder.eventsFor(deviceAgentId));
  vol.mark("phase-2-ready");
  console.log(`[burn-node] FOUNDER ✓ burned the handle + shared v2 to the re-keyed group`);

  await vol.waitFor("device-done", "device verdict");
  console.log(`[burn-node] FOUNDER done`);
}

async function runDevice(vol: ProbeVolume, device: Hive): Promise<void> {
  // The device owns its OWN floor content first — the anon floor, its own key, never shared.
  const floor = await device.storeBorn();
  const { bytes: floorCt } = await device.seal(floor, said("my own floor content"));

  // Introduce (learn the founder), learn the shared store, ingest the membership events.
  vol.putBytes("device-card", await device.card());
  await vol.waitFor("founder-card", "founder card");
  await device.meet(vol.readBytes("founder-card"));
  const store = await vol.waitFor("doc-id", "shared doc id");

  await vol.waitFor("phase-1-ready", "founder v1");
  await device.hear(readList(vol, "events-1"));
  const v1 = await read(device, store, vol.readBytes("ct-v1"));
  if (!v1?.includes("v1")) { console.log(`[burn-node] DEVICE ✗ could not read v1 before the burn: "${v1}"`); process.exit(1); }
  console.log(`[burn-node] DEVICE ✓ read v1 before the burn: "${v1}"`);
  vol.mark("device-read-v1");

  // After the burn: v2 keys to the re-keyed group WITHOUT the burned handle → must FAIL.
  await vol.waitFor("phase-2-ready", "founder v2 (post-burn)");
  await device.hear(readList(vol, "events-2"));
  const v2Denied = await read(device, store, vol.readBytes("ct-v2")) === null;
  if (!v2Denied) { console.log(`[burn-node] DEVICE ✗ SECURITY FAILURE — read v2 AFTER the burn`); vol.mark("device-done"); process.exit(1); }
  console.log(`[burn-node] DEVICE ✓ correctly DENIED v2 after the burn — the cut runs forward only`);

  // FLOOR PERSISTS: the vessel still reads its OWN content, untouched by the burn.
  const floorAfter = await read(device, floor, floorCt);
  if (!floorAfter?.includes("floor")) { console.log(`[burn-node] DEVICE ✗ floor lost after burn: "${floorAfter}"`); vol.mark("device-done"); process.exit(1); }
  console.log(`[burn-node] DEVICE ✓ the anon FLOOR persists the burn — kept its own content`);
  vol.mark("device-done");
  console.log(`[burn-node] DEVICE ✓ BURN CONTRACT HELD — forward-cut + floor persists`);
  process.exit(0);
}

async function withHive(role: "founder" | "device", vol: ProbeVolume): Promise<void> {
  const hive = await standHive(role === "founder" ? 3 : 102);
  if (role === "founder") await runFounder(vol, hive);
  else await runDevice(vol, hive);
  await hive.close();
}

if (!SHARED) throw new Error("LAR_BURN_SHARED required");
const vol = new ProbeVolume(SHARED, ROLE);
await runProbeRole("LAR_BURN_ROLE", { founder: () => withHive("founder", vol), device: () => withHive("device", vol) });
if (ROLE === "founder") process.exit(0);
