/** The daemon island tells its vessel which countersigned edge cleared its real Binding Gate. */
import { homeOnRepo } from "./face-home-fixture.js";
import type { Repo } from "@lararium/mesh/automerge-repo";
import { memoryRepo } from "./memory-repo.js";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { deviceEdgeDigest, type DeviceDelegationTiddler } from "@lararium/mesh/device-delegation";
import { ed25519SignerFromSeed } from "@lararium/mesh/ed25519-door";
import { mintFaceAnchor } from "@lararium/mesh/face-anchor";
import { signLeaseAdvance } from "@lararium/mesh/lease-advance";
import { type AutomergeUrl } from "@lararium/mesh/automerge";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { DAEMON_BAG_ID, SECRET_HOME_ID } from "@lararium/mesh/lar-uris";
import { leaseEpochSlotUri } from "@lararium/mesh/epoch-lease";
import { vesselStateStoreOf } from "@lararium/mesh/vessel-state";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { KeyhiveProvider, runFoundingCeremony } from "../src/index.js";
import { operatorDaemonOptions } from "../src/operator-daemon-behavior.js";
import { faceHivePort } from "./face-hive-port.js";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import type { DocHandle } from "@lararium/mesh/automerge";
import { testFaceCard } from "./test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

const seed = new Uint8Array(32).fill(37);
const digestOf = (edge: Record<string, unknown>) => deviceEdgeDigest(edge as unknown as DeviceDelegationTiddler);

type Ceremony = Awaited<ReturnType<typeof runFoundingCeremony>>;
let repo: Repo;
let ceremony: Ceremony;
let verifyingKey: string;
let signedEpoch: (n: number) => string;   // the root-signed lease slots the fixture writes
let kel: { prefix: string; chain: NonNullable<ReturnType<typeof personaKelChainForPrefix>> };
let daemonHandle: Awaited<ReturnType<Repo["find"]>>;
let secretHandle: DocHandle<LarDoc>;

beforeAll(async () => {
  repo = memoryRepo();
  const probe = new KeyhiveProvider();
  await probe.init({ seed, eventStore: { put: async () => {}, list: async () => [] } });
  verifyingKey = (await probe.whoami()).replace(/^0x/, "");
  await probe.dispose();
  secretHandle = await repo.create<LarDoc>(emptyLarDoc());
  ceremony = await runFoundingCeremony({ lightHome: homeOnRepo(repo), vesselTag: testVesselTagDoor(1),
    repo, secretHandle, placeVerifyingKey: verifyingKey, vesselDisplayName: "Gate witness",
    binding: { mode: "self-stood", signerSeed: seed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: "", nexusPubkey: verifyingKey,
  });
  const board = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(verifyingKey), "board:persona-kel");
  const chain = personaKelChainForPrefix(board.doc(), ceremony.personaKelPrefix);
  if (!chain) throw new Error("the founding seated no persona KEL");
  kel = { prefix: ceremony.personaKelPrefix, chain };
  daemonHandle = await repo.find<LarDoc>(ceremony.daemonUrl as AutomergeUrl);
  const rootKey = (ceremony.founderEdge.personaRootDid as string).replace(/^0x/, "");
  const slots = new Map<number, string>();
  for (const n of [0, 1]) slots.set(n, await signLeaseAdvance({ resource: ceremony.personaGroupId, epoch: n }, { key: rootKey, sign: ed25519SignerFromSeed(seed) }));
  signedEpoch = (n) => slots.get(n)!;
});

afterAll(async () => { if (repo) await repo.shutdown(); });

