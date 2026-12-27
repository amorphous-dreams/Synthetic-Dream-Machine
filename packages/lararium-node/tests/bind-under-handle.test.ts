/**
 * bind-under-handle.test.ts — the PERSONAGROUP layer: two of a human's vessels BIND into one PersonaGroup so
 * they sync shared content (wikis), end to end through the REAL ceremony + boot + archive.
 *
 * LAYER NOTE (do not conflate): this proves the PersonaGroup — the vessel-binding that syncs content between a
 * human's own devices. It does NOT prove the HANDLE — the veiled-user pseudonym's SOCIAL announcement on the
 * DreamNet, which rides the separate `handle-card` (mesh/handle-card.ts). A PersonaGroup CARRIES one Handle,
 * but binding vessels (here) and announcing the Handle (publishing the card) are two distinct acts.
 *
 * The load-bearing content-sync core: the founder vessel mints
 * the joinee into its PersonaGroup (packPersonaCrossing), ships the membership as capEvents in the admit
 * payload, the joinee applies it (runApplyAdmitPayload → the daemon doc), then BOOTS restoring its own Archive so
 * its prekeys match the card the founder minted-to (bootDaemonKeyhive), hydrates, and decrypts the shared
 * content. No throwaway identity, no founder-card side channel — the crossing stands on the real path.
 */
import { homeOnRepo } from "../../lararium-keyhive/tests/face-home-fixture.js";
import { describe, test, expect } from "vitest";
import type { Repo } from "@automerge/automerge-repo";
import type { AutomergeUrl } from "@automerge/automerge-repo";
import {
  KeyhiveProvider, DaemonEventStore, bootDaemonKeyhive, runFoundingCeremony,
  runDeviceAdmitEdge, runApplyAdmitPayload, packPersonaCrossing, replayCapEvents, readLeaseFrontier } from "@lararium/keyhive";
import { seedDaemonDoc } from "@lararium/mesh/social-seed";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { vesselStateStoreOf } from "@lararium/mesh/vessel-state";
import { hex } from "@lararium/mesh/crypto";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { mintFaceAnchor } from "@lararium/mesh/face-anchor";
import * as ed25519 from "@noble/ed25519";

import { founderAndJoineeActs, frontierFromFoundingSeed } from "./admit-acts.js";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { memorySecretHome, memorySecretStore } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./support/test-face-card.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;
const pubOf = async (s: Uint8Array): Promise<string> => hex(await ed25519.getPublicKeyAsync(s));
const seed  = (n: number): Uint8Array => new Uint8Array(32).fill(n);
const FOUNDER_SEED = seed(60);
const JOINEE_SEED  = seed(160);
const JOINEE_PLACE_SEED = seed(161);
const BAG = "lar:///ha.ka.ba/bags/catalog/handle-shared";

/** Boot a live keyhive over a founded/admitted daemon doc, the way a real vessel boots. */
async function bootOver(repo: Repo, daemonUrl: string, secretUrl: string, s: Uint8Array, verifyingKey: string,
                        pg: { groupId: string }, mesh: string, signerDid: string,
                        personaKelPrefix: string, deviceEdge: unknown, archiveBytes?: Uint8Array) {
  const handle = await repo.find<LarDoc>(daemonUrl as AutomergeUrl);
  const composite = new CompositeStore();
  const store = new AutomergeDocStore(handle, DAEMON_BAG_ID);
  composite.addLayer({ bagId: DAEMON_BAG_ID, store, writable: true });
  store.markSyncComplete();
  // Walk the vessel's OWN per-Nexus KEL board (its gate key IS its Nexus key) for the pinned identifier's chain.
  const kelBoard = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(verifyingKey), "board:persona-kel");
  const chain = personaKelChainForPrefix(kelBoard.doc(), personaKelPrefix);
  if (!chain) throw new Error(`no persona-KEL chain for ${personaKelPrefix} on this vessel's board`);
  // The lease frontier, by the SAME fold the daemon behaviour runs, over this vessel's OWN fixed-title state (its secret home).
  const lease = await readLeaseFrontier(vesselStateStoreOf(await repo.find<LarDoc>(secretUrl as AutomergeUrl)), pg.groupId, () => true);
  if (lease.kind !== "epoch") throw new Error(`fixture: lease frontier unavailable (${lease.why})`);
  return bootDaemonKeyhive({
    atomSeed: s, eventStore: new DaemonEventStore({ ...memorySecretStore(await repo.find(secretUrl as AutomergeUrl)), face: pg.groupId }),
    faceVerifyingKey: (deviceEdge as { deviceVerifyingKey: string }).deviceVerifyingKey,
    personaGroupId: pg.groupId, meshCabalDocIdHex: mesh,
    registerBags: [DAEMON_BAG_ID], signerDid, personaKel: { prefix: personaKelPrefix, chain },
    deviceEdge: deviceEdge as never, expectedEpoch: lease.n,
    faceAnchor: mintFaceAnchor({ personaGroup: pg.groupId, personaKelPrefix,
      personaRootDid: (deviceEdge as { personaRootDid: string }).personaRootDid, edge: deviceEdge, leaseEpoch: lease.n }),
    ...(archiveBytes ? { veilArchiveBytes: archiveBytes } : {}),
  });
}

