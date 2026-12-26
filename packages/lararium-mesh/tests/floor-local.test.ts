/**
 * floor-local (3d, follow-lei S2) — THE LOCAL FLOOR. The pin grows a local form over its base: the local manifest it mounts (the
 * base's engine and canon record indexes, the adopted seed's plugins offering), the base its descent walks from, a receipt (the adopted
 * seed's CID) and the prior pin kept alive. An adopt moves forward only and never stacks on an unconfirmed one; the engine never
 * adopts here (held at the base's own, while the seed's skins still follow). A confirm lands at par; a revert lands the prior back as a forward record, never a deletion. A release accept
 * over a local floor moves (the let-go), never reads as held.
 */
import { describe, expect, test } from "vitest";
import { sha256HexBytesSync, utf8Bytes } from "../src/crypto.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { FLOOR_MANIFEST_FORMAT, floorManifestBytes, readFloorManifest, type FloorManifest } from "../src/floor-manifest.js";
import { restFloor } from "./floor-cut-fixture.js";
import { storedLarRecord } from "../src/stored-record.js";
import { signFloorOffering } from "../src/floor-offering.js";
import { LARES_MEMETIC_WIKITEXT_PLUGIN_URI } from "../src/lar-uris.js";
import {
  FLOOR_PIN_KIND, adoptFloorSeed, confirmLocalFloor, followSeedFloor, decideFloorAccept, decideFloorAdopt, floorCidToMount, floorPinBase, floorPinOf,
  readFloorPin, readFloorFollowed, floorFollowedTitle, FLOOR_FOLLOWED_KIND, revertLocalFloor, writeFloorPin, type FloorPin, type FloorPinPorts,
  claimStagedFloor, settleStagedFloor, readFloorAttempt, readFloorSettlement, vesselFloorCid, STAGED_FLOOR_FAULTED_AT_BOOT,
  floorEngineStanceOf, servedEngineCore,
} from "../src/floor-pin.js";
import { computeEngineCid } from "../src/genesis-doc.js";
import type { FloorReleaseStanding } from "../src/floor-release.js";
import type { FloorKeyRefusal } from "../src/floor-registry.js";

const NEXUS = "nexus-aid";
const provenance = { source: "https://example.test", commit: "0".repeat(40), path: "p.json", licence: "MIT" };
const blob = (label: string) => { const bytes = utf8Bytes(JSON.stringify({ label })); return { bytes, sha256: sha256HexBytesSync(bytes) }; };
const G1 = blob("grammar-1"), G2 = blob("grammar-2"), G3 = blob("grammar-3");
const offerOf = (b: { sha256: string }) => signFloorOffering({ seed: new Uint8Array(32).fill(5), blobs: [{ id: LARES_MEMETIC_WIKITEXT_PLUGIN_URI, version: "1", sha256: b.sha256, provenance }] });
const OFFER1 = await offerOf(G1), OFFER2 = await offerOf(G2), OFFER3 = await offerOf(G3);
const ENGINE = "e".repeat(64);
/** The base floor cut whole: every member (indexes and envelopes too) rests in BASE_CAS. */
const BASE_CAS = new Map<string, Uint8Array>();
const BASE_CUT = restFloor(BASE_CAS, { engine: ENGINE, plugins: OFFER1.cid, bags: {
  ledger: { "lar:///t/ledger": { tiddler: { title: "lar:///t/ledger", text: "ledger" } } },
  lararium: { "lar:///t/lararium": { tiddler: { title: "lar:///t/lararium", text: "lararium" } } },
} });
const manifestOf = (m: FloorManifest) => { const bytes = floorManifestBytes(m); return { m, bytes, cid: sha256HexBytesSync(bytes) }; };
const BASE = manifestOf(BASE_CUT.manifest);
/** The seed's own floor: a newer offering, its own record indexes (never carried), the same engine. */
const SEED = manifestOf({ format: FLOOR_MANIFEST_FORMAT, engine: ENGINE, plugins: OFFER2.cid, records: { ledger: "c".repeat(64), lararium: "d".repeat(64) } });
const SEED_ENGINE_MOVED = manifestOf({ ...SEED.m, engine: "f".repeat(64) });
/** A later image's seed: a third offering over the same engine. */
const SEED_NEXT = manifestOf({ ...SEED.m, plugins: OFFER3.cid });
const RECEIPT_NEXT = "6".repeat(64);
const RECEIPT = "5".repeat(64);
const genesisPin: FloorPin = { kind: FLOOR_PIN_KIND, nexus: NEXUS, release: null, manifest: BASE.cid, took: [] };

