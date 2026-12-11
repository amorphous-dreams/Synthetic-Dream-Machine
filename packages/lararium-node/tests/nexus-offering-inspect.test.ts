/**
 * Red-first receiver boundary: inspect one exact offering, with local bytes only, through the store's one holder.
 *
 * The inspection reads the board off the holder's Repo and never shuts that Repo down: run as a door entry inside a
 * standing vessel, the Repo it reads IS the vessel's own, and its peers keep syncing after the entry answers.
 */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
import { afterEach, describe, expect, vi } from "vitest";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Repo, type AutomergeUrl } from "@automerge/automerge-repo";
import { MessageChannelNetworkAdapter } from "@automerge/automerge-repo-network-messagechannel";
import { restEvery, restingRepo } from "./resting-repo.js";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { materializeSharedLarDoc, crossroadsDocUrl } from "@lararium/mesh/deterministic-doc";
import { offeringAnnounceKey, writeOfferingAnnounce } from "@lararium/mesh/offering-announce";
import {
  computePluginsCid,
  GENESIS_CID_ENGINE_TIDDLER,
  GENESIS_CID_GRAMMAR_TIDDLER,
  GENESIS_CID_PLUGINS_TIDDLER,
  type GenesisSeed,
} from "@lararium/mesh/genesis-doc";
import { generateOrLoadPersonaGroupRoot, generateOrLoadVesselIdentity, loadVesselVerifyingKey } from "../src/node-vessel-identity.js";
import { runNexusPublishPlugins } from "../src/commands/nexus-publish.js";
import { runNexusInspectOffering, NexusOfferingInspectError } from "../src/commands/nexus-offering-inspect.js";
import { larDataDir } from "../src/vessel-paths.js";
import { storeDoorReactors } from "../src/store-door-verbs.js";
import { direct } from "./direct-store.js";
import { tiddlerText } from "@lararium/mesh/base-doc";
import { scratchRoot as root, it } from "./support/scratch-fixture.js";


afterEach(async () => {
  // Every Repo this suite opened rests (its adapter closed) before the directory leaves: no save of theirs can land after.
  await restEvery();

});

/** An UNSIGNED offering source directory — `offering.json` plus the one blob's bytes beside it
 *  (H3, F2-3: `runNexusPublishPlugins` reads a local `--source` dir, never genesis). */
function seedOfferingSource(): { dir: string; cid: string; bytes: Uint8Array } {
  const dir = join(root, "offering-source");
  mkdirSync(dir, { recursive: true });
  const bytes = new TextEncoder().encode("good plugin bytes");
  const sha256 = sha256HexBytesSync(bytes);
  const descriptor = {
    blobs: [{
      id: "$:/plugins/example/one", version: "alpha", sha256,
      provenance: { source: "https://example.test/example-one", commit: "a".repeat(40), path: "plugins/example/one", licence: "MIT" },
      file: "plugin.bin",
    }],
  };
  writeFileSync(join(dir, "offering.json"), JSON.stringify(descriptor));
  writeFileSync(join(dir, "plugin.bin"), bytes);
  return { dir, cid: sha256, bytes };
}

/** A minimal, READABLE genesis seed (M-d: an absent genesis now refuses `boot-set-unknown` rather
 *  than failing open, so every publish here needs one). No blobs — never collides with a test's
 *  own synthetic offering ids. */
function seedMinimalGenesis(): void {
  const genesisDir = join(root, "genesis");
  mkdirSync(genesisDir, { recursive: true });
  const seed: GenesisSeed = {
    format: "lararium-genesis-seed", actorSeed: "actor-seed",
    blobs: {},
    tiddlers: {
      [GENESIS_CID_ENGINE_TIDDLER]: { tiddler: { cid: "e".repeat(64) } },
      [GENESIS_CID_GRAMMAR_TIDDLER]: { tiddler: { cid: "b".repeat(64) } },
      [GENESIS_CID_PLUGINS_TIDDLER]: { tiddler: { cid: computePluginsCid([]) } },
    },
  };
  writeFileSync(join(genesisDir, "seed.json"), JSON.stringify(seed));
}

