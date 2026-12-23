import { describe, expect, test } from "vitest";
import { buildGenesisDoc, genesisCasManifestFromSeed, computeEngineCid, verifyGenesisArtifact, type GenesisPluginEntry } from "../src/genesis-doc.js";
import { bootSetPluginCids } from "../src/cas.js";
import { sha256HexBytesSync } from "../src/crypto.js";
import { cutFloor, floorCutMembers } from "../src/floor-manifest.js";
import { openFloorEnvelope } from "../src/floor-envelope.js";
import { resolveFloorWhole, signFloorOffering } from "../src/floor-offering.js";
import { carriedFloorOf, decideFloorAdopt, genesisFloorPin } from "../src/floor-pin.js";
import { seatedCharter } from "./charter-fixture.js";
import { PAGE, PLUGIN, PLUGIN_TEXT, releaseFloor, releaseFor } from "./release-floor-fixture.js";

describe("the package's offline floor inventory", () => {
  test("the seed ships each index and every envelope by CID, and no floor body joins the boot plugins", async () => {
    const coreBlob = new TextEncoder().encode("core");
    const blob = new TextEncoder().encode(PLUGIN_TEXT);
    const plugin: GenesisPluginEntry = { id: PLUGIN, version: "unknown", sha256: sha256HexBytesSync(blob), blob, mimeType: "application/json", kind: "plugin" };
    const offering = await signFloorOffering({ seed: new Uint8Array(32).fill(28), blobs: [{ id: plugin.id, ...(plugin.version === undefined ? {} : { version: plugin.version }), sha256: plugin.sha256,
      provenance: { source: "https://example.test", commit: "0".repeat(40), path: "plugin.json", licence: "MIT" } }] });
    const cut = cutFloor({ engine: computeEngineCid(sha256HexBytesSync(coreBlob)), plugins: offering.cid, bags: {
      ledger: { [PAGE]: { tiddler: { title: PAGE, text: "package canon" } } },
      lararium: { [PLUGIN]: { tiddler: { title: PLUGIN, text: PLUGIN_TEXT, "plugin-type": "plugin" } } },
    } });
    const artifact = buildGenesisDoc({ actorSeed: "11".repeat(32), coreBlob, coreVersion: "1", plugins: [plugin], floor: { ...cut, offering } });
    expect(() => verifyGenesisArtifact(artifact)).not.toThrow();
    // The mirror's road (node mirrorGenesisCasFs, browser fetchGenesisCasToOpfs): each envelope an index names rests as its own CAS entry.
    const inventory = genesisCasManifestFromSeed(artifact.seed).blobs;
    const cas = new Map(artifact.casEntries.map((b) => [b.cid, b.bytes]));
    const shipped = new Set([...inventory.map((b) => b.cid), ...cas.keys()]);
    for (const member of floorCutMembers(cut).envelopes) expect(cas.get(member.cid)).toEqual(member.bytes);
    expect(bootSetPluginCids(artifact.seed.blobs)).toEqual([plugin.sha256]);
    const whole = await resolveFloorWhole(cut.manifestCid, async (cid) => shipped.has(cid) ? cas.get(cid) ?? null : null, { required: [PLUGIN] });
    expect(whole).toHaveProperty("members");
    for (const [slug, text] of [["ledger", "package canon"], ["lararium", PLUGIN_TEXT]]) {
      const envelope = cut.bags[slug!]!.envelopes[0]!;
      expect(openFloorEnvelope(cas.get(envelope.cid)!, envelope.cid).tiddler.text).toBe(text);
    }
  });

  test("local plugin adoption retains the base's indexes", () => {
    const base = releaseFloor("accepted canon");
    const seed = releaseFloor("image canon");
    const out = decideFloorAdopt({ pin: genesisFloorPin("nexus", base.manifestCid), base: base.manifest,
      seed: { cid: seed.manifestCid, manifest: { ...seed.manifest, plugins: "a".repeat(64) } }, engine: "held" });
    expect(out).toMatchObject({ ok: true, moved: true, manifest: { records: base.manifest.records } });
  });

  test("a carried release retains and stages the head's indexes and every envelope", async () => {
    const charter = await seatedCharter({ seats: 3, threshold: 1 });
    const genesis = releaseFloor("baked"), next = releaseFloor("carried"), release = await releaseFor(charter, next);
    const cas = new Map([...genesis.cas, ...next.cas]);
    const staged: string[] = [];
    const out = await carriedFloorOf({ nexus: charter.aid, genesisManifest: genesis.manifestCid, requiredBlobIds: [PLUGIN],
      entries: async () => [{ keyCid: release.cid, record: release }], fetchCas: async (cid) => cas.get(cid) ?? null,
      stage: async (blobs) => { for (const blob of blobs) { cas.set(blob.cid, blob.bytes); staged.push(blob.cid); } } });
    expect(out?.cid).toBe(next.manifestCid);
    expect(new Set(staged)).toEqual(new Set(next.cas.keys()));
  });
});