function memoryHome(doc: LarDoc = emptyLarDoc()) { return { changes: 0, doc: () => doc, change(fn: (d: LarDoc) => void) { this.changes += 1; fn(doc); } }; }
function portsOver(home: ReturnType<typeof memoryHome>, nexus: string = NEXUS, floorKey: FloorKeyRefusal | null = null, cadence?: string | null) {
  const cas = new Map<string, Uint8Array>([[BASE.cid, BASE.bytes], [SEED.cid, SEED.bytes], [SEED_ENGINE_MOVED.cid, SEED_ENGINE_MOVED.bytes],
    [OFFER1.cid, OFFER1.bytes], [OFFER2.cid, OFFER2.bytes], [G1.sha256, G1.bytes], [G2.sha256, G2.bytes],
    [SEED_NEXT.cid, SEED_NEXT.bytes], [OFFER3.cid, OFFER3.bytes], [G3.sha256, G3.bytes], ...BASE_CAS]);
  const staged: string[] = []; const alerts: string[] = [];
  const ports: FloorPinPorts = {
    home, nexus, floorKey: () => floorKey, genesisManifest: BASE.cid, requiredBlobIds: [LARES_MEMETIC_WIKITEXT_PLUGIN_URI], ...(cadence !== undefined ? { cadence } : {}),
    entries: async () => [], fetchCas: async (cid) => cas.get(cid) ?? null,
    stage: async (blobs) => { for (const b of blobs) { staged.push(b.cid); cas.set(b.cid, b.bytes); } },
    mount: { floorSwap: false, alert: (r) => { alerts.push(r.why); } },
  };
  return { ports, cas, staged, alerts };
}

describe("the local floor's shape", () => {
  test("RED: a local pin reads at its exact shape, names its base, and mounts its local manifest; CONTROL: a plain pin still reads", () => {
    const local: FloorPin = { ...genesisPin, manifest: "9".repeat(64), local: { base: BASE.cid, receipt: RECEIPT, prior: { release: null, manifest: BASE.cid, base: null, receipt: null }, state: "staged" } };
    expect(readFloorPin(JSON.parse(JSON.stringify(local)), NEXUS)).toEqual(local);
    expect(floorPinBase(local)).toBe(BASE.cid);
    expect(floorPinBase(genesisPin)).toBe(BASE.cid);
    expect(readFloorPin({ ...genesisPin }, NEXUS)).toEqual(genesisPin);
    expect(readFloorPin({ ...local, local: { ...local.local, state: "maybe" } }, NEXUS)).toBeNull();
    expect(readFloorPin({ ...local, local: { ...local.local, extra: 1 } }, NEXUS)).toBeNull();
    const doc = emptyLarDoc();
    writeFloorPin(doc, local);
    expect(floorPinOf(doc, NEXUS, BASE.cid)).toEqual({ pin: local, source: "accepted" });
    expect(floorCidToMount({ daemonDoc: doc, pick: { nexus: NEXUS }, genesis: BASE.cid })).toEqual({ cid: "9".repeat(64), source: "accept" });
  });
});

describe("the adopt decision", () => {
  test("RED: an adopt over the base carries the base's engine and record indexes, the seed's plugins, the receipt and the prior pin", () => {
    const d = decideFloorAdopt({ pin: genesisPin, base: BASE.m, seed: { cid: RECEIPT, manifest: SEED.m }, engine: "held" });
    expect(d.ok && d.moved).toBe(true);
    if (!d.ok || !d.moved) return;
    expect(readFloorManifest(d.manifestBytes)).toEqual({ manifest: { ...BASE_CUT.manifest, plugins: OFFER2.cid } });
    expect(d.pin).toEqual({ kind: FLOOR_PIN_KIND, nexus: NEXUS, release: null, manifest: sha256HexBytesSync(d.manifestBytes), took: [],
      local: { base: BASE.cid, receipt: RECEIPT, prior: { release: null, manifest: BASE.cid, base: null, receipt: null }, state: "staged" } });
    expect(d.moves).toEqual(["plugins"]);
    expect(d.held).toEqual([]);
  });

  test("RED: a seed that moved the engine still carries its skins over the base's engine, the engine named held; an unconfirmed adopt refuses a second; a replay lands nothing", () => {
    const moved = decideFloorAdopt({ pin: genesisPin, base: BASE.m, seed: { cid: RECEIPT, manifest: SEED_ENGINE_MOVED.m }, engine: "held" });
    expect(moved).toMatchObject({ ok: true, moved: true, moves: ["plugins"], held: ["engine"] });
    if (!moved.ok || !moved.moved) throw new Error("engine-moved adopt");
    expect(readFloorManifest(moved.manifestBytes)).toEqual({ manifest: { ...BASE_CUT.manifest, plugins: OFFER2.cid } });
    const first = decideFloorAdopt({ pin: genesisPin, base: BASE.m, seed: { cid: RECEIPT, manifest: SEED.m }, engine: "held" });
    if (!first.ok || !first.moved) throw new Error("first adopt");
    expect(decideFloorAdopt({ pin: first.pin, base: BASE.m, seed: { cid: "6".repeat(64), manifest: SEED.m }, engine: "held" })).toMatchObject({ ok: false, refusal: "adopt-unconfirmed" });
    const confirmed = confirmLocalFloor(first.pin);
    if (!confirmed.ok) throw new Error("confirm");
    expect(decideFloorAdopt({ pin: confirmed.pin, base: BASE.m, seed: { cid: RECEIPT, manifest: SEED.m }, engine: "held" })).toMatchObject({ ok: true, moved: false });
    expect(decideFloorAdopt({ pin: genesisPin, base: BASE.m, seed: { cid: RECEIPT, manifest: BASE.m }, engine: "held" })).toMatchObject({ ok: true, moved: false });
  });

  test("RED: confirm lands at par; revert lands the prior back as a forward record; CONTROL: neither moves a plain pin", () => {
    const first = decideFloorAdopt({ pin: genesisPin, base: BASE.m, seed: { cid: RECEIPT, manifest: SEED.m }, engine: "held" });
    if (!first.ok || !first.moved) throw new Error("adopt");
    const c = confirmLocalFloor(first.pin);
    expect(c).toMatchObject({ ok: true, moved: true, pin: { manifest: first.pin.manifest, local: { state: "confirmed" } } });
    expect(confirmLocalFloor(c.ok ? c.pin : first.pin)).toMatchObject({ ok: true, moved: false });
    expect(revertLocalFloor(first.pin)).toEqual({ ok: true, moved: true, pin: genesisPin });
    expect(confirmLocalFloor(genesisPin)).toMatchObject({ ok: false, refusal: "adopt-none-local" });
    expect(revertLocalFloor(genesisPin)).toMatchObject({ ok: false, refusal: "adopt-none-local" });
  });

  test("RED: a release accept over a local floor on its own base moves (the let-go), never reads held", () => {
    const releaseCid = "7".repeat(64);
    const standing = { standing: "released", head: { cid: releaseCid, body: { manifest: BASE.cid, prior: null } }, counted: [{ cid: releaseCid, body: { manifest: BASE.cid, prior: null } }], refused: [] } as unknown as FloorReleaseStanding;
    const onRelease: FloorPin = { ...genesisPin, release: releaseCid };
    const first = decideFloorAdopt({ pin: onRelease, base: BASE.m, seed: { cid: RECEIPT, manifest: SEED.m }, engine: "held" });
    if (!first.ok || !first.moved) throw new Error("adopt");
    expect(first.pin.release).toBe(releaseCid);
    expect(decideFloorAccept({ pin: first.pin, standing, target: releaseCid })).toMatchObject({ ok: true, moved: true, pin: { release: releaseCid, manifest: BASE.cid } });
    const after = decideFloorAccept({ pin: first.pin, standing, target: releaseCid });
    if (after.ok) expect(after.pin.local).toBeUndefined();
    expect(decideFloorAccept({ pin: onRelease, standing, target: releaseCid })).toMatchObject({ ok: true, moved: false });
  });
});

