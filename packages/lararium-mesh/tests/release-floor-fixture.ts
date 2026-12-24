import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { sha256HexBytesSync } from "../src/crypto.js";
import { cutFloor, floorCutMembers } from "../src/floor-manifest.js";
import { signFloorOffering } from "../src/floor-offering.js";
import { assembleFloorRelease, openFloorReleaseBody } from "../src/floor-release.js";
import type { FloorPinPorts } from "../src/floor-pin.js";
import type { SeatedCharter } from "./charter-fixture.js";

export const PAGE = "lar:///ha.ka.ba/lares/docs/release-page";
export const PLUGIN = "$:/plugins/release/offline";
export const PLUGIN_TEXT = JSON.stringify({ tiddlers: { "$:/release-module": { title: "$:/release-module", text: "exports.value = 42;" } } });
const code = new TextEncoder().encode(PLUGIN_TEXT);
const offered = await signFloorOffering({ seed: new Uint8Array(32).fill(27), blobs: [{
  id: PLUGIN, version: "unknown", sha256: sha256HexBytesSync(code),
  provenance: { source: "https://example.test", commit: "0".repeat(40), path: "plugin.json", licence: "MIT" },
}] });

export function releaseFloor(text: string) {
  const cut = cutFloor({ engine: "e".repeat(64), plugins: offered.cid, bags: {
    ledger: { [PAGE]: { tiddler: { title: PAGE, text, tags: ["release"] } } },
    lararium: { [PLUGIN]: { tiddler: { title: PLUGIN, text: PLUGIN_TEXT, "plugin-type": "plugin", type: "application/json" } } },
  } });
  const members = floorCutMembers(cut);
  const cas = new Map([...members.mount, ...members.envelopes, { cid: offered.cid, bytes: offered.bytes }, { cid: sha256HexBytesSync(code), bytes: code }].map((b) => [b.cid, b.bytes]));
  return { ...cut, cas };
}

export async function releaseFor(c: SeatedCharter, floor: ReturnType<typeof releaseFloor>, prior: string | null = null) {
  const [steward] = await c.signers([0]);
  return assembleFloorRelease({ body: openFloorReleaseBody({ nexus: c.aid, epoch: c.head.epochCid, prior, manifest: floor.manifestCid }),
    lineage: c.chain, manifestBytes: floor.manifestBytes, steward: steward!, approvers: [...await c.signers()] });
}

export function releaseHome(doc: LarDoc = emptyLarDoc()) {
  return { writes: 0, doc: () => doc, change(fn: (draft: LarDoc) => void) { this.writes++; fn(doc); } };
}

export function releasePorts(nexus: string, genesis: string, home: ReturnType<typeof releaseHome>, remote: Map<string, Uint8Array>, entries: FloorPinPorts["entries"]) {
  const local = new Map<string, Uint8Array>();
  const events: string[] = [];
  const ports: FloorPinPorts = { nexus, genesisManifest: genesis, home, floorKey: () => null, requiredBlobIds: [PLUGIN], entries,
    fetchCas: async (cid) => local.get(cid) ?? remote.get(cid) ?? null,
    stage: async (blobs) => { for (const blob of blobs) { events.push(`stage:${blob.cid}`); local.set(blob.cid, blob.bytes); } },
    mount: { floorSwap: true, swap: async (cid) => { events.push(`swap:${cid}`); }, alert: () => { throw new Error("unexpected alert"); } },
  };
  return { ports, local, events };
}
