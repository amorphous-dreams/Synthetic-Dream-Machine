/**
 * house-floor-carries-the-staged-pin — A CHECKOUT HOUSE WITH A STAGED PIN, BOOT BY BOOT (floor.road.reads-whole).
 *
 * floor.mounts.what-it-stages cured the checkout house's mount (a staged local floor claims its attempt, and the house floor re-cuts
 * its canon over that floor's code), and named its own gap: the vessel's half (the code the house floor carries, the cut -> floor map
 * the boot's settle reads) stood as closures inside the vessel's open, reached by typecheck alone. That half now stands as one seam
 * (`house-floor`), and this witness drives it as the vessel binds it: a REAL checkout cut (`cutCheckoutFloor`, every member staged
 * in one CAS), the REAL seed follow, mount pick and par settlement (`@lararium/mesh/floor-pin`), one fresh `houseFloor` per boot over
 * one daemon document and one floor dir, as the house's boots stand them.
 *
 *   · the staging boot itself: the follow stages, the mount claims and the house floor's own manifest carries the seed's plugins
 *     over the base's engine; par confirms; a later boot carries the confirmed floor's code and settles nothing;
 *   · crash safety: staged at N, N+1 claims and never settles, N+2 mounts the prior code and its settle reverts by name;
 *   · the hints' re-cut after the claim rides the carried code, and its cut still reads as the staged floor for the settle.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let fixtureFiles: string[] = [];
vi.mock("@lararium/tw5", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@lararium/tw5")>();
  return { ...actual, carrierFiles: () => [...fixtureFiles] };
});
import { forgetCarrierFiles } from "@lararium/tw5";
import { frameCarrier } from "@lararium/memetic-frame";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { sha256HexBytesSync, utf8Bytes } from "@lararium/mesh/crypto";
import { FLOOR_MANIFEST_FORMAT, floorManifestBytes, readFloorManifest, type FloorManifest } from "@lararium/mesh/floor-manifest";
import { signFloorOffering } from "@lararium/mesh/floor-offering";
import {
  FLOOR_PIN_KIND, STAGED_FLOOR_FAULTED_AT_BOOT, floorPinOf, followSeedFloor, readFloorAttempt, settleStagedFloor, vesselFloorCid, writeFloorPin,
  type FloorPin, type FloorPinPorts,
} from "@lararium/mesh/floor-pin";
import { LARES_MEMETIC_WIKITEXT_PLUGIN_URI } from "@lararium/mesh/lar-uris";
import { cutCheckoutFloor, floorCodeFieldsOf, readCheckoutFloorMember, restampCheckoutFloor } from "../src/checkout-floor.js";
import { houseFloor, type HouseFloor } from "../src/house-floor.js";

const NEXUS = "nexus-house-floor";
const provenance = { source: "https://example.test", commit: "0".repeat(40), path: "p.json", licence: "MIT" };
const blob = (label: string) => { const bytes = utf8Bytes(JSON.stringify({ label })); return { bytes, sha256: sha256HexBytesSync(bytes) }; };
const G1 = blob("grammar-genesis"), G2 = blob("grammar-seed");
const offerOf = (b: { sha256: string }) => signFloorOffering({ seed: new Uint8Array(32).fill(7), blobs: [{ id: LARES_MEMETIC_WIKITEXT_PLUGIN_URI, version: "1", sha256: b.sha256, provenance }] });
const OFFER1 = await offerOf(G1), OFFER2 = await offerOf(G2);
const ENGINE = "e".repeat(64);
/** The genesis code: the code every boot's cut stands on before any local floor. */
const GENESIS_CODE = { engine: ENGINE, plugins: OFFER1.cid };
const RECEIPT = "5".repeat(64);

const carrierOf = (uri: string, body: string): string => frameCarrier({ head: { uri }, body: ["```toml meta", `title = "${uri}"`, 'type  = "text/memetic-wikitext+tiddlywiki"', "```", "", "<<~ ahu slot=`#/head`>>", "", body, "", "<<~/ahu>>"].join("\n") });
let root = "";
afterEach(() => { if (root) rmSync(root, { recursive: true, force: true }); root = ""; fixtureFiles = []; forgetCarrierFiles(); vi.restoreAllMocks(); });