describe("the seed adopt the boot's follow runs: stages, moves the pin, raises the reboot alert", () => {
  test("RED: the adopt stages the local manifest, moves the pin and raises the reboot alert", async () => {
    const home = memoryHome();
    const { ports, staged, alerts, cas } = portsOver(home);
    const applied = await adoptFloorSeed(ports, { seedCid: RECEIPT, seedFloor: SEED.cid });
    expect(applied).toMatchObject({ ok: true, moved: true, applied: true });
    if (!applied.ok || !applied.moved) return;
    expect(staged).toContain(applied.pin.manifest);
    expect(cas.get(applied.pin.manifest)).toBeDefined();
    expect(floorPinOf(home.doc(), NEXUS, BASE.cid).pin).toEqual(applied.pin);
    expect(alerts.length).toBe(1);
  });

  test("CONTROL: a seed floor whose bytes the vessel lacks refuses by name and lands nothing", async () => {
    const home = memoryHome();
    const { ports } = portsOver(home);
    const out = await adoptFloorSeed(ports, { seedCid: RECEIPT, seedFloor: "0".repeat(64) });
    expect(out).toMatchObject({ ok: false, refusal: "floor-bytes-absent" });
    expect(home.changes).toBe(0);
  });
});

describe("the cold read's answers (#577, S2)", () => {
  test("RED: a bare accept never lets a local floor go; only the named release does", () => {
    const releaseCid = "7".repeat(64);
    const standing = { standing: "released", head: { cid: releaseCid, body: { manifest: BASE.cid, prior: null } }, counted: [{ cid: releaseCid, body: { manifest: BASE.cid, prior: null } }], refused: [] } as unknown as FloorReleaseStanding;
    const first = decideFloorAdopt({ pin: { ...genesisPin, release: releaseCid }, base: BASE.m, seed: { cid: RECEIPT, manifest: SEED.m }, engine: "held" });
    if (!first.ok || !first.moved) throw new Error("adopt");
    expect(decideFloorAccept({ pin: first.pin, standing })).toMatchObject({ ok: true, moved: false });
    expect(decideFloorAccept({ pin: first.pin, standing, target: releaseCid })).toMatchObject({ ok: true, moved: true });
  });

  test("RED: a local record whose prior names another release reads torn", () => {
    const local: FloorPin = { ...genesisPin, manifest: "9".repeat(64), local: { base: BASE.cid, receipt: RECEIPT, prior: { release: "1".repeat(64), manifest: BASE.cid, base: null, receipt: null }, state: "staged" } };
    expect(readFloorPin(JSON.parse(JSON.stringify(local)), NEXUS)).toBeNull();
  });

  test("RED: a second Nexus adopts alone: an accept at another Nexus neither refuses the adopt nor moves (adopt-many-floors burned)", async () => {
    const home = memoryHome();
    const other = { kind: FLOOR_PIN_KIND, nexus: "other-nexus", release: "2".repeat(64), manifest: BASE.cid, took: [] } as const;
    writeFloorPin(home.doc(), other);
    const { ports } = portsOver(home);
    expect(await adoptFloorSeed(ports, { seedCid: RECEIPT, seedFloor: SEED.cid })).toMatchObject({ ok: true, moved: true, applied: true });
    expect(floorPinOf(home.doc(), "other-nexus", BASE.cid).pin).toEqual(other);
    expect(floorPinOf(home.doc(), NEXUS, BASE.cid).pin.local).toMatchObject({ receipt: RECEIPT, state: "staged" });
  });

  test("RED: an adopt whose local manifest would not resolve whole (a base envelope absent) refuses before the pin moves", async () => {
    const home = memoryHome();
    const { ports, cas } = portsOver(home);
    cas.delete(BASE_CUT.bags["lararium"]!.envelopes[0]!.cid);
    const out = await adoptFloorSeed(ports, { seedCid: RECEIPT, seedFloor: SEED.cid });
    expect(out).toMatchObject({ ok: false, refusal: "floor-bytes-absent" });
    expect(home.changes).toBe(0);
  });
});