async function stand(): Promise<void> {
  seedMinimalGenesis();
  await generateOrLoadVesselIdentity({ placeFoundingCard: { readBack: async () => {} } });
  await generateOrLoadPersonaGroupRoot(0);
}

describe("runNexusInspectOffering — bounded local receiver", () => {
  it("verifies one board gift and reports held/missing local bytes without consulting Antigen", async () => {
    const { dir, cid, bytes } = seedOfferingSource();
    await stand();
    const offered = await direct(runNexusPublishPlugins)({ source: dir, storageDir: larDataDir() });
    expect(offered.offering.blobs[0]?.sha256).toMatch(/^[0-9a-f]{64}$/);
    mkdirSync(join(larDataDir(), "cas"), { recursive: true });
    writeFileSync(join(larDataDir(), "cas", cid), bytes);
    const seedBefore = readFileSync(join(dir, "offering.json"));
    const filesBefore = readdirSync(larDataDir(), { recursive: true }).sort();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const result = await direct(runNexusInspectOffering)({ offeringCid: offered.offeringCid, storageDir: larDataDir(), casDir: join(larDataDir(), "cas") });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
    expect(result.verification.ok).toBe(true);
    expect(result.transport).toEqual({ status: "complete", source: "local-publication-board", remoteFetch: false });
    expect(result.inspection).toEqual({ status: "verified", byteStatus: "complete", adoption: "not-requested" });
    expect(result.bytes.held).toEqual([cid]);
    expect(result.bytes.missing).toEqual([]);
    expect(result.bytes.invalid).toEqual([]);
    expect(result.antigen).toEqual({ status: "unavailable", reason: "not-configured" });
    expect(readFileSync(join(dir, "offering.json"))).toEqual(seedBefore);
    expect(readdirSync(larDataDir(), { recursive: true }).sort()).toEqual(filesBefore);

    writeFileSync(join(larDataDir(), "cas", cid), Buffer.from("wrong bytes"));
    const corrupt = await direct(runNexusInspectOffering)({ offeringCid: offered.offeringCid, storageDir: larDataDir(), casDir: join(larDataDir(), "cas") });
    expect(corrupt.inspection.byteStatus).toBe("invalid");
    expect(corrupt.bytes.invalid).toEqual([cid]);

    rmSync(join(larDataDir(), "cas", cid));
    const missing = await direct(runNexusInspectOffering)({ offeringCid: offered.offeringCid, storageDir: larDataDir(), casDir: join(larDataDir(), "cas") });
    expect(missing.inspection.byteStatus).toBe("partial");
    expect(missing.bytes.missing).toEqual([cid]);
  });

  it("refuses unknown CID and does not mint a blank publication board", async () => {
    await stand();
    const storage = larDataDir();
    await expect(direct(runNexusInspectOffering)({ offeringCid: `sha256:${"f".repeat(64)}`, storageDir: storage }))
      .rejects.toBeInstanceOf(NexusOfferingInspectError);
    const afterFirst = existsSync(storage) ? readdirSync(storage, { recursive: true }).sort() : [];
    await expect(direct(runNexusInspectOffering)({ offeringCid: `sha256:${"f".repeat(64)}`, storageDir: storage }))
      .rejects.toBeInstanceOf(NexusOfferingInspectError);
    expect(existsSync(storage) ? readdirSync(storage, { recursive: true }).sort() : []).toEqual(afterFirst);
  });

  it("refuses a malformed record at the exact board key", async () => {
    const { dir } = seedOfferingSource();
    await stand();
    const offered = await direct(runNexusPublishPlugins)({ source: dir, storageDir: larDataDir() });
    const repo = restingRepo(larDataDir());
    const board = await materializeSharedLarDoc(repo, offered.boardUrl, "board:publication");
    board.change((doc) => { doc.tiddlers[offeringAnnounceKey(offered.offeringCid)] = { tiddler: { title: offeringAnnounceKey(offered.offeringCid), text: "not-json" }, meta: { authority: "test" } }; });
    await repo.rest();
    await expect(direct(runNexusInspectOffering)({ offeringCid: offered.offeringCid, storageDir: larDataDir() }))
      .rejects.toThrow(/malformed/);
  });

  it("refuses a signed offering placed beneath the wrong offering wrapper domain", async () => {
    const { dir } = seedOfferingSource();
    await stand();
    const offered = await direct(runNexusPublishPlugins)({ source: dir, storageDir: larDataDir() });
    const repo = restingRepo(larDataDir());
    const board = await materializeSharedLarDoc(repo, offered.boardUrl, "board:publication");
    const key = offeringAnnounceKey(offered.offeringCid);
    const prior = tiddlerText(board.doc()?.tiddlers[key]);
    expect(typeof prior).toBe("string");
    board.change((doc) => {
      doc.tiddlers[key] = {
        tiddler: {
          title: key,
          text: JSON.stringify({ ...JSON.parse(prior as string), kind: "lar:///wrong-offering-wrapper" }),
        },
        meta: { authority: "test" },
      };
    });
    await repo.rest();
    await expect(direct(runNexusInspectOffering)({ offeringCid: offered.offeringCid, storageDir: larDataDir() }))
      .rejects.toThrow(/malformed/);
  });

  it("an offering hand-placed in the mirrored crossroads document reads as not present", async () => {
    const { dir } = seedOfferingSource();
    await stand();
    const offered = await direct(runNexusPublishPlugins)({ source: dir, storageDir: larDataDir() });
    const repo = restingRepo(larDataDir());
    const publication = await materializeSharedLarDoc(repo, offered.boardUrl, "board:publication");
    publication.change((doc) => { delete doc.tiddlers[offeringAnnounceKey(offered.offeringCid)]; });
    const crossroads = await materializeSharedLarDoc(repo, crossroadsDocUrl(await loadVesselVerifyingKey()), "board:crossroads");
    crossroads.change((doc) => writeOfferingAnnounce(doc, offered.offering));
    await repo.rest();
    await expect(direct(runNexusInspectOffering)({ offeringCid: offered.offeringCid, storageDir: larDataDir() }))
      .rejects.toThrow(/not present on the local publication board/);
  });

  it("RED: as a door entry over a standing vessel's own Repo, it inspects and leaves that Repo syncing its peers", async () => {
    const { dir } = seedOfferingSource();
    await stand();
    const { port1, port2 } = new MessageChannel();
    const live = restingRepo(larDataDir(), { network: [new MessageChannelNetworkAdapter(port1)], sharePolicy: async () => true });
    const peer = new Repo({ network: [new MessageChannelNetworkAdapter(port2)], sharePolicy: async () => true });
    try {
      const offered = await runNexusPublishPlugins({ source: dir, storageDir: larDataDir(), repo: live });
      const doors = storeDoorReactors({ storageDir: larDataDir(), sealHome: join(root, "state", "nexus"), repo: live });
      const entry = doors["nexus-offering-inspect"];
      const out = await entry({ offeringCid: offered.offeringCid }, {} as never);
      expect(out["refused"]).toBeUndefined();
      expect((out["verification"] as { ok: boolean }).ok).toBe(true);
      // The vessel's Repo still serves: a change it makes after the entry reaches its live peer.
      const after = live.create<{ n: number }>({ n: 1 });
      after.change((d) => { d.n = 2; });
      const seen = await peer.find<{ n: number }>(after.url as AutomergeUrl);
      expect(seen.doc()!.n).toBe(2);
      // A refusal answers as `{ refused }`, the way every entry names one.
      const unknown = await entry({ offeringCid: `sha256:${"f".repeat(64)}` }, {} as never);
      expect(String(unknown["refused"])).toMatch(/not present on the local publication board/);
    } finally {
      await peer.shutdown();
      await live.rest();
      port1.close(); port2.close();
    }
  });
});
