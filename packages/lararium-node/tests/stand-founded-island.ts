/**
 * stand-founded-island — a REAL founding and the island context a daemon boot reads.
 *
 * The island's main repo denies the daemon doc (the owned-document split), an oracle registry names it
 * anyway, and the daemon doc reaches the composite as a layer. Shared by the suites that boot the real
 * `operatorDaemonOptions` over a founded face.
 */
import { homeOnRepo } from "../../lararium-keyhive/tests/face-home-fixture.js";
import type { AutomergeUrl } from "@automerge/automerge-repo";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { runFoundingCeremony } from "@lararium/keyhive";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { DAEMON_BAG_ID, SECRET_HOME_ID } from "@lararium/mesh/lar-uris";
import { answerStore } from "@lararium/mesh/answer-home";
import { vesselStateStoreOf } from "@lararium/mesh/vessel-state";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { hex, hexToBytes as meshHexToBytes } from "@lararium/mesh/crypto";
import { hiveRestKey, sealHiveArchive } from "@lararium/mesh/hive-rest";
import { Hive } from "@lararium/keyhive/hive";
import { faceActs } from "@lararium/keyhive/face-acts";
import { serveHives } from "@lararium/keyhive/hive-port";
import { makeIslandRepo, serveIsland } from "@lararium/mesh/island-repo-door";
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
  const vesselRepo = openRepo({ backend: new MemoryBackend() });
  const founderSeed = seed(71 + (opts.seedOffset ?? 0));
  const key = await pubOf(founderSeed);
  // The vessel's secret home: this fixture's vessel Repo rests in memory alone (`memorySecretHome`); the daemon island
  // reaches it as the kernel hands it, a store over the home's document.
  const secret = await memorySecretHome(vesselRepo);
  const cer = await runFoundingCeremony({ lightHome: homeOnRepo(vesselRepo), vesselTag: testVesselTagDoor(1), ...secret, repo: vesselRepo, atomSeed: seed(72 + (opts.seedOffset ?? 0)), placeVerifyingKey: key,
    vesselDisplayName: "Founder", binding: { mode: "self-stood", signerSeed: founderSeed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: "", nexusPubkey: key,
  });
  const kelBoard = await materializeSharedLarDoc(vesselRepo, personaKelBoardDocUrl(key), "board:persona-kel");
  const chain = personaKelChainForPrefix(kelBoard.doc(), cer.personaKelPrefix);
  if (!chain) throw new Error("fixture: no persona-KEL chain on the founder's board");

  // The oracle registry names the daemon doc — the address a registry walk resolves.
  const oracle = await vesselRepo.create<LarDoc>({
    tiddlers: { [DAEMON_BAG_ID]: { tiddler: { title: DAEMON_BAG_ID, text: cer.daemonUrl } } },
  } as unknown as LarDoc);
  const catalog = await vesselRepo.create<LarDoc>({
    tiddlers: { [wikiBagUri("daemon")]: { tiddler: { title: wikiBagUri("daemon"), text: cer.daemonUrl } } },
  } as unknown as LarDoc);

  // The island's MAIN repo denies the daemon doc (owned-document split).
  // A plain MessageChannel (the global one) — the sync leg the kernel's island repo rides; no nested island stands.
  const { port1, port2 } = new MessageChannel();
  const islandRepo = makeIslandRepo({ docsPort: port1 as never });
  const detach = serveIsland(vesselRepo, port2 as never, () => true);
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
    secretStore: new AutomergeDocStore(secret.secretHandle, SECRET_HOME_ID), 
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
    atom: { key: atom.key },
    placeVerifyingKey: key,
    // The place's KEL prefix and the face's address secret, as the opener reads them from main-thread custody.
    faceAddressSecret: hex(seed(73)),
    personaGroupId: cer.personaGroupId,
    meshCabalDocIdHex: cer.meshCabalDocIdHex, registerBags: [DAEMON_BAG_ID], signerDid: cer.signerDid,
    personaKel: { prefix: cer.personaKelPrefix, chain }, deviceEdge: cer.founderEdge, archiveOpens: true,
    faceAnchor: mintFaceAnchor({ personaGroup: cer.personaGroupId, personaKelPrefix: cer.personaKelPrefix,
      personaRootDid: cer.founderEdge.personaRootDid, edge: cer.founderEdge, leaseEpoch: 0 }),
  };
  founded.set(atom.key, { seed: veil.atom.seed, group: cer.personaGroupId, archive: veil.archive });
  return { ctx, daemonAuth, daemonHandle, secretHandle: secret.secretHandle, vesselRepo, veil, placeSeed: Uint8Array.from(founderSeed) };
}

/** Every face founded in this file's run, by atom key: its seed and the Archive its founding left. */
const founded = new Map<string, { readonly seed: string; readonly group: string; readonly archive: Uint8Array }>();

/**
 * THE VESSEL'S SIDE OF THE HIVE PORT: one real hive per founded face, grown from its atom seed over the Archive its founding
 * left, as a founded vessel's rest holds it. An island takes the port as `hivePort`; a face nobody founded here has no door.
 */
export const foundedHivePort = (holds?: (address: string) => boolean): Promise<MessagePort> => hivePortFor([...founded].map(([key, face]) => ({ key, ...face })), holds);

/** The same port over the faces named: each hive grows from its atom seed, over its founding's Archive where one comes along. */
export async function hivePortFor(faces: ReadonlyArray<{ readonly key: string; readonly seed: string; readonly group: string; readonly archive?: Uint8Array }>,
  holds: (address: string) => boolean = (address) => /^[0-9a-f]{64}$/.test(address)): Promise<MessagePort> {
  const hives = new Map<string, Hive>();
  for (const face of faces) {
    let sealed: Uint8Array | null = null;
    if (face.archive) { const rest = hiveRestKey(meshHexToBytes(face.seed)); try { sealed = sealHiveArchive(rest, face.archive); } finally { rest.fill(0); } }
    hives.set(face.key, await Hive.open({ seed: async () => meshHexToBytes(face.seed), rest: { read: async () => sealed, swap: async (next: Uint8Array) => { sealed = next; } } } as never));
  }
  const acts = new Map(faces.map(({ key, group, seed: held }) => [key, faceActs({ key, group, seed: async () => meshHexToBytes(held) })]));
  const homeOf = (hive: Hive, key: string | null) => ({ hive, acts: key === null ? null : acts.get(key)!, backend: { locks: async () => [], holds: async (address: string) => holds(address), news: async () => {}, handed: async () => {} } });
  const { port1, port2 } = new MessageChannel();
  serveHives({ place: homeOf([...hives.values()][0]!, null), face: (key: string) => { const hive = hives.get(key); return hive ? homeOf(hive, key) : null; }, begins: () => {}, onDark: () => () => {} } as never, port1 as unknown as MessagePort);
  return port2 as unknown as MessagePort;
}