describe("the seed follows the image (genesis-follows): a raise adopts with no hand", () => {
  test("RED: a boot whose image offers a newer seed adopts it over the pin's base, applied, with no hand", async () => {
    const home = memoryHome();
    const { ports } = portsOver(home);
    const out = await followSeedFloor(ports, { seedCid: RECEIPT, seedFloor: SEED.cid });
    expect(out).toMatchObject({ confirmed: false, adopt: { ok: true, moved: true, applied: true } });
    const pin = floorPinOf(home.doc(), NEXUS, BASE.cid).pin;
    expect(pin.local).toMatchObject({ base: BASE.cid, receipt: RECEIPT, state: "staged" });
  });

  test("RED: a staged adoption of an earlier seed confirms first, then the newer seed adopts over it, its prior kept for a revert", async () => {
    const home = memoryHome();
    const { ports } = portsOver(home);
    await followSeedFloor(ports, { seedCid: RECEIPT, seedFloor: SEED.cid });
    const first = floorPinOf(home.doc(), NEXUS, BASE.cid).pin;
    const out = await followSeedFloor(ports, { seedCid: RECEIPT_NEXT, seedFloor: SEED_NEXT.cid });
    expect(out).toMatchObject({ confirmed: true, adopt: { ok: true, moved: true, applied: true } });
    const pin = floorPinOf(home.doc(), NEXUS, BASE.cid).pin;
    expect(pin.local).toMatchObject({ base: BASE.cid, receipt: RECEIPT_NEXT, state: "staged" });
    expect(pin.local?.prior).toMatchObject({ manifest: first.manifest, receipt: RECEIPT });
    expect(revertLocalFloor(pin)).toMatchObject({ ok: true, moved: true, pin: { manifest: first.manifest } });
  });

  test("CONTROL: the same seed again reads `already` and writes nothing: the follow record rests beside the accept", async () => {
    const home = memoryHome();
    const { ports } = portsOver(home);
    await followSeedFloor(ports, { seedCid: RECEIPT, seedFloor: SEED.cid });
    expect(readFloorFollowed(home.doc(), NEXUS)).toBe(RECEIPT);
    const before = home.changes;
    expect(await followSeedFloor(ports, { seedCid: RECEIPT, seedFloor: SEED.cid })).toEqual({ already: true });
    expect(home.changes).toBe(before);
  });

  test("RED: a revert stands: the same seed never re-adopts once its follow record rests", async () => {
    const home = memoryHome();
    const { ports } = portsOver(home);
    await followSeedFloor(ports, { seedCid: RECEIPT, seedFloor: SEED.cid });
    const back = revertLocalFloor(floorPinOf(home.doc(), NEXUS, BASE.cid).pin);
    if (!back.ok) throw new Error("revert");
    writeFloorPin(home.doc(), back.pin);
    const reverted = floorPinOf(home.doc(), NEXUS, BASE.cid).pin;
    expect(reverted.local).toBeUndefined();
    expect(await followSeedFloor(ports, { seedCid: RECEIPT, seedFloor: SEED.cid })).toEqual({ already: true });
    expect(floorPinOf(home.doc(), NEXUS, BASE.cid).pin).toEqual(reverted);
  });

  test("RED: a settlement that reverted this seed's staged floor stands as followed, even where no follow record reads", async () => {
    const home = memoryHome();
    const { ports } = portsOver(home);
    await followSeedFloor(ports, { seedCid: RECEIPT, seedFloor: SEED.cid });
    const staged = floorPinOf(home.doc(), NEXUS, BASE.cid).pin;
    expect(await claimStagedFloor(ports, staged, "boot-1")).toMatchObject({ act: "claimed" });
    expect(await settleStagedFloor(ports, { source: "island", manifest: staged.manifest, why: "floor-absent" }, "boot-1")).toMatchObject({ act: "reverted" });
    delete home.doc().tiddlers[floorFollowedTitle(NEXUS)];
    expect(readFloorFollowed(home.doc(), NEXUS)).toBeNull();
    const before = floorPinOf(home.doc(), NEXUS, BASE.cid).pin;
    expect(await followSeedFloor(ports, { seedCid: RECEIPT, seedFloor: SEED.cid })).toEqual({ already: true });
    expect(floorPinOf(home.doc(), NEXUS, BASE.cid).pin).toEqual(before);
  });

  test("RED: each Nexus follows on its own record: a follow at one marks nothing at another", async () => {
    const home = memoryHome();
    await followSeedFloor(portsOver(home).ports, { seedCid: RECEIPT, seedFloor: SEED.cid });
    expect(readFloorFollowed(home.doc(), "other-nexus")).toBeNull();
    const out = await followSeedFloor(portsOver(home, "other-nexus").ports, { seedCid: RECEIPT, seedFloor: SEED.cid });
    expect(out).toMatchObject({ confirmed: false, adopt: { ok: true, moved: true, applied: true } });
    expect(readFloorFollowed(home.doc(), "other-nexus")).toBe(RECEIPT);
  });

  test("RED: a shut floor key refuses the follow by name before anything moves (the next boot asks again)", async () => {
    const home = memoryHome();
    await expect(followSeedFloor(portsOver(home, NEXUS, "vessel-locked").ports, { seedCid: RECEIPT, seedFloor: SEED.cid })).rejects.toThrow(/floor-unavailable: vessel-locked/);
    expect(home.changes).toBe(0);
    expect(readFloorFollowed(home.doc(), NEXUS)).toBeNull();
  });

  test("RED: a seed whose floor moves the engine still follows: its skins mount over the base's engine, the engine held, and the follow marks the seed", async () => {
    const home = memoryHome();
    const { ports } = portsOver(home);
    const out = await followSeedFloor(ports, { seedCid: RECEIPT, seedFloor: SEED_ENGINE_MOVED.cid });
    expect(out).toMatchObject({ confirmed: false, adopt: { ok: true, moved: true, applied: true, held: ["engine"] } });
    const pin = floorPinOf(home.doc(), NEXUS, BASE.cid).pin;
    expect(pin.local).toMatchObject({ base: BASE.cid, receipt: RECEIPT, state: "staged" });
    const mounted = floorCidToMount({ daemonDoc: home.doc(), pick: { nexus: NEXUS }, genesis: BASE.cid });
    expect(mounted).toEqual({ cid: pin.manifest, source: "accept" });
    const bytes = await ports.fetchCas(pin.manifest);
    expect(bytes && readFloorManifest(bytes)).toEqual({ manifest: { ...BASE_CUT.manifest, plugins: OFFER2.cid } });
    expect(readFloorFollowed(home.doc(), NEXUS)).toBe(RECEIPT);
  });

  test("RED: a refused follow marks nothing, so the next boot asks again; a record naming no act reads unfollowed", async () => {
    const home = memoryHome();
    const { ports, cas } = portsOver(home);
    cas.delete(SEED.cid);
    const out = await followSeedFloor(ports, { seedCid: RECEIPT, seedFloor: SEED.cid });
    expect(out).toMatchObject({ adopt: { ok: false, refusal: "floor-bytes-absent" } });
    expect(readFloorFollowed(home.doc(), NEXUS)).toBeNull();
    cas.set(SEED.cid, SEED.bytes);
    expect(await followSeedFloor(ports, { seedCid: RECEIPT, seedFloor: SEED.cid })).toMatchObject({ adopt: { ok: true, moved: true, applied: true } });
    expect(readFloorFollowed(home.doc(), NEXUS)).toBe(RECEIPT);
    // The mark an earlier follow left after a refusal named no act: it reads none, and the next boot follows.
    const marked = memoryHome();
    marked.doc().tiddlers[floorFollowedTitle(NEXUS)] = storedLarRecord(floorFollowedTitle(NEXUS), { text: JSON.stringify({ kind: FLOOR_FOLLOWED_KIND, nexus: NEXUS, seed: RECEIPT }) }, FLOOR_FOLLOWED_KIND);
    expect(readFloorFollowed(marked.doc(), NEXUS)).toBeNull();
  });
});