describe("two vessels bind under one Handle", () => {
  test("the joinee joins the founder's PersonaGroup and reads its shared content — real ceremony + boot", async () => {
    const founderRepo = openRepo({ backend: new MemoryBackend() });
    const founderKey = await pubOf(FOUNDER_SEED);
    const cer = await runFoundingCeremony({ lightHome: homeOnRepo(founderRepo), vesselTag: testVesselTagDoor(1), ...(await memorySecretHome(founderRepo)), repo: founderRepo, atomSeed: seed(61), placeVerifyingKey: founderKey,
      vesselDisplayName: "Founder", binding: { mode: "self-stood", signerSeed: FOUNDER_SEED, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: "", nexusPubkey: founderKey,
    });
    const pg = { groupId: cer.personaGroupId };
    const { keyhive: founder } = await bootOver(founderRepo, cer.daemonUrl, cer.secretUrl, cer.atomSeed, founderKey, pg, cer.meshCabalDocIdHex, cer.signerDid, cer.personaKelPrefix, cer.founderEdge, cer.veilArchive);
    // Snapshot the founder's KEL chain — the admit payload carries it so the joinee seeds its LOCAL board.
    const founderKelBoard = await materializeSharedLarDoc(founderRepo, personaKelBoardDocUrl(founderKey), "board:persona-kel");
    const founderKelChain = personaKelChainForPrefix(founderKelBoard.doc(), cer.personaKelPrefix)!;

    // Joinee mints its identity ONCE — its card + its Archive (persisted encrypted-at-rest in prod).
    const joineeGen = new KeyhiveProvider();
    await joineeGen.init({ seed: JOINEE_SEED, eventStore: { put: async () => {}, list: async () => [] } });
    const joineeCard = await joineeGen.contactCard();
    const joineeArchive = await joineeGen.exportArchive();
    const joineeKey = await pubOf(JOINEE_SEED);
    const joineePlaceKey = await pubOf(JOINEE_PLACE_SEED);

    // Founder registers the shared bag, then mints the joinee into the PersonaGroup + packs the content.
    const { docId } = await founder.registerBag(BAG);
    // The seat is the creator atom, restored from its founding archive.
    await founderRepo.find(cer.daemonUrl as AutomergeUrl);
    const seat = new KeyhiveProvider();
    await seat.init({ seed: cer.atomSeed, eventStore: await replayCapEvents(await founderRepo.find(cer.secretUrl as AutomergeUrl) as never, cer.personaGroupId), archiveBytes: cer.veilArchive });
    await seat.hydrateFromEventStore();
    const bundle = await packPersonaCrossing(founder, joineeCard, pg,
      [{ bagUrl: BAG, docIdHex: docId, plaintext: new TextEncoder().encode("shared under the Handle") }], seat);

    // Admit payload: the signed edge + the membership capEvents.
    const base = await runDeviceAdmitEdge({
      signerSeed: FOUNDER_SEED, edgeFrontier: await frontierFromFoundingSeed(FOUNDER_SEED), joineeVerifyingKey: joineeKey, hearthTrueName: "bafyHearth",
      personaKelPrefix: cer.personaKelPrefix, personaKelChain: founderKelChain,
      personaGroupId: pg.groupId, meshCabalDocIdHex: cer.meshCabalDocIdHex,
      syncUrl: null, islandDocUrl: null, personaUrl: cer.personaUrl, hearthDaemonUrl: null,
      personaActs: await founderAndJoineeActs({ face: cer, signerSeed: FOUNDER_SEED, founderAtomSeed: cer.atomSeed, joineeKey, chain: founderKelChain }),
    } as Parameters<typeof runDeviceAdmitEdge>[0]);
    const payload = { ...base, capEvents: bundle.capEvents };

    // Joinee applies the payload (writes the membership to its own daemon doc), then BOOTS restoring its Archive.
    const joineeRepo = openRepo({ backend: new MemoryBackend() });
    const applied = await runApplyAdmitPayload({ lightHome: homeOnRepo(joineeRepo), repo: joineeRepo, daemonHandle: await seedDaemonDoc(joineeRepo), ...(await memorySecretHome(joineeRepo)), atomSeed: JOINEE_SEED,
      vesselDisplayName: "Joinee", payload, nexusPubkey: joineePlaceKey,
    });
    const { keyhive: joineePlace } = await bootOver(joineeRepo, applied.daemonUrl, applied.secretUrl, JOINEE_SEED, joineePlaceKey,
      { groupId: payload.personaGroupId }, payload.meshCabalDocIdHex,
      payload.signerDid, payload.personaKelPrefix, applied.deviceEdge, joineeArchive);
    await joineeRepo.find<LarDoc>(applied.daemonUrl as AutomergeUrl);
    const joinee = new KeyhiveProvider();
    await joinee.init({ seed: JOINEE_SEED, eventStore: await replayCapEvents(await joineeRepo.find(applied.secretUrl as AutomergeUrl) as never, cer.personaGroupId), archiveBytes: joineeArchive });
    await joinee.hydrateFromEventStore();

    // BOUND: the joinee reads the Handle's shared content.
    joinee.adoptBag(BAG, bundle.content[0]!.docIdHex);
    const recovered = await joinee.decryptContent(BAG, Buffer.from(bundle.content[0]!.ciphertext, "base64"));
    expect(new TextDecoder().decode(recovered)).toContain("shared under the Handle");
    await founder.dispose(); await joinee.dispose(); await joineePlace.dispose(); await joineeGen.dispose();
  });
});
