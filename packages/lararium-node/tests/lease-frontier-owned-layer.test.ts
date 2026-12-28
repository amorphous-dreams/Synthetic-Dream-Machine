/**
 * lease-frontier-owned-layer — the daemon island reads its lease frontier off the layer it HOLDS.
 *
 * Under an owned document the island's main repo DENIES the daemon doc; the doc lives in the owned repo and
 * reaches the island as a layer of its composite. A lease read that walks the oracle registry over the main
 * repo never resolves there, and a persona-bound boot then refuses on "current lease frontier unavailable".
 *
 * This boots the REAL daemon behaviour over a REAL founding, with the island's main repo denying the daemon
 * doc (the oracle registry still names it — the address split, exactly as a vessel boots) and the slots living
 * only in the composite's daemon layer.
 *
 *   V1 — an empty, readable lease set reads 0: the persona-bound boot stands
 *   V2 — a slot present is READ through the composite: a slot of 1 over an edge bound at 0 refuses STALE
 *   V3 — the realm verbs reach the same daemon layer (realm-feed writes, realm-clock reads it back)
 *   CONTROLS (must refuse on any code):
 *   C1 — the daemon layer genuinely absent → UNAVAILABLE and refuse, never 0
 *   C2 — an edge for a different vessel → refuse
 *   C3 — a broken persona-KEL chain → refuse
 */
import { homeOnRepo } from "../../lararium-keyhive/tests/face-home-fixture.js";
import { describe, test, expect, afterEach } from "vitest";

import type { AutomergeUrl } from "@automerge/automerge-repo";
import { runFoundingCeremony } from "@lararium/keyhive";
import { operatorDaemonOptions } from "@lararium/keyhive/operator-daemon-behavior";
import { hivePortFor } from "./stand-founded-island.js";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { vesselStateStoreOf } from "@lararium/mesh/vessel-state";
import { hex } from "@lararium/mesh/crypto";
import { leaseEpochSlotUri } from "@lararium/mesh/epoch-lease";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { makeIslandRepo, serveIsland } from "@lararium/mesh/island-repo-door";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { mintFaceAnchor } from "@lararium/mesh/face-anchor";
import { signLeaseAdvance } from "@lararium/mesh/lease-advance";
import { ed25519SignerFromSeed } from "@lararium/mesh/ed25519-door";
import { faceAtomPublicKey, signAsFaceAtom } from "@lararium/mesh/face-atom";
import { signFaceLeafBond, realmFeedAskImage } from "@lararium/mesh/face-leaf-bond";
import { layIslandComposition, standLayersOf, VerbTable } from "@lararium/tw5";
import * as ed25519 from "@noble/ed25519";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { memorySecretHome, memorySecretStore } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./support/test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

const pubOf = async (s: Uint8Array): Promise<string> => hex(await ed25519.getPublicKeyAsync(s));
const seed  = (n: number): Uint8Array => new Uint8Array(32).fill(n);
const FOUNDER_SEED = seed(71);
const OTHER_SEED   = seed(171);

const teardown: Array<() => void> = [];
afterEach(() => { while (teardown.length) { try { teardown.pop()!(); } catch { /* best-effort */ } } });

/** Found a face, then stand the island the way an owned-document vessel does: a main repo that DENIES the
 *  daemon doc, an oracle registry that names it anyway, and the daemon doc reaching the composite as a layer. */
