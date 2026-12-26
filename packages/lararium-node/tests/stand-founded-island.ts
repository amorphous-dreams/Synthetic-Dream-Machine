/**
 * stand-founded-island — a REAL founding and the island context a daemon boot reads.
 *
 * The island's main repo denies the daemon doc (the owned-document split), an oracle registry names it
 * anyway, and the daemon doc reaches the composite as a layer. Shared by the suites that boot the real
 * `operatorDaemonOptions` over a founded face.
 */
import { Repo } from "@automerge/automerge-repo";
import type { AutomergeUrl } from "@automerge/automerge-repo";
import { runFoundingCeremony } from "@lararium/keyhive";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { DAEMON_BAG_ID, SECRET_HOME_ID } from "@lararium/mesh/lar-uris";
import { answerStore } from "@lararium/mesh/answer-home";
import { vesselStateStoreOf } from "@lararium/mesh/vessel-state";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { hex, hexToBytes as meshHexToBytes } from "@lararium/mesh/crypto";
import { readVeilRest, restVeilArchive } from "@lararium/mesh/veil-rest";
import type { SealedStoreShore } from "@lararium/keyhive/operator-daemon-behavior";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { nodeSealedStoreShore } from "../src/sealed-store-island.js";
import { makeIslandRepo, attachMessageChannelSync } from "@lararium/mesh/island-repo-door";
import { mintFaceAnchor } from "@lararium/mesh/face-anchor";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { layIslandComposition, standLayersOf } from "@lararium/tw5";
import { type LarDoc } from "@lararium/mesh/base-doc";
import * as ed25519 from "@noble/ed25519";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { memorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./support/test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

const pubOf = async (s: Uint8Array): Promise<string> => hex(await ed25519.getPublicKeyAsync(s));
const seed  = (n: number): Uint8Array => new Uint8Array(32).fill(n);

/** Found a face, then stand the island the way an owned-document vessel does: a main repo that DENIES the
 *  daemon doc, an oracle registry that names it anyway, and the daemon doc reaching the composite as a layer. */
export async function standFoundedIsland(teardown: Array<() => void>, opts: { composite?: CompositeStore; tw5?: unknown; seedOffset?: number } = {}) {
  const vesselRepo = new Repo({ sharePolicy: async () => true });
  const founderSeed = seed(71 + (opts.seedOffset ?? 0));
  const key = await pubOf(founderSeed);
  // The vessel's secret home: this fixture's vessel Repo holds no storage, so it rests nothing (`memorySecretHome`); the
  // daemon island reaches it as the kernel hands it (`islandSecretHome`): a store and the vessel's sealed-rest answer.
  const secret = memorySecretHome(vesselRepo);
  const cer = await runFoundingCeremony({ vesselTag: testVesselTagDoor(1), ...secret, repo: vesselRepo, atomSeed: seed(72 + (opts.seedOffset ?? 0)), placeVerifyingKey: key,
    vesselDisplayName: "Founder", binding: { mode: "self-stood", signerSeed: founderSeed, recoveryVerifyingKey: RECOVERY_KEY }, hearthTrueName: "", nexusPubkey: key,
  });
  const kelBoard = await materializeSharedLarDoc(vesselRepo, personaKelBoardDocUrl(key), "board:persona-kel");
  const chain = personaKelChainForPrefix(kelBoard.doc(), cer.personaKelPrefix);
  if (!chain) throw new Error("fixture: no persona-KEL chain on the founder's board");

  // The oracle registry names the daemon doc — the address a registry walk resolves.
  const oracle = vesselRepo.create<LarDoc>({
    tiddlers: { [DAEMON_BAG_ID]: { tiddler: { title: DAEMON_BAG_ID, text: cer.daemonUrl } } },
  } as unknown as LarDoc);
  const catalog = vesselRepo.create<LarDoc>({
    tiddlers: { [wikiBagUri("daemon")]: { tiddler: { title: wikiBagUri("daemon"), text: cer.daemonUrl } } },
  } as unknown as LarDoc);

  // The island's MAIN repo denies the daemon doc (owned-document split).
  // A plain MessageChannel (the global one) — the sync leg the kernel's island repo rides; no nested island stands.
  const { port1, port2 } = new MessageChannel();
  const islandRepo = makeIslandRepo({ docsPort: port1 as never });
  const detach = attachMessageChannelSync(vesselRepo, port2 as never);
  teardown.push(() => { detach(); port1.close(); port2.close(); });

  // The composite's daemon layer — the owned doc, as the kernel layers it.
  const daemonHandle = await vesselRepo.find<LarDoc>(cer.daemonUrl as AutomergeUrl);
  const composite = opts.composite ?? new CompositeStore();
  if (!opts.composite) {
    const store = new AutomergeDocStore(daemonHandle, DAEMON_BAG_ID);
    composite.addLayer({ bagId: DAEMON_BAG_ID, store, writable: true });
    store.markSyncComplete();
  }
  const handles = new Map([[wikiBagUri("daemon"), daemonHandle]]);
  // The island's own start over this composition, as the kernel hands it to the behavior. A caller that brings its composite lays
  // its own wiki over it and hands its own procedure.
  const standLayers = opts.composite ? undefined
    : standLayersOf(layIslandComposition({ composite, recipe: { wikiSlug: "daemon" }, ready: [] }), handles as never);
  // No engine boots here: its wiki reads the working layer as the one that takes the saves, as the marker finds it.
  const readsWorking = { $tw: { wiki: { getTiddlerText: () => wikiSlotUri("daemon", "working") } } };
  const ctx = {
    wikiUri: "lar:///ha.ka.ba/wikis/daemon", composite, tw5: (opts.tw5 ?? readsWorking) as never,
    handles, ...(standLayers ? { standLayers } : {}), post: () => {},
    repo: islandRepo, catalogUrl: catalog.url, floorUrl: oracle.url, engine: { sha256: "", version: "" },
    recipe: { wikiSlug: "daemon" },
    secretStore: new AutomergeDocStore(secret.secretHandle, SECRET_HOME_ID), secretRest: secret.secretRest,
    // The island's answer store (`answer-home`): memory alone.
    answers: answerStore(),
    // The vessel's fixed-title state (its secret home): the lease slots, the device pointers and the share records rest here.
    vesselState: vesselStateStoreOf(secret.secretHandle),
  } as never;
  const atom = faceAtomKeyFromSeed(cer.atomSeed, cer.personaGroupId);
  // THE FOUNDING'S ARCHIVE rides beside the island, never in it: a test lands it at the island's rest (`@lararium/mesh/veil-rest`)
  // where its island must restore it, as the founding ceremony lands it there.
  const veil = { atom: { seed: hex(cer.atomSeed), key: atom.key }, archive: cer.veilArchive };
  const daemonAuth = {
    atom: veil.atom,
    placeVerifyingKey: key,
    // The place's KEL prefix and the face's address secret, as the opener reads them from main-thread custody.
    faceAddressSecret: hex(seed(73)),
    personaGroupId: cer.personaGroupId,
    meshCabalDocIdHex: cer.meshCabalDocIdHex, registerBags: [DAEMON_BAG_ID], signerDid: cer.signerDid,
    personaKel: { prefix: cer.personaKelPrefix, chain }, deviceEdge: cer.founderEdge, archiveOpens: true,
    faceAnchor: mintFaceAnchor({ personaGroup: cer.personaGroupId, personaKelPrefix: cer.personaKelPrefix,
      personaRootDid: cer.founderEdge.personaRootDid, edge: cer.founderEdge, leaseEpoch: 0 }),
  };
  return { ctx, daemonAuth, daemonHandle, secretHandle: secret.secretHandle, vesselRepo, veil, placeSeed: Uint8Array.from(founderSeed) };
}

/**
 * THE ISLAND'S REST, WITH EACH FOUNDING'S VEIL LANDED: a scratch storage root whose `sealed/` holds each island's founding
 * Archive, sealed under the key its atom derives (`@lararium/mesh/veil-rest`), as the founding ceremony lands it. The island
 * the shore stands under restores each face's keyhive from there; no manifest carries an Archive.
 */
export async function veilShore(teardown: Array<() => void>, ...islands: Array<{ daemonAuth: { atom: { seed: string }; personaGroupId: string }; veil: { archive: Uint8Array } }>): Promise<{ root: string; shore: SealedStoreShore }> {
  const root = mkdtempSync(join(tmpdir(), "veil-shore-"));
  teardown.push(() => rmSync(root, { recursive: true, force: true }));
  const shore = nodeSealedStoreShore(root);
  for (const st of islands) await restVeilArchive(shore.rest, meshHexToBytes(st.daemonAuth.atom.seed), st.daemonAuth.personaGroupId, st.veil.archive, null);
  return { root, shore };
}

/** Land the founding's Archive at `root`'s island rest unless an Archive already rests there (a later stand's own). */
export async function veilShoreAt(root: string, ...islands: Array<{ daemonAuth: { atom: { seed: string }; personaGroupId: string }; veil: { archive: Uint8Array } }>): Promise<SealedStoreShore> {
  const shore = nodeSealedStoreShore(root);
  for (const st of islands) {
    const seed = meshHexToBytes(st.daemonAuth.atom.seed);
    if ((await readVeilRest(shore.rest, seed, st.daemonAuth.personaGroupId)).state === "absent") await restVeilArchive(shore.rest, seed, st.daemonAuth.personaGroupId, st.veil.archive, null);
  }
  return shore;
}