async function island(options: { floor?: boolean; epoch?: number; dyad?: "clear" | "aside" } = {}) {
  const composite = new CompositeStore();
  const daemonStore = new AutomergeDocStore(daemonHandle as never, DAEMON_BAG_ID);
  composite.addLayer({ bagId: DAEMON_BAG_ID, store: daemonStore, writable: true });
  daemonStore.markSyncComplete();
  // The lease slots rest in the vessel's fixed-title state (`vessel-state`, its secret home), the island's state store.
  const stateHandle = await repo.create<LarDoc>(emptyLarDoc());
  const vesselState = vesselStateStoreOf(stateHandle as never);
  if (options.epoch !== undefined) {
    const title = leaseEpochSlotUri(ceremony.personaGroupId, verifyingKey);
    (stateHandle as { change: (fn: (doc: LarDoc) => void) => void }).change((doc) => {
      doc.tiddlers[title] = { tiddler: { title, text: signedEpoch(options.epoch!) } } as never;
    });
  }
  // The daemon wiki's layers already stand; the verifier can finish after the gate without opening one.
  for (const kind of ["personal", "working", "draft"] as const) {
    const bag = wikiSlotUri("daemon", kind);
    composite.addLayer({ bagId: bag, store: new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), bag), writable: kind !== "working", defaultWritable: kind === "personal" });
  }
  const post = vi.fn();
  const secretStore = new AutomergeDocStore(secretHandle as never, SECRET_HOME_ID);
  secretStore.markSyncComplete();
  const ctx = { composite, vesselState, secretStore, repo, recipe: { wikiSlug: "daemon" }, handles: new Map(), post };
  const daemonAuth = {
    placeVerifyingKey: verifyingKey, registerBags: [DAEMON_BAG_ID], archiveOpens: false,
    ...(options.floor ? {} : {
      personaGroupId: ceremony.personaGroupId, meshCabalDocIdHex: ceremony.meshCabalDocIdHex,
      signerDid: ceremony.signerDid, personaKel: kel, deviceEdge: ceremony.founderEdge,
      faceAnchor: mintFaceAnchor({ personaGroup: ceremony.personaGroupId, personaKelPrefix: ceremony.personaKelPrefix,
        personaRootDid: ceremony.founderEdge.personaRootDid, edge: ceremony.founderEdge, leaseEpoch: 0 }),
      atom: { seed: Buffer.from(ceremony.atomSeed).toString("hex"), key: ceremony.founderEdge.deviceVerifyingKey },
      veilArchiveBytes: ceremony.veilArchive,
    }),
  };
  // The worn face's own hive stands at the vessel, grown from its atom seed; the island reaches it over the port.
  const hive = options.floor ? {} : { hivePort: (await faceHivePort({ atom: { seed: Buffer.from(ceremony.atomSeed).toString("hex"), key: ceremony.founderEdge.deviceVerifyingKey } })).port };
  const verifier = operatorDaemonOptions({ daemonAuth } as never, {
    dyadReading: async () => options.dyad ?? "clear", ...hive,
  }).verifierFactory!;
  return { post, run: () => verifier(ctx as never) };
}

describe("the island proves the face to its vessel", () => {
  test("a valid edge posts its stable digest and persona root", async () => {
    const edge = ceremony.founderEdge as unknown as Record<string, unknown>;
    const expected = digestOf(edge);
    expect(expected).toMatch(/^[0-9a-f]{64}$/);
    expect(digestOf({ ...edge })).toBe(expected);
    expect(digestOf({ ...edge, boundEpoch: Number(edge.boundEpoch) + 1 })).not.toBe(expected);
    const { post, run } = await island();
    await run();
    const clear = post.mock.calls.map(([message]) => message).find((message) => message?.type === "gate:clear");
    expect(clear, "the passed Binding Gate posts its edge").toMatchObject({ type: "gate:clear", personaRoot: edge.personaRootDid });
    expect(clear.edgeDigest).toMatch(/^[0-9a-f]{64}$/);
    expect(clear.edgeDigest).toBe(expected);
  });

  test("a stale edge posts the Binding Gate refusal and halts", async () => {
    const { post, run } = await island({ epoch: 1 });
    await expect(run()).rejects.toThrow(/Binding Gate/);
    expect(post.mock.calls.map(([message]) => message).find((message) => message?.type === "gate:refused"))
      .toMatchObject({ type: "gate:refused", cause: expect.any(String) });
  });

  test("a set-aside device posts a refusal and halts", async () => {
    const { post, run } = await island({ epoch: 0, dyad: "aside" });
    await expect(run()).rejects.toThrow(/SET ASIDE/);
    expect(post.mock.calls.map(([message]) => message).find((message) => message?.type === "gate:refused"))
      .toMatchObject({ type: "gate:refused", cause: expect.any(String) });
  });

  test("control: a faceless boot posts no gate message", async () => {
    const { post, run } = await island({ floor: true });
    await run();
    expect(post).not.toHaveBeenCalled();
  });
});