async function standIsland(opts: { daemonLayer?: boolean } = {}) {
  const vesselRepo = openRepo({ backend: new MemoryBackend() });
  const key = await pubOf(FOUNDER_SEED);
  const cer = await runFoundingCeremony({ lightHome: homeOnRepo(vesselRepo), vesselTag: testVesselTagDoor(1), ...(await memorySecretHome(vesselRepo)), repo: vesselRepo, placeVerifyingKey: key,
    vesselDisplayName: "Founder", binding: { mode: "self-stood", signerSeed: FOUNDER_SEED, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: "", nexusPubkey: key,
  });
  const kelBoard = await materializeSharedLarDoc(vesselRepo, personaKelBoardDocUrl(key), "board:persona-kel");
  const chain = personaKelChainForPrefix(kelBoard.doc(), cer.personaKelPrefix);
  if (!chain) throw new Error("fixture: no persona-KEL chain on the founder's board");

  // The oracle registry names the daemon doc — the address the old road walked.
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
  const stateHandle = opts.daemonLayer !== false ? await vesselRepo.find<LarDoc>(cer.secretUrl as AutomergeUrl) : null;
  const composite = new CompositeStore();
  if (opts.daemonLayer !== false) {
    const store = new AutomergeDocStore(daemonHandle, DAEMON_BAG_ID);
    composite.addLayer({ bagId: DAEMON_BAG_ID, store, writable: true });
    store.markSyncComplete();
  }
  const handles = new Map([[wikiBagUri("daemon"), daemonHandle]]);
  // The island's own start over this composition, as the kernel hands it to the behavior.
  const standLayers = standLayersOf(layIslandComposition({ composite, recipe: { wikiSlug: "daemon" }, ready: [] }), handles as never);
  // No engine boots here: its wiki reads the working layer as the one that takes the saves, as the marker finds it.
  const readsWorking = { $tw: { wiki: { getTiddlerText: () => wikiSlotUri("daemon", "personal") } } };
  const ctx = {
    wikiUri: "lar:///ha.ka.ba/wikis/daemon", composite, tw5: readsWorking as never,
    handles, standLayers, post: () => {},
    repo: islandRepo, catalogUrl: catalog.url, floorUrl: oracle.url, engine: { sha256: "", version: "" },
    recipe: { wikiSlug: "daemon" },
    ...memorySecretStore(await vesselRepo.find(cer.secretUrl as AutomergeUrl)),
    // The lease slots rest in the vessel's fixed-title state (`vessel-state`, its secret home): the island reads its lease off that store.
    ...(stateHandle ? { vesselState: vesselStateStoreOf(stateHandle) } : {}),
  } as never;
  const daemonAuth = {
    atom: { key: cer.founderEdge.deviceVerifyingKey },
    seed: FOUNDER_SEED, placeVerifyingKey: key, faceAddressSecret: hex(new Uint8Array(32).fill(74)),
    personaGroupId: cer.personaGroupId,
    meshCabalDocIdHex: cer.meshCabalDocIdHex, registerBags: [DAEMON_BAG_ID], signerDid: cer.signerDid,
    personaKel: { prefix: cer.personaKelPrefix, chain }, deviceEdge: cer.founderEdge, archiveOpens: true,
    faceAnchor: mintFaceAnchor({ personaGroup: cer.personaGroupId, personaKelPrefix: cer.personaKelPrefix,
      personaRootDid: cer.founderEdge.personaRootDid, edge: cer.founderEdge, leaseEpoch: 0 }),
  };
  // A face's lease slot counts only SIGNED by a key the KEL seats: the root signs; a bare number raises nothing.
  const writeSlotText = (text: string) => stateHandle!.change((d) => {
    const title = leaseEpochSlotUri(cer.personaGroupId, "another-writer");
    (d.tiddlers as Record<string, unknown>)[title] = { tiddler: { title, text } };
  });
  const writeSlot = async (epoch: number) => writeSlotText(await signLeaseAdvance(
    { resource: cer.personaGroupId, epoch },
    { key: cer.founderEdge.personaRootDid.replace(/^0x/, ""), sign: ed25519SignerFromSeed(FOUNDER_SEED) }));
  const writeUnsignedSlot = writeSlotText;
  held.set(daemonAuth.atom.key, hex(cer.atomSeed));
  return { ctx, daemonAuth, atomSeed: cer.atomSeed, daemonHandle, stateHandle, writeSlot, writeUnsignedSlot, chain };
}

/** Each founded atom's seed by its key, as a vessel holds it. No manifest carries one. */
const held = new Map<string, string>();
const boot = async (daemonAuth: unknown, ctx: unknown) => {
  // The worn face's own hive stands at the vessel, grown from its atom seed.
  const { atom: { key }, personaGroupId: group } = daemonAuth as { atom: { key: string }; personaGroupId: string };
  const opts = operatorDaemonOptions({ daemonAuth } as never, { dyadReading: () => "clear", hivePort: await hivePortFor([{ key, group, seed: held.get(key)! }]) });
  const kh = await opts.verifierFactory!(ctx as never);
  await (kh as { dispose?: () => Promise<void> }).dispose?.();
};

describe("the lease frontier reads off the island's own daemon layer", () => {
  test("V1 — an empty, readable lease set reads 0: the persona-bound boot stands", async () => {
    const { ctx, daemonAuth } = await standIsland();
    await expect(boot(daemonAuth, ctx)).resolves.toBeUndefined();
  });

  test("V2 — a slot present is read: a slot of 1 over an edge bound at 0 refuses STALE", async () => {
    const { ctx, daemonAuth, writeSlot } = await standIsland();
    await writeSlot(1);
    await expect(boot(daemonAuth, ctx)).rejects.toThrow(/delegation lease stale/);
  });

  test("V2b — RED: an unsigned slot, or a stranger's signed one, raises nothing: the boot stands", async () => {
    const { ctx, daemonAuth, writeUnsignedSlot } = await standIsland();
    writeUnsignedSlot("1");
    await expect(boot(daemonAuth, ctx)).resolves.toBeUndefined();
    writeUnsignedSlot(await signLeaseAdvance({ resource: daemonAuth.personaGroupId, epoch: 9 },
      { key: "ab".repeat(32), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(8)) }));
    await expect(boot(daemonAuth, ctx)).resolves.toBeUndefined();
  });

  test("V3 — realm-feed and realm-clock reach the composite's daemon layer", async () => {
    const { ctx, daemonAuth, atomSeed, daemonHandle, stateHandle } = await standIsland();
    const registry = new VerbTable();
    operatorDaemonOptions({ daemonAuth } as never, { dyadReading: () => "clear" }).wireWorkerVerbs!(registry, ctx as never);
    const realm = "ab".repeat(32);
    // realm-feed writes the mounted face's own leaf slot, its writer bound to the presenter through the face's bond.
    const leafSeed = new Uint8Array(32).fill(91);
    const writer = faceAtomPublicKey(leafSeed);
    const bond = await signFaceLeafBond({ atom: daemonAuth.atom.key, leaf: writer, nexusAid: "bafy-lease-nexus", realm },
      { atom: (b) => signAsFaceAtom(atomSeed, b), leaf: (b) => signAsFaceAtom(leafSeed, b) });
    const call = (verb: string, args: Record<string, unknown>) =>
      (registry as unknown as { get(n: string): ((a: Record<string, unknown>, c: unknown) => Promise<Record<string, unknown>>) | undefined })
        .get(verb)!(args, { presenter: `0x${daemonAuth.atom.key}`, local: true, invocation: { requestId: "v3-feed" } });
    const askSig = await signAsFaceAtom(atomSeed, realmFeedAskImage({ requestId: "v3-feed", realm, writer }));
    const fed = await call("realm-feed", { realm, writer, bond, askSig });
    expect(fed["fed"]).toBe(true);
    expect([...Object.keys(daemonHandle.doc()!.tiddlers), ...Object.keys(stateHandle!.doc()!.tiddlers)].some((t) => t.includes(realm))).toBe(true);
    const clock = await call("realm-clock", { realm });
    expect(JSON.stringify(clock)).toContain(writer);
  });

  test("C1 — the daemon layer genuinely absent reads UNAVAILABLE and refuses, never 0", async () => {
    const { ctx, daemonAuth } = await standIsland({ daemonLayer: false });
    await expect(boot(daemonAuth, ctx)).rejects.toThrow(/current lease frontier unavailable/);
  });

  test("C2 — an edge for a different atom refuses", async () => {
    const { ctx, daemonAuth } = await standIsland();
    const other = { ...daemonAuth, atom: { key: await pubOf(OTHER_SEED) } };
    held.set(other.atom.key, hex(OTHER_SEED));
    await expect(boot(other, ctx)).rejects.toThrow(/Binding Gate/);
  });

  test("C3 — a broken persona-KEL chain refuses", async () => {
    const { ctx, daemonAuth, chain } = await standIsland();
    const broken = [{ ...chain[0]!, opKeyDid: "0x" + "ee".repeat(32) }, ...chain.slice(1)];
    const tampered = { ...daemonAuth, personaKel: { prefix: daemonAuth.personaKel.prefix, chain: broken } };
    await expect(boot(tampered, ctx)).rejects.toThrow(/Binding Gate/);
  });
});
