/**
 * A plane no source holds yet never holds the boot (`open-vessel-core` `mountUnsynced`; crossing F5 cause 2).
 *
 * A joined leaf names its face's shared planes off the admit before any byte of them rests on it, and its crossing opens
 * them to the hearth only after the face proof, which runs after `assembleVessel`. Here the leaf's share verdict withholds
 * the identities plane from the hearth as that gate does before the proof:
 *   · U1 the assembly returns; the plane mounts read-only `pending` and stands on the wait board as `plane/<bag>`;
 *   · U2 the gate opens (`shareConfigChanged`, as the proof does), the hearth's bytes land, and the plane re-mounts writable
 *     over the same id in the same layer seat: its record reads, the entry reads `mounted`, the wait leaves the board;
 *   · U3 the person's word ends the wait: the plane stays read-only and its entry names the end.
 */
import { describe, expect, it } from "vitest";
import { Repo, type DocumentId, type PeerId } from "@automerge/automerge-repo";
import { MessageChannelNetworkAdapter } from "@automerge/automerge-repo-network-messagechannel";
import { assembleVessel, type VesselKeel } from "../src/open-vessel-core.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { storedLarRecord } from "../src/stored-record.js";
import { personaScopedBagIds } from "../src/persona-scope.js";
import { waitHandle } from "../src/wait-handle.js";
import { waitBoard } from "../src/nalu/waits.js";

const GROUP = "a".repeat(64);
const TITLE = "lar:///ha.ka.ba/identities/the-founder";

async function standLeaf() {
  const hearth = new Repo({ peerId: "hearth" as PeerId });
  const identities = hearth.create<LarDoc>(emptyLarDoc());
  identities.change((doc) => { doc.tiddlers[TITLE] = storedLarRecord(TITLE, { text: "founder" }, "test"); });
  let open = false;
  const identitiesId = identities.documentId;
  const gate = async (_peer: PeerId, documentId?: DocumentId): Promise<boolean> => documentId !== identitiesId || open;
  const leaf = new Repo({ peerId: "leaf" as PeerId, shareConfig: { announce: gate, access: gate } });
  const { port1, port2 } = new MessageChannel();
  hearth.networkSubsystem.addNetworkAdapter(new MessageChannelNetworkAdapter(port1));
  leaf.networkSubsystem.addNetworkAdapter(new MessageChannelNetworkAdapter(port2));
  await Promise.all([hearth.networkSubsystem.whenReady(), leaf.networkSubsystem.whenReady()]);
  const face = personaScopedBagIds(GROUP);
  const daemon = leaf.create<LarDoc>(emptyLarDoc());
  const keel: VesselKeel = {
    repo: leaf,
    catalogHandle: leaf.create<LarDoc>(emptyLarDoc()),
    waitHandle: <T>(url: string, bagId: string) => waitHandle<T>(leaf, url, bagId),
    systemCanon: async () => ({}),
    loadGenesis: async () => ({
      islandHandle: leaf.create<LarDoc>(emptyLarDoc()),
      coreHash: "test-core-hash",
      bootstrap: { daemonUrl: daemon.url, personaBagId: face.persona, identitiesUrl: identities.url, personaPlanes: [] },
    }),
    tempStore: () => ({}) as never,
  };
  const opened = (): void => { open = true; leaf.shareConfigChanged(); };
  return { keel, face, identitiesId, opened };
}

describe("a plane no source holds yet never holds the boot", () => {
  it("U1/U2: the boot passes with the plane pending on the board, and the landing re-mounts it writable", async () => {
    const { keel, face, identitiesId, opened } = await standLeaf();
    const assembly = await assembleVessel(keel);
    const entry = () => assembly.mountManifest.entries.find((e) => e.bagId === face.identities);
    expect(entry()?.status).toBe("pending");
    expect(entry()?.reason).toMatch(/^unsynced:/);
    const board = waitBoard();
    board.stand(() => [...assembly.planeWaits()]);
    expect(board.standing().map((w) => w.wait)).toEqual([`plane/${face.identities}`]);
    const seat = assembly.composite.layerIds.indexOf(face.identities);
    const landed = new Promise<void>((done) => { const off = assembly.onPlaneWaitsMoved(() => { if (assembly.planeWaits().length === 0) { off(); done(); } }); });
    opened();
    await landed;
    expect(entry()).toEqual({ bagId: face.identities, documentId: identitiesId, status: "mounted" });
    expect(board.standing()).toEqual([]);
    expect(assembly.composite.layerIds.indexOf(face.identities)).toBe(seat);
    expect((await assembly.composite.storeForBag(face.identities)?.get(TITLE))?.tiddler.text).toBe("founder");
  });

  it("U3: the person's word ends the wait, and the plane stays read-only", async () => {
    const { keel, face } = await standLeaf();
    const assembly = await assembleVessel(keel);
    const board = waitBoard();
    board.stand(() => [...assembly.planeWaits()]);
    const ended = board.end(`plane/${face.identities}`, "the person ended it");
    expect(ended?.outcome).toEqual({ plane: face.identities, readOnly: true });
    expect(board.standing()).toEqual([]);
    expect(assembly.mountManifest.entries.find((e) => e.bagId === face.identities)?.reason).toMatch(/the person ended its wait/);
  });
});

describe("the worn face's planes turn over a standing composition", () => {
  const OTHER = "b".repeat(64);
  it("the face that leaves takes its layers, and a plane it still waited for never lands under the next", async () => {
    const { keel, face, opened } = await standLeaf();
    const assembly = await assembleVessel(keel);
    const next = personaScopedBagIds(OTHER);
    const theirs = keel.repo.create<LarDoc>(emptyLarDoc());
    theirs.change((doc) => { doc.tiddlers[TITLE] = storedLarRecord(TITLE, { text: "the other" }, "test"); });
    await assembly.turnFace({ personaBagId: next.persona, identitiesUrl: theirs.url });
    expect(assembly.composite.layerIds).not.toContain(face.identities);
    expect(assembly.planeWaits()).toEqual([]);
    opened();
    await new Promise<void>((done) => { setImmediate(done); });
    expect(assembly.composite.layerIds).not.toContain(face.identities);
    expect((await assembly.composite.storeForBag(next.identities)?.get(TITLE))?.tiddler.text).toBe("the other");
    await assembly.turnFace({});
    expect(assembly.composite.layerIds.filter((id) => id === next.identities || id === face.identities)).toEqual([]);
    expect(assembly.mountManifest.entries.map((e) => e.bagId)).not.toContain(next.identities);
  });
});