describe("one attempt per boot, and par settles a person's staged floor (F6, F7: events only)", () => {
  const staged = (): FloorPin => ({ ...genesisPin, manifest: SEED.cid, local: { base: BASE.cid, receipt: RECEIPT, prior: { release: null, manifest: BASE.cid, base: null, receipt: null }, state: "staged" } });
  const homeWith = (pin: FloorPin) => { const h = memoryHome(); writeFloorPin(h.doc(), pin); return h; };

  test("RED: a boot records its identity beside the staged floor before it mounts it; the same boot holds it; another boot finds it spent and mounts the prior floor", async () => {
    const home = homeWith(staged());
    const { ports } = portsOver(home);
    expect(await claimStagedFloor(ports, staged(), "boot-1")).toEqual({ act: "claimed", mount: SEED.cid });
    expect(readFloorAttempt(home.doc(), NEXUS)).toMatchObject({ floor: SEED.cid, boot: "boot-1" });
    expect(await claimStagedFloor(ports, staged(), "boot-1")).toEqual({ act: "held", mount: SEED.cid });
    expect(await claimStagedFloor(ports, staged(), "boot-2")).toEqual({ act: "spent", mount: BASE.cid, by: "boot-1" });
  });

  test("RED: par confirms the staged floor and clears the attempt; the settlement names par and what stands", async () => {
    const home = homeWith(staged());
    const { ports } = portsOver(home);
    await claimStagedFloor(ports, staged(), "boot-1");
    const out = await settleStagedFloor(ports, { source: "floor", manifest: SEED.cid }, "boot-1");
    expect(out).toMatchObject({ act: "confirmed", settlement: { par: "par", stands: SEED.cid, boot: "boot-1" } });
    expect(floorPinOf(home.doc(), NEXUS, BASE.cid).pin.local?.state).toBe("confirmed");
    expect(readFloorAttempt(home.doc(), NEXUS)).toBeNull();
    expect(readFloorSettlement(home.doc(), NEXUS)?.act).toBe("confirmed");
  });

  test("RED: a boot whose mount served the founding record's set reverts the staged floor, naming why; it never accepts a release", async () => {
    const home = homeWith(staged());
    const { ports } = portsOver(home);
    await claimStagedFloor(ports, staged(), "boot-1");
    const out = await settleStagedFloor(ports, { source: "island", manifest: SEED.cid, why: "floor-absent" }, "boot-1");
    expect(out).toMatchObject({ act: "reverted", settlement: { stands: BASE.cid } });
    expect(String((out as { settlement: { par: string } }).settlement.par)).toMatch(/floor-absent/);
    const pin = floorPinOf(home.doc(), NEXUS, BASE.cid).pin;
    expect(pin.manifest).toBe(BASE.cid);
    expect(pin.release).toBeNull();
  });

  test("RED: a crash falls back on the next boot: boot-1 claims and dies; boot-2 mounts the prior floor and its settle reverts with staged-floor-faulted-at-boot", async () => {
    const home = homeWith(staged());
    const { ports } = portsOver(home);
    const daemon = async () => ({ doc: () => home.doc(), change: (fn: (d: LarDoc) => void) => home.change(fn) });
    const args = (boot: string) => ({ daemon, islandDoc: () => undefined, pick: { nexus: NEXUS }, attempt: { boot, floorKey: () => null } });
    expect(await vesselFloorCid(args("boot-1") as never)).toBe(SEED.cid);
    // boot-1 dies before par; boot-2 wakes
    const warn = (await import("vitest")).vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await vesselFloorCid(args("boot-2") as never)).toBe(BASE.cid);
    warn.mockRestore();
    const out = await settleStagedFloor(ports, { source: "floor", manifest: BASE.cid }, "boot-2");
    expect(out).toMatchObject({ act: "reverted" });
    expect(String((out as { settlement: { par: string } }).settlement.par)).toContain(STAGED_FLOOR_FAULTED_AT_BOOT);
    expect(floorPinOf(home.doc(), NEXUS, BASE.cid).pin.manifest).toBe(BASE.cid);
  });

  test("RED (floor.mounts.what-it-stages): a checkout house's floor carries what its Nexus stages — staged at boot N, boot N+1 claims and mounts it and par confirms; a mount that crashed rolls back at N+2", async () => {
    const info = (await import("vitest")).vi.spyOn(console, "info").mockImplementation(() => {});
    const warn = (await import("vitest")).vi.spyOn(console, "warn").mockImplementation(() => {});
    // A checkout house: its floor is the checkout canon cut over one floor's code; the cut's CID names that code (the vessel's map).
    const checkoutHouse = (home: ReturnType<typeof memoryHome>, boot: string) => {
      let code = BASE.cid;
      const daemon = async () => ({ doc: () => home.doc(), change: (fn: (d: LarDoc) => void) => home.change(fn) });
      const args = { daemon, islandDoc: () => undefined, pick: { nexus: NEXUS }, source: "checkout" as const, house: () => `cut-over-${code}`,
        attempt: { boot, floorKey: () => null }, houseCode: async (m: string) => { code = m; } };
      const ports = portsOver(home).ports;
      return {
        mount: () => vesselFloorCid(args as never),
        settle: (mounted: string | null) => settleStagedFloor(ports, { source: "floor", manifest: (mounted ?? "").replace(/^cut-over-/, "") }, boot),
      };
    };
    // Boot N: the seed follow stages the local floor; that boot's mount had already read its floor (the live house's order).
    const home = homeWith(genesisPin);
    expect(await followSeedFloor(portsOver(home).ports, { seedCid: RECEIPT, seedFloor: SEED.cid })).toMatchObject({ adopt: { ok: true, moved: true } });
    const stagedPin = floorPinOf(home.doc(), NEXUS, BASE.cid).pin;
    expect(stagedPin.local?.state).toBe("staged");
    // Boot N+1: the mount claims the attempt and the house floor carries the staged floor's code; par confirms.
    const n1 = checkoutHouse(home, "boot-n1");
    const mounted = await n1.mount();
    expect(mounted, "the house floor mounts over the staged floor's code").toBe(`cut-over-${stagedPin.manifest}`);
    expect(readFloorAttempt(home.doc(), NEXUS)).toMatchObject({ floor: stagedPin.manifest, boot: "boot-n1" });
    expect(await n1.settle(mounted)).toMatchObject({ act: "confirmed", settlement: { par: "par", stands: stagedPin.manifest } });
    // Every later boot carries the confirmed floor's code and settles nothing.
    const n2 = checkoutHouse(home, "boot-n2");
    expect(await n2.mount()).toBe(`cut-over-${stagedPin.manifest}`);
    expect(await n2.settle(`cut-over-${stagedPin.manifest}`)).toEqual({ act: "none" });

    // CRASH SAFETY: staged at N, N+1 claims and dies before par, N+2 mounts the prior code and its settle reverts.
    const crashed = homeWith(genesisPin);
    await followSeedFloor(portsOver(crashed).ports, { seedCid: RECEIPT, seedFloor: SEED.cid });
    const staged2 = floorPinOf(crashed.doc(), NEXUS, BASE.cid).pin;
    expect(await checkoutHouse(crashed, "boot-n1").mount()).toBe(`cut-over-${staged2.manifest}`);
    const n2c = checkoutHouse(crashed, "boot-n2");
    const back = await n2c.mount();
    expect(back, "the prior floor's code mounts").toBe(`cut-over-${BASE.cid}`);
    const out = await n2c.settle(back);
    expect(out).toMatchObject({ act: "reverted" });
    expect(String((out as { settlement: { par: string } }).settlement.par)).toContain(STAGED_FLOOR_FAULTED_AT_BOOT);
    expect(floorPinOf(crashed.doc(), NEXUS, BASE.cid).pin.manifest).toBe(BASE.cid);
    // A house with no local floor keeps its genesis-code cut and records no attempt.
    const plain = homeWith(genesisPin);
    expect(await checkoutHouse(plain, "boot-1").mount()).toBe(`cut-over-${BASE.cid}`);
    expect(readFloorAttempt(plain.doc(), NEXUS)).toBeNull();
    info.mockRestore(); warn.mockRestore();
  });

  test("CONTROL: a shut floor key records no attempt and mounts the prior floor; its settle holds; a confirmed floor claims nothing and settles nothing", async () => {
    const home = homeWith(staged());
    const shut = portsOver(home, NEXUS, "vessel-locked").ports;
    expect(await claimStagedFloor(shut, staged(), "boot-1")).toMatchObject({ act: "unclaimed", mount: BASE.cid });
    expect(readFloorAttempt(home.doc(), NEXUS)).toBeNull();
    expect(await settleStagedFloor(shut, { source: "floor", manifest: BASE.cid }, "boot-1")).toMatchObject({ act: "held" });
    const done = homeWith(genesisPin);
    const { ports } = portsOver(done);
    expect(await claimStagedFloor(ports, genesisPin, "boot-1")).toEqual({ act: "none", mount: BASE.cid });
    expect(await settleStagedFloor(ports, { source: "floor", manifest: BASE.cid }, "boot-1")).toEqual({ act: "none" });
    expect(done.changes).toBe(0);
  });
  test("RED (pulama-browser K5): a keeper's admitted pins serve each mount — an accept no pin admits mounts genesis and names why; null admits as it reads", async () => {
    const accepted: FloorPin = { ...genesisPin, manifest: SEED.cid };
    const home = homeWith(accepted);
    const daemon = async () => ({ doc: () => home.doc() });
    const args = (admits?: (nexus: string, manifest: string) => boolean | null) => ({ daemon, islandDoc: () => undefined, pick: { nexus: NEXUS }, ...(admits ? { admits } : {}) });
    const info = (await import("vitest")).vi.spyOn(console, "info").mockImplementation(() => {});
    expect(await vesselFloorCid(args() as never), "no keeper: the accept mounts").toBe(SEED.cid);
    expect(await vesselFloorCid(args((n, m) => n === NEXUS && m === SEED.cid) as never), "an admitted pin mounts").toBe(SEED.cid);
    expect(await vesselFloorCid(args(() => false) as never), "an unadmitted accept mounts genesis").toBeNull();
    expect(info.mock.calls.some(([line]) => String(line).includes("floor-unadmitted"))).toBe(true);
    expect(await vesselFloorCid(args(() => null) as never), "no admission read yet: the accept mounts").toBe(SEED.cid);
    info.mockRestore();
  });
});

