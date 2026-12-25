/**
 * stand-root-island — the daemon island of a REAL founded scratch root, booted through the real
 * `operatorDaemonOptions`, for the suites that run a vessel's own key island over a root the real founding doors
 * (`runInit`, `runFoundTheFace`) left on disk.
 *
 * Everything the island reads comes off that root: the daemon document its bootstrap names, the worn face's sealed
 * anchors, its atom seed and the archive that face keeps, the
 * face's key history off the root's own board, and the vessel's own key. The sealed store's shore stands over the
 * root's own storage directory, the rest grant a vessel's island receives (`islandRestDirOf`).
 *
 * The session proof stands composed here as the sealed store's own vessel vectors compose it; no production path
 * opens a session signer yet.
 */
import { readFaceAddressSecret } from "../src/fleet-join-custody.js";
import type { AutomergeUrl, Repo } from "@automerge/automerge-repo";
import { operatorDaemonOptions } from "@lararium/keyhive/operator-daemon-behavior";
import type { IslandSessionProof } from "@lararium/keyhive";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { DAEMON_BAG_ID, SECRET_HOME_ID } from "@lararium/mesh/lar-uris";
import { answerStore } from "@lararium/mesh/answer-home";
import { vesselStateStoreOf } from "@lararium/mesh/vessel-state";
import { attachMessageChannelSync, makeIslandRepo } from "@lararium/mesh/island-repo-door";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { hex } from "@lararium/mesh/crypto";
import { signMemoryAsk, type MemoryAct } from "@lararium/mesh/memory-section";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { type RecordSigner } from "@lararium/mesh/sealed-records";
import { layIslandComposition, standLayersOf, VerbTable } from "@lararium/tw5";
import { faceProofSubjectRef, sessionSignatureImage } from "../../lararium-mesh/src/face-proof-subjects.js";
import { chain, signHex } from "../../lararium-mesh/tests/face-proof-fixture.js";
import { loadFaceAtomOfGroup } from "../src/face-atom-store.js";
import { requireFaceAnchorOfGroup } from "../src/face-anchor-store.js";
import { loadIdentityAnchors } from "../src/identity-anchors.js";
import { loadVesselVerifyingKey } from "../src/node-vessel-identity.js";
import { readLocalPersonaKelChain } from "../src/local-persona-kel.js";
import { islandRestDirOf, nodeSealedStoreShore } from "../src/sealed-store-island.js";
import { larBootstrapPath, larDataDir } from "../src/vessel-paths.js";
import { openVesselSecretHome } from "../src/secret-home-store.js";
import { readSocialBootstrap } from "../src/social-bootstrap.js";

/** One session proof for a suite's faces: the same chain signs on every vessel the suite stands, as one face's sessions do. */
export async function suiteSessionProof(label: string): Promise<IslandSessionProof> {
  const c = await chain(label, "nexus-test-one");
  const signer: RecordSigner = {
    certificate: c.sessionCertificate,
    sign: async (purpose, payload) => ({ signature: await signHex(sessionSignatureImage(purpose, c.scope, c.sessionCertificate.sessionKey, payload), c.session) }),
  };
  // The session sign door as the vessel's book answers it: this chain's session, its subject and the vessel's own chain.
  const reading = { signer, subject: faceProofSubjectRef(c.scope), chain: { scope: c.scope, vesselFaceKey: c.sessionCertificate.vesselFaceKey }, foldRead: true, counted: [] as readonly string[], unanswered: [] as readonly string[] };
  return { signer: async (ask) => (ask === null ? { refusal: "signer-unavailable" } : reading), own: async () => ({ chain: reading.chain, foldRead: reading.foldRead, counted: reading.counted, unanswered: reading.unanswered }) };
}

export interface RootIsland {
  /** Run one island verb as the dispatcher runs it. `ask` signs it as the vessel's own main thread. */
  run(verb: string, args: Record<string, unknown>, ask?: { act: MemoryAct; facts: Record<string, unknown> }): Promise<Record<string, unknown>>;
  /** Lower the island: its identities leave, and the content-key holder with them. */
  down(): Promise<void>;
}

/**
 * Stand the daemon island of the root `LAR_ROOT` names, over `repo` (the store's one holder), wearing the face at
 * `handleIndex`. `bags` name the bags the island's composition registers beside the daemon's own.
 */
