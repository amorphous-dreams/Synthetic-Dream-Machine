/**
 * CANON FLOWS TO EVERY FACE (lar:///ha.ka.ba/kahua/memory/work/canon-flows, operator 2026-12-03: "I thought we had seemsless
 * canon/plugin bumps working"). Face h1 stands outside the Kahu cabal, so the raise's canon follow lays nothing there: h1 reads
 * house canon off the floor the vessel pin mounts. Two joints held that floor still: the develop bake CARRIED the founding
 * snapshots byte for byte (a canon edit moved no genesis byte), and the seed follow adopted the image's plugins alone over the
 * pin's base snapshots. This file walks the one raise path whole, in a test house held in memory:
 *
 *   the develop bake cuts canon (`cutGenesisFloor`) -> the image's seed names that floor -> the boot's seed follow
 *   (`followSeedFloor`) adopts it -> the mount reads the pin (`floorCidToMount`) -> an h1-shaped wiki's oracle read face
 *   (`floorRecordsFor`, `floorReadFace`) answers the changed meme.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let fixtureFiles: string[] = [];
vi.mock("@lararium/tw5", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@lararium/tw5")>();
  return { ...actual, carrierFiles: () => [...fixtureFiles] };
});
import { forgetCarrierFiles } from "@lararium/tw5";
import * as genesisFloor from "../src/genesis-floor.js";
import { cutGenesisFloor } from "../src/genesis-floor.js";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { sha256HexBytesSync, utf8Bytes } from "@lararium/mesh/crypto";
import { floorReadFace, floorRecordsFor } from "@lararium/mesh/floor-manifest";
import { resolveFloorWhole, signFloorOffering } from "@lararium/mesh/floor-offering";
import { floorCidToMount, followSeedFloor, type FloorPinPorts } from "@lararium/mesh/floor-pin";
import { LARES_MEMETIC_WIKITEXT_PLUGIN_URI } from "@lararium/mesh/lar-uris";

const REPO = new URL("../../..", import.meta.url).pathname;
const WEAVE = "lar:///ha.ka.ba/lares/api/pono/weave";
const realA = readFileSync(join(REPO, "bags/lares/ha.ka.ba/lares/ref/RFC-2119.mem"), "utf8");
const weave = readFileSync(join(REPO, "bags/lares/ha.ka.ba/lares/api/pono/weave.mem"), "utf8");
const NEXUS = "nexus-test-house";

let root = "";
afterEach(() => { if (root) rmSync(root, { recursive: true, force: true }); root = ""; fixtureFiles = []; forgetCarrierFiles(); });

/** A checkout whose lares bag holds `carriers` (each placed at the path its title spells). */
function checkout(carriers: string[]): string {
  if (!root) root = mkdtempSync(join(tmpdir(), "canon-flows-"));
  rmSync(join(root, "bags"), { recursive: true, force: true });
  fixtureFiles = carriers.map((source) => {
    const title = /^```toml meta\n[\s\S]*?title\s*=\s*"([^"]+)"/m.exec(source)![1]!;
    const rel = `bags/lares/${title.slice("lar:///".length)}.mem`;
    mkdirSync(join(root, rel, ".."), { recursive: true });
    writeFileSync(join(root, rel), source);
    return rel;
  });
  mkdirSync(join(root, "bags", "lararium"), { recursive: true });
  forgetCarrierFiles(root);
  return root;
}

describe("canon flows to every face: one raise path carries a changed canon meme to an h1-shaped face", () => {
  test("RED: the develop bake cuts the floor from canon; the carry-forward path stands burned", () => {
    expect(Object.keys(genesisFloor)).not.toContain("carryGenesisFloor");
    const script = readFileSync(join(REPO, "packages/lararium-node/scripts/build-genesis-island.ts"), "utf8");
    expect(script).not.toMatch(/carryGenesisFloor|--release|releaseBake/);
    expect(script).toMatch(/cutGenesisFloor\(\{ repoRoot: REPO_ROOT/);
    const pkg = JSON.parse(readFileSync(join(REPO, "packages/lararium-node/package.json"), "utf8")) as { scripts: Record<string, string> };
    expect(pkg.scripts).not.toHaveProperty("build:genesis-release");
  });

  test("RED: a canon meme laid on develop after the founding reaches an h1-shaped wiki's oracle read face after one seed follow (CONTROL: the founding floor answers nothing for it)", async () => {
    const engine = "e".repeat(64);
    const grammar = utf8Bytes(JSON.stringify({ title: LARES_MEMETIC_WIKITEXT_PLUGIN_URI }));
    const offering = await signFloorOffering({ seed: new Uint8Array(32).fill(7), blobs: [{
      id: LARES_MEMETIC_WIKITEXT_PLUGIN_URI, version: "1", sha256: sha256HexBytesSync(grammar),
      provenance: { source: "lar:///ha.ka.ba/lararium/genesis", commit: "0".repeat(64), path: "genesis/cas/x", licence: "MIT" },
    }] });
    // The founding: the checkout before the weave landed. The develop bake after: the weave stands in canon; NO plugin moved.
    const founding = cutGenesisFloor({ repoRoot: checkout([realA]), engine, plugins: offering.cid });
    const develop = cutGenesisFloor({ repoRoot: checkout([realA, weave]), engine, plugins: offering.cid });
    expect(develop.manifestCid).not.toBe(founding.manifestCid);
    expect(develop.manifest.plugins).toBe(founding.manifest.plugins);

    // The vessel CAS: the founding floor, plus the image's genesis CAS the boot mirrors in (`mirrorGenesisCasFs`).
    const cas = new Map<string, Uint8Array>([[offering.cid, offering.bytes], [sha256HexBytesSync(grammar), grammar]]);
    for (const cut of [founding, develop]) {
      cas.set(cut.manifestCid, cut.manifestBytes);
      for (const snap of Object.values(cut.snapshots)) cas.set(snap.cid, snap.bytes);
    }
    const state: LarDoc = emptyLarDoc();
    const ports: FloorPinPorts = {
      home: { doc: () => state, change: (fn) => { fn(state); } },
      nexus: NEXUS, genesisManifest: founding.manifestCid, requiredBlobIds: [LARES_MEMETIC_WIKITEXT_PLUGIN_URI],
      rows: async () => [], fetchCas: async (cid) => cas.get(cid) ?? null,
      stage: async (blobs) => { for (const b of blobs) cas.set(b.cid, b.bytes); },
      mount: { floorSwap: false, alert: () => {} },
    };
    const h1Reads = async (): Promise<string | null> => {
      const { cid } = floorCidToMount({ stateDoc: state, nexus: NEXUS, genesis: founding.manifestCid });
      const floor = await resolveFloorWhole(cid!, async (c) => cas.get(c) ?? null, { required: [LARES_MEMETIC_WIKITEXT_PLUGIN_URI] });
      if ("refusal" in floor) throw new Error(`${floor.refusal}: ${floor.reason}`);
      // h1 wears no system-canon wiki of its own: the lares snapshot rides every wiki's oracle face (`floorAdmits`).
      const face = floorReadFace({ rows: floorRecordsFor(floor, "engineer") });
      const record = await face.get(WEAVE);
      return typeof record?.tiddler.text === "string" ? record.tiddler.text : null;
    };

    expect(await h1Reads()).toBeNull();
    const out = await followSeedFloor(ports, { seedCid: "5".repeat(64), seedFloor: develop.manifestCid });
    expect(out.adopt).toMatchObject({ ok: true, moved: true, applied: true });
    // The weave's root row now answers on the h1-shaped wiki, its text the develop cut carried.
    expect(await h1Reads()).toEqual(expect.stringContaining("lar:///ha.ka.ba/lares/ref/RFC-2119"));
  });
});