describe("the engine follows the holder (engine.follows.the-holder): a household's seed carries its engine, pinned by its core's hash", () => {
  /** The image seed's core: its bytes, its sha256, and the seed floor naming its fold as the engine. */
  const CORE = blob("tiddlywikicore-next");
  const OLD_CORE = blob("tiddlywikicore-record");
  const SEED_FOLLOW = manifestOf({ ...SEED.m, engine: computeEngineCid(CORE.sha256) });
  const ENGINE_ONLY = manifestOf({ ...BASE.m, engine: computeEngineCid(CORE.sha256) });
  const CADENCE = "a".repeat(64);
  const householdPorts = (home: ReturnType<typeof memoryHome>, cadence: string | null | undefined) => {
    const over = portsOver(home, NEXUS, null, cadence);
    for (const m of [SEED_FOLLOW, ENGINE_ONLY]) over.cas.set(m.cid, m.bytes);
    over.cas.set(CORE.sha256, CORE.bytes);
    return over;
  };

  test("RED: the stance reads off the charter's cadence: none (a household seed) follows; one, or an unread charter, holds", () => {
    expect(floorEngineStanceOf(null)).toBe("follow");
    expect(floorEngineStanceOf(CADENCE)).toBe("held");
    expect(floorEngineStanceOf(undefined)).toBe("held");
  });

  test("RED: a follow decision carries the seed's engine with its skins and names the engine a move, never held", () => {
    const d = decideFloorAdopt({ pin: genesisPin, base: BASE.m, seed: { cid: RECEIPT, manifest: SEED_FOLLOW.m }, engine: "follow" });
    expect(d).toMatchObject({ ok: true, moved: true, moves: ["plugins", "engine"], held: [] });
    if (!d.ok || !d.moved) throw new Error("follow adopt");
    expect(readFloorManifest(d.manifestBytes)).toEqual({ manifest: { ...BASE_CUT.manifest, plugins: OFFER2.cid, engine: SEED_FOLLOW.m.engine } });
    // An engine-only seed still moves a household: the skins stand same and the engine follows alone.
    expect(decideFloorAdopt({ pin: genesisPin, base: BASE.m, seed: { cid: RECEIPT, manifest: ENGINE_ONLY.m }, engine: "follow" })).toMatchObject({ ok: true, moved: true, moves: ["engine"] });
    // CONTROL: held, that same engine-only seed offers nothing past the base.
    expect(decideFloorAdopt({ pin: genesisPin, base: BASE.m, seed: { cid: RECEIPT, manifest: ENGINE_ONLY.m }, engine: "held" })).toMatchObject({ ok: true, moved: false });
  });

  test("RED: a household's boot follows the seed's engine: the pin's local floor names the seed's engine, its core pinned by hash", async () => {
    const home = memoryHome();
    const { ports } = householdPorts(home, null);
    const out = await followSeedFloor(ports, { seedCid: RECEIPT, seedFloor: SEED_FOLLOW.cid, seedCore: CORE.sha256 });
    expect(out).toMatchObject({ confirmed: false, adopt: { ok: true, moved: true, applied: true, moves: ["plugins", "engine"], held: [] } });
    const pin = floorPinOf(home.doc(), NEXUS, BASE.cid).pin;
    const bytes = await ports.fetchCas(pin.manifest);
    expect(bytes && readFloorManifest(bytes)).toEqual({ manifest: { ...BASE_CUT.manifest, plugins: OFFER2.cid, engine: SEED_FOLLOW.m.engine } });
    expect(readFloorFollowed(home.doc(), NEXUS)).toBe(RECEIPT);
  });

  test("RED: the core hash pin refuses a household follow whose core folds elsewhere, names none, or reads no bytes hashing to it; nothing moves, nothing marks", async () => {
    for (const [seedCore, drop] of [[OLD_CORE.sha256, false], [null, false], [CORE.sha256, true]] as const) {
      const home = memoryHome();
      const { ports, cas } = householdPorts(home, null);
      if (drop) cas.set(CORE.sha256, OLD_CORE.bytes);
      const out = await followSeedFloor(ports, { seedCid: RECEIPT, seedFloor: SEED_FOLLOW.cid, seedCore });
      expect(out).toMatchObject({ adopt: { ok: false, refusal: "floor-engine-unpinned" } });
      expect(home.changes).toBe(0);
      expect(readFloorFollowed(home.doc(), NEXUS)).toBeNull();
    }
  });

  test("CONTROL: a cadence Nexus, or one whose charter reads unread, holds the engine at the base while the skins follow", async () => {
    for (const cadence of [CADENCE, undefined]) {
      const home = memoryHome();
      const { ports } = householdPorts(home, cadence);
      const out = await followSeedFloor(ports, { seedCid: RECEIPT, seedFloor: SEED_FOLLOW.cid, seedCore: CORE.sha256 });
      expect(out).toMatchObject({ adopt: { ok: true, moved: true, applied: true, moves: ["plugins"], held: ["engine"] } });
      const bytes = await ports.fetchCas(floorPinOf(home.doc(), NEXUS, BASE.cid).pin.manifest);
      expect(bytes && readFloorManifest(bytes)).toEqual({ manifest: { ...BASE_CUT.manifest, plugins: OFFER2.cid } });
    }
  });

  test("RED: the boot serves the image seed's core where the floor names its engine and the CAS holds its bytes; else the founding record's", () => {
    const holds = (core: string) => core === CORE.sha256;
    const followed = computeEngineCid(CORE.sha256);
    expect(servedEngineCore({ floorEngine: followed, recordCore: OLD_CORE.sha256, seedCore: CORE.sha256, holds })).toEqual({ core: CORE.sha256, source: "followed" });
    expect(servedEngineCore({ floorEngine: computeEngineCid(OLD_CORE.sha256), recordCore: OLD_CORE.sha256, seedCore: CORE.sha256, holds })).toEqual({ core: OLD_CORE.sha256, source: "record" });
    expect(servedEngineCore({ floorEngine: null, recordCore: OLD_CORE.sha256, seedCore: CORE.sha256, holds })).toEqual({ core: OLD_CORE.sha256, source: "record" });
    // CONTROL: bytes out of reach, or a seed core that folds elsewhere, serve the record (the mount then reads engine-moved).
    expect(servedEngineCore({ floorEngine: followed, recordCore: OLD_CORE.sha256, seedCore: CORE.sha256, holds: () => false })).toEqual({ core: OLD_CORE.sha256, source: "record" });
    expect(servedEngineCore({ floorEngine: followed, recordCore: OLD_CORE.sha256, seedCore: OLD_CORE.sha256, holds })).toEqual({ core: OLD_CORE.sha256, source: "record" });
  });
});
