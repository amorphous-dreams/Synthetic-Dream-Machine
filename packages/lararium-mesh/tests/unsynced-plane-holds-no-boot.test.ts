/**
 * A plane no source holds yet never holds the boot (`open-vessel-core` `mountUnsynced`; crossing F5 cause 2).
 *
 * A joined leaf names its face's shared planes off the admit before any byte of them rests on it, and the bytes reach it
 * only after the face proof, which runs after `assembleVessel`. Here the identities plane rests in the hearth's backend
 * alone until the test carries its records into the leaf's:
 *   · U1 the assembly returns; the plane mounts read-only `pending` and stands on the wait board as `plane/<bag>`;
 *   · U2 the gate opens (`shareConfigChanged`, as the proof does), the hearth's bytes land, and the plane re-mounts writable
 *     over the same id in the same layer seat: its record reads, the entry reads `mounted`, the wait leaves the board;
 *   · U3 the person's word ends the wait: the plane stays read-only and its entry names the end.
 */
import { describe, expect, it } from "vitest";
import { openRepo, type AutomergeUrl } from "../src/automerge-repo.js";
import { MemoryBackend } from "../src/document-backend.js";
import { assembleVessel, type VesselKeel } from "../src/open-vessel-core.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { storedLarRecord } from "../src/stored-record.js";
import { personaScopedBagIds } from "../src/persona-scope.js";
import { waitHandle } from "../src/wait-handle.js";
import { waitBoard } from "../src/nalu/waits.js";

const GROUP = "a".repeat(64);
const TITLE = "lar:///ha.ka.ba/identities/the-founder";

async function standLeaf() {
  const carried: Array<{ id: Parameters<MemoryBackend["store"]>[0]; batch: Parameters<MemoryBackend["store"]>[1] }> = [];
  const hearth = openRepo({ backend: new MemoryBackend({ beforeStore: async (id, batch) => { carried.push({ id, batch }); } }) });
  const identities = await hearth.create<LarDoc>(emptyLarDoc());
  await identities.change((doc) => { doc.tiddlers[TITLE] = storedLarRecord(TITLE, { text: "founder" }, "test"); });
  await hearth.flush();
  const identitiesId = identities.documentId;
  const leafBackend = new MemoryBackend();
  const leaf = openRepo({ backend: leafBackend });
  const face = personaScopedBagIds(GROUP);
  const daemon = await leaf.create<LarDoc>(emptyLarDoc());
  const keel: VesselKeel = {
    repo: leaf,
    catalogHandle: await leaf.create<LarDoc>(emptyLarDoc()),
    waitHandle: <T>(url: AutomergeUrl) => waitHandle<T>(leaf, url),
    systemCanon: async () => ({}),
    loadGenesis: async () => ({
      islandHandle: await leaf.create<LarDoc>(emptyLarDoc()),
      coreHash: "test-core-hash",
      bootstrap: { daemonUrl: daemon.url, personaBagId: face.persona, identitiesUrl: identities.url, personaPlanes: [] },
    }),
    tempStore: () => ({}) as never,
  };
  /** The hearth's records land in the leaf's backend, as a backend's carry lands them. */
  const opened = async (): Promise<void> => { for (const { id, batch } of carried) await leafBackend.store(id, batch); };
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
    await opened();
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
    const theirs = await keel.repo.create<LarDoc>(emptyLarDoc());
    await theirs.change((doc) => { doc.tiddlers[TITLE] = storedLarRecord(TITLE, { text: "the other" }, "test"); });
    await assembly.turnFace({ personaBagId: next.persona, identitiesUrl: theirs.url });
    expect(assembly.composite.layerIds).not.toContain(face.identities);
    expect(assembly.planeWaits()).toEqual([]);
    await opened();
    await new Promise<void>((done) => { setImmediate(done); });
    expect(assembly.composite.layerIds).not.toContain(face.identities);
    expect((await assembly.composite.storeForBag(next.identities)?.get(TITLE))?.tiddler.text).toBe("the other");
    await assembly.turnFace({});
    expect(assembly.composite.layerIds.filter((id) => id === next.identities || id === face.identities)).toEqual([]);
    expect(assembly.mountManifest.entries.map((e) => e.bagId)).not.toContain(next.identities);
  });
});