export async function standRootIsland(args: { repo: Repo; handleIndex: number; bags: readonly string[]; sessionProof: IslandSessionProof | null; dyad?: () => "clear" | "aside" }): Promise<RootIsland> {
  const { repo } = args;
  const anchors = await loadIdentityAnchors(args.handleIndex);
  if (!anchors?.signerDid || !anchors.personaKelPrefix || !anchors.deviceEdge) throw new Error("fixture: the face holds no whole anchors on this root");
  const daemonUrl = readSocialBootstrap(larBootstrapPath())[DAEMON_BAG_ID]?.text;
  if (!daemonUrl) throw new Error("fixture: the root's bootstrap names no daemon document");
  const vesselKey = await loadVesselVerifyingKey();
  const kel = await readLocalPersonaKelChain(repo, anchors.personaKelPrefix);
  const atomSeed = await loadFaceAtomOfGroup(anchors.personaGroupId);
  if (!atomSeed) throw new Error("fixture: this face holds no atom");
  const atom = faceAtomKeyFromSeed(atomSeed, anchors.personaGroupId);
  // The face's address secret as the opener reads it from this root's custody: minted at the face's founding.
  const addressSecret = await readFaceAddressSecret(anchors.personaGroupId);
  if (!addressSecret) throw new Error("fixture: this face holds no address secret");

  const oracle = repo.create<LarDoc>({ tiddlers: { [DAEMON_BAG_ID]: { tiddler: { title: DAEMON_BAG_ID, text: daemonUrl } } } } as unknown as LarDoc);
  const catalog = repo.create<LarDoc>({ tiddlers: { [wikiBagUri("daemon")]: { tiddler: { title: wikiBagUri("daemon"), text: daemonUrl } } } } as unknown as LarDoc);
  const { port1, port2 } = new MessageChannel();
  const islandRepo = makeIslandRepo({ syncPort: port1 as never });
  const detach = attachMessageChannelSync(repo, port2 as never);
  const daemonHandle = await repo.find<LarDoc>(daemonUrl as AutomergeUrl);
  const composite = new CompositeStore();
  const store = new AutomergeDocStore(daemonHandle, DAEMON_BAG_ID);
  composite.addLayer({ bagId: DAEMON_BAG_ID, store, writable: true });
  store.markSyncComplete();
  // THE VESSEL'S SECRET HOME, opened on this root's own store holder from its custody record, as the vessel opens it.
  const secret = await openVesselSecretHome(repo);
  const handles = new Map([[wikiBagUri("daemon"), daemonHandle]]);
  // The island's own start over this composition, as the kernel hands it to the behavior.
  const standLayers = standLayersOf(layIslandComposition({ composite, recipe: { wikiSlug: "daemon" }, ready: [] }), handles as never);
  // No engine boots here: its wiki reads the working layer as the one that takes the saves, as the marker finds it.
  const readsWorking = { $tw: { wiki: { getTiddlerText: () => wikiSlotUri("daemon", "working") } } };
  const ctx = {
    wikiUri: "lar:///ha.ka.ba/wikis/daemon", composite, tw5: readsWorking as never,
    handles, standLayers, post: () => {},
    repo: islandRepo, catalogUrl: catalog.url, floorUrl: oracle.url, engine: { sha256: "", version: "" },
    recipe: { wikiSlug: "daemon" },
    secretStore: new AutomergeDocStore(secret.handle, SECRET_HOME_ID), secretRest: secret.rest,
    answers: answerStore(),
    vesselState: vesselStateStoreOf(secret.handle),
  } as never;
  const daemonAuth = {
    placeVerifyingKey: vesselKey, archiveOpens: true,
    personaGroupId: anchors.personaGroupId,
    faceAnchor: await requireFaceAnchorOfGroup(anchors.personaGroupId),
    meshCabalDocIdHex: anchors.meshCabalDocIdHex, registerBags: [DAEMON_BAG_ID, ...args.bags], signerDid: anchors.signerDid,
    personaKel: { prefix: anchors.personaKelPrefix, chain: kel }, deviceEdge: anchors.deviceEdge,
    atom: { seed: hex(atomSeed), key: atom.key },
    faceAddressSecret: hex(addressSecret),
  };
  addressSecret.fill(0);
  // The shore stands where a vessel's own island stands it: beneath its rest grant, the vessel's storage root.
  const islandDir = islandRestDirOf({ rest: { type: "nodefs", dir: larDataDir() } })!;
  const opts = operatorDaemonOptions({ daemonAuth } as never, {
    dyadReading: () => (args.dyad ? args.dyad() : "clear"), sealedStore: nodeSealedStoreShore(islandDir),
    // The island's Archives rest in its own custody, beneath the same rest grant (`veil-rest`): the founding landed the
    // face's there, and a wrap rests the wrapping identity's Archive first, so an island that stands again opens what it wrapped.
    ...(args.sessionProof ? { sessionProof: args.sessionProof } : {}),
  });
  const kh = await opts.verifierFactory!(ctx) as { dispose?: () => Promise<void> };
  const registry = new VerbTable();
  opts.wireWorkerVerbs!(registry, ctx);
  let n = 0;
  const vesselSign = atom.sign;
  return {
    async run(verb, verbArgs, ask) {
      const requestId = `root-island-${atom.key.slice(0, 8)}-${++n}`;
      const signed = ask ? { ask: await signMemoryAsk({ requestId, act: ask.act, facts: ask.facts, sign: vesselSign }) } : {};
      return registry.get(verb)!({ ...verbArgs, ...signed }, { daemon: {} as never, invocation: { requestId } as never, cap: async () => ({ ok: true }), presenter: `0x${atom.key}`, local: true } as never) as Promise<Record<string, unknown>>;
    },
    async down() { await kh.dispose?.(); detach(); port1.close(); port2.close(); },
  };
}