function place(bag: string, source: string): string {
  const title = /^```toml meta\n[\s\S]*?^title\s*=\s*"([^"]+)"/m.exec(source)![1]!;
  const rel = `bags/${bag}/${title.slice("lar:///".length)}.mem`;
  mkdirSync(join(root, rel, ".."), { recursive: true });
  writeFileSync(join(root, rel), source);
  return rel;
}

/** One house: a checkout, its floor dir, one runtime CAS (the vessel's `cidDir`), one daemon document. */
function standHouse() {
  root = mkdtempSync(join(tmpdir(), "house-floor-"));
  fixtureFiles = [place("lararium", carrierOf("lar:///ha.ka.ba/lares/ref/RFC-2119", "A reference meme.")), place("lararium", carrierOf("lar:///ha.ka.ba/lararium/keyhive/event-store", "The keyhive's event store."))];
  forgetCarrierFiles(root);
  const casDir = join(root, "house", "cas");
  const cas = new Map<string, Uint8Array>([[OFFER1.cid, OFFER1.bytes], [OFFER2.cid, OFFER2.bytes], [G1.sha256, G1.bytes], [G2.sha256, G2.bytes]]);
  const stage = (members: readonly { cid: string; bytes: Uint8Array }[]): void => { for (const m of members) cas.set(m.cid, m.bytes); };
  let reads = 0;
  const cut = (code: { engine: string; plugins: string }, known: readonly string[] | null) => {
    reads += 1;
    return cutCheckoutFloor({ repoRoot: root, casDir, ...code, ...(known ? { known } : {}), stage });
  };
  // GENESIS: the founding floor is the checkout cut over the genesis code; the seed's floor moves the engine and the plugins.
  const genesis = cut(GENESIS_CODE, null).manifestCid;
  const seedManifest: FloorManifest = { format: FLOOR_MANIFEST_FORMAT, engine: "f".repeat(64), plugins: OFFER2.cid, records: { lararium: "d".repeat(64) } };
  const seedBytes = floorManifestBytes(seedManifest);
  const seedFloor = sha256HexBytesSync(seedBytes);
  cas.set(seedFloor, seedBytes);
  const doc: LarDoc = emptyLarDoc();
  const home = { doc: () => doc, change: (fn: (d: LarDoc) => void) => { fn(doc); } };
  const genesisPin: FloorPin = { kind: FLOOR_PIN_KIND, nexus: NEXUS, release: null, manifest: genesis, took: [] };
  writeFloorPin(doc, genesisPin);
  const ports: FloorPinPorts = {
    home, nexus: NEXUS, floorKey: () => null, genesisManifest: genesis, requiredBlobIds: [LARES_MEMETIC_WIKITEXT_PLUGIN_URI],
    entries: async () => [], fetchCas: async (cid) => cas.get(cid) ?? null,
    stage: async (blobs) => { for (const b of blobs) cas.set(b.cid, b.bytes); },
    mount: { floorSwap: false, alert: () => {} },
  };
  /** One boot as the vessel stands it: a fresh house floor over the genesis code, the mount, and the daemon's par settlement. */
  const boot = async (id: string) => {
    const house: HouseFloor = houseFloor({ cut, stands: () => false, restamp: (standing, code) => restampCheckoutFloor(standing, { casDir, ...code, stage }), codeOf: (m) => floorCodeFieldsOf(cas.get(m) ?? null), log: { info: () => {}, warn: () => {} } });
    house.boot(GENESIS_CODE);
    const mount = () => vesselFloorCid({
      daemon: async () => home, islandDoc: () => undefined, pick: { nexus: NEXUS }, source: "checkout", house: () => house.cid(),
      attempt: { boot: id, floorKey: () => null }, houseCode: (m) => house.carry(m),
    });
    const settle = async (mounted: string | null) => await settleStagedFloor(ports, mounted === null ? null : { source: "floor", manifest: house.floorOf(mounted) }, id);
    return { house, mount, settle };
  };
  const pluginsOf = (cid: string | null): string | null => {
    const bytes = cid === null ? null : cas.get(cid) ?? readCheckoutFloorMember(casDir, cid);
    const read = bytes ? readFloorManifest(bytes) : null;
    return read && "manifest" in read ? read.manifest.plugins : null;
  };
  return { genesis, seedFloor, ports, boot, pluginsOf, home, reads: () => reads };
}

describe("a checkout house with a staged pin, boot by boot, through the vessel's house floor seam", () => {
  test("the staging boot mounts the seed's plugins over the base engine and par confirms; a later boot carries the confirmed code and settles nothing", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const h = standHouse();
    const n = await h.boot("boot-n");
    expect(h.pluginsOf(n.house.cid()), "before the follow the house floor carries the genesis code").toBe(OFFER1.cid);
    // The boot's order: the follow runs before the first mount.
    expect(await followSeedFloor(h.ports, { seedCid: RECEIPT, seedFloor: h.seedFloor })).toMatchObject({ adopt: { ok: true, moved: true, held: ["engine"] } });
    const staged = floorPinOf(h.home.doc(), NEXUS, h.genesis).pin;
    expect(staged.local?.state).toBe("staged");
    const read = h.reads();
    const mounted = await n.mount();
    expect(h.reads(), "the carry reads no canon again").toBe(read);
    expect(mounted, "the mount names the house floor's re-cut, never the genesis-code cut").not.toBe(h.genesis);
    expect(h.pluginsOf(mounted), "the house floor's own manifest carries the seed's plugins").toBe(OFFER2.cid);
    expect(n.house.carrying()).toBe(staged.manifest);
    expect(n.house.floorOf(mounted!), "the settle reads the cut as standing on the staged floor").toBe(staged.manifest);
    expect(readFloorAttempt(h.home.doc(), NEXUS)).toMatchObject({ floor: staged.manifest, boot: "boot-n" });
    expect(await n.settle(mounted)).toMatchObject({ act: "confirmed", settlement: { par: "par", stands: staged.manifest } });
    // THE HINTS' RE-CUT after the claim rides the carried code, and its cut reads as the staged floor too.
    const hinted = n.house.recut(n.house.paths());
    n.house.moved(hinted);
    expect(hinted.manifestCid, "a whole re-cut over the same canon names the very floor the carry named").toBe(mounted);
    expect(h.pluginsOf(hinted.manifestCid)).toBe(OFFER2.cid);
    expect(n.house.floorOf(hinted.manifestCid)).toBe(staged.manifest);
    // A LATER BOOT: the confirmed local floor claims nothing, its code still rides, and the settle finds nothing staged.
    const later = await h.boot("boot-later");
    const again = await later.mount();
    expect(h.pluginsOf(again)).toBe(OFFER2.cid);
    expect(await later.settle(again)).toEqual({ act: "none" });
  });

  test("crash safety: staged at N, N+1 claims and dies before par, N+2 mounts the prior code and its settle reverts by name", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const h = standHouse();
    await followSeedFloor(h.ports, { seedCid: RECEIPT, seedFloor: h.seedFloor });
    const staged = floorPinOf(h.home.doc(), NEXUS, h.genesis).pin;
    const n1 = await h.boot("boot-n1");
    expect(h.pluginsOf(await n1.mount())).toBe(OFFER2.cid);
    // boot-n1 dies here: no settle.
    const n2 = await h.boot("boot-n2");
    const back = await n2.mount();
    expect(back, "the prior floor's code: the genesis-code cut").toBe(h.genesis);
    expect(n2.house.floorOf(back!), "the settle reads the genesis floor the prior names").toBe(h.genesis);
    const out = await n2.settle(back);
    expect(out).toMatchObject({ act: "reverted" });
    expect(String((out as { settlement: { par: string } }).settlement.par)).toContain(STAGED_FLOOR_FAULTED_AT_BOOT);
    expect(floorPinOf(h.home.doc(), NEXUS, h.genesis).pin.manifest).toBe(h.genesis);
    expect(staged.manifest).not.toBe(h.genesis);
    // The next boot after the revert stands on the genesis code and never re-follows the reverted seed.
    expect(await followSeedFloor(h.ports, { seedCid: RECEIPT, seedFloor: h.seedFloor })).toEqual({ already: true });
    const n3 = await h.boot("boot-n3");
    expect(await n3.mount()).toBe(h.genesis);
  });

  test("CONTROL: a house with no local floor keeps its genesis-code cut, records no attempt, and carries nothing", async () => {
    const h = standHouse();
    const b = await h.boot("boot-1");
    expect(await b.mount()).toBe(h.genesis);
    expect(readFloorAttempt(h.home.doc(), NEXUS)).toBeNull();
    expect(b.house.carrying()).toBeNull();
    expect(await b.settle(h.genesis)).toEqual({ act: "none" });
  });
});
