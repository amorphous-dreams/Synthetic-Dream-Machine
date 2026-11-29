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
import { hex } from "@lararium/mesh/crypto";
import { makeIslandRepo, attachMessageChannelSync } from "@lararium/mesh/island-repo-door";
import { mintFaceAnchor } from "@lararium/mesh/face-anchor";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { type LarDoc } from "@lararium/mesh/base-doc";
import * as ed25519 from "@noble/ed25519";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { memorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";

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
    vesselDisplayName: "Founder", binding: { mode: "self-stood", signerSeed: founderSeed }, hearthTrueName: "", nexusPubkey: key,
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
  const islandRepo = makeIslandRepo({ syncPort: port1 as never, denyDocument: cer.daemonUrl });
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
  const ctx = {
    wikiUri: "lar:///ha.ka.ba/wikis/daemon", composite, tw5: (opts.tw5 ?? {}) as never,
    handles: new Map([[wikiBagUri("daemon"), daemonHandle]]), post: () => {},
    repo: islandRepo, catalogUrl: catalog.url, oracleUrl: oracle.url, engine: { sha256: "", version: "" },
    recipe: { wikiSlug: "daemon" },
    secretStore: new AutomergeDocStore(secret.secretHandle, SECRET_HOME_ID), secretRest: secret.secretRest,
    // The island's answer store (`answer-home`): memory alone.
    answers: answerStore(),
    // The vessel's fixed-title state (its secret home): the lease slots, the device pointers and the share rows rest here.
    vesselState: vesselStateStoreOf(secret.secretHandle),
  } as never;
  const atom = faceAtomKeyFromSeed(cer.atomSeed, cer.personaGroupId);
  const veil = { atom: { seed: hex(cer.atomSeed), key: atom.key }, veilArchiveBytes: cer.veilArchive };
  const daemonAuth = {
    ...veil,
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
