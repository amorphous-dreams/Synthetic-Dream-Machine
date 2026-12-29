/**
 * THE ANON-VEIL LIFT (operator ruling 2026-10-22): when an anonymous vessel joins a PersonaGroup, the keyed material its anon
 * veil holds, its own words included, lifts into the face's cap stack. The seat's landing is the gate: no per-item accept stands.
 * The lift MOVES content (a new face-keyed document; the floor document leaves the catalog and the repo's storage), since
 * re-registering the old URL under the face would leave its earlier history plain at the floor URL (`anon-lift`).
 *
 *   L1  RED: a word written while anonymous reads in the face's personal layer after the join, at a NEW URL under the face with equal content;
 *       the floor binding leaves the daemon document (no mark on the floor) and a later stand deletes the old document from the repo.
 *   L2  RED: a second pass, a replayed join and a second face's join lift nothing twice.
 *   L3  RED: the lift carries no other vessel's material (`minted-by`).
 *   L4  CONTROL: a vessel that never joins keeps its words at the floor, unmoved.
 *   L5  RED: a layer the vessel never resolves again still sits under the face after the join (the lift is a pass, not a lookup).
 *   L6  RED: a burn that faults finishes on the next pass without a second copy.
 *   A wiki's WORKING layer never rests at the floor (it rests in the wiki's realm working layer, which a face stands:
 *   cabal-realm#/the-working-layer), so no working document waits at the floor to lift.
 *   L8  RED: a layer the faceless floor bound under the public place label lifts under the face that lights later (the lit face names the floor's label).
 *       CONTROL: without that name the same record stays at the floor.
 *   N1  RED: a vessel-only document never reaches a peer (no cap names it, so the share verdict denies); CONTROL: the lifted face
 *       document is registered under the face and the same verdict allows it.
 */
import { memoryRepo } from "./memory-repo.js";
import { describe, test, expect } from "vitest";

import { type Repo } from "@lararium/mesh/automerge";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { DAEMON_BAG_ID, PERSONAL_BINDINGS_PREFIX, slotBindingKey } from "@lararium/mesh/lar-uris";
import { computeRecipeFingerprint, wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { emptyLarDoc, mutableLarRecord, type LarDoc } from "@lararium/mesh/base-doc";
import { plainField } from "@lararium/mesh/stored-value";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { MemoryTiddlerStore, makeCatalogAccessor } from "@lararium/tw5";
import { KeyhiveProvider } from "../src/keyhive-provider.js";
import { makeSlotDocResolver, type SlotDocResolver } from "../src/slot-doc-resolver.js";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { ownFaceLayer, ownFaceLayerUrl } from "./own-layer.js";

const noopStore = { put: async () => {}, list: async () => [] };
const MINTED_BY = "0x" + "a".repeat(64);

interface Vessel { repo: Repo; daemon: CompositeStore; kh: KeyhiveProvider; catalogUrl: string; wikiUrl: string; fp: string }

async function vessel(): Promise<Vessel> {
  const kh = new KeyhiveProvider();
  await kh.init({ seed: new Uint8Array(32).fill(3), eventStore: noopStore });
  const repo = memoryRepo();
  const catalogHandle = await repo.create<LarDoc>(emptyLarDoc());
  const wikiHandle = await repo.create<LarDoc>(emptyLarDoc());
  catalogHandle.change((d) => {
    (d.tiddlers as Record<string, LarTiddlerRecord>)[wikiBagUri("garden")] = mutableLarRecord(wikiBagUri("garden"), { text: wikiHandle.url, kind: "registry" }, "test");
  });
  const daemon = new CompositeStore();
  daemon.addLayer({ bagId: DAEMON_BAG_ID, store: new MemoryTiddlerStore(DAEMON_BAG_ID), writable: true });
  const fp = await computeRecipeFingerprint({ wikiDocId: wikiHandle.url, libraryBagDocIds: [] });
  return { repo, daemon, kh, catalogUrl: catalogHandle.url, wikiUrl: wikiHandle.url, fp };
}

/** A resolver over the vessel for one face (or none): the same repo, daemon bag and catalog every time. */
function resolverFor(v: Vessel, face: { seated: () => boolean; fill: number; group: string } | null, repo: unknown = v.repo, mintedBy = MINTED_BY, stand = "stand-one"): SlotDocResolver {
  return makeSlotDocResolver({
    repo: repo as Repo, daemonStore: v.daemon,
    catalog: makeCatalogAccessor(v.repo, v.catalogUrl),
    mintedByHex: () => mintedBy, stand,
    ...(face ? { personaGroupId: face.group, faceSeated: async () => face.seated(), faceLayer: ownFaceLayer(face.fill),
      workingLayerDoc: (url: string) => materializeSharedLarDoc(v.repo, url as never, "board:working-layer") } : {}),
  });
}

let faces = 0;
/** One face of the vessel: its group and the private name its layers compute from. */
async function newFace(v: Vessel, seated: { on: boolean }) {
  const group = await v.kh.createGroup();
  const fill = 0x40 + faces++;
  return { face: { seated: () => seated.on, fill, group: group.groupId }, personalUrl: ownFaceLayerUrl("garden", "personal", fill) };
}

/** The personal binding entry: a face's own under its group, the floor's with none (`slotBindingKey`). */
const bindingKey = (v: Vessel, group?: string): string => slotBindingKey(PERSONAL_BINDINGS_PREFIX, v.fp, group);
const bindingOf = async (v: Vessel, title: string) => (await v.daemon.get(title))?.tiddler as Record<string, unknown> | undefined;
const floorRecord = async (v: Vessel) => (await v.daemon.get(bindingKey(v))) ?? null;

async function write(v: Vessel, url: string, title: string, text: string): Promise<void> {
  const handle = await v.repo.find<LarDoc>(url as never);
  handle.change((d) => { (d.tiddlers as Record<string, LarTiddlerRecord>)[title] = mutableLarRecord(title, { text }, "test"); });
}
async function textOf(v: Vessel, url: string, title: string): Promise<string | undefined> {
  const handle = await v.repo.find<LarDoc>(url as never);
  const record = handle.doc()?.tiddlers?.[title];
  return record === undefined ? undefined : plainField(record, "text") as string;
}
/** Whether the repo still opens a document from its storage: false once it is deleted. */
async function opens(v: Vessel, url: string): Promise<boolean> {
  try { const handle = await v.repo.find<LarDoc>(url as never); return !handle.isDeleted() && handle.doc() !== undefined; } catch { return false; }
}

describe("the anon-veil lift on join", () => {
  test("L1 — a word written while anonymous reads in the face's personal layer after the join, at the face's computed address: equal content, the floor binding and the old document gone", async () => {
    const v = await vessel();
    const joined = { on: false };
    const a = await newFace(v, joined);
    const resolver = resolverFor(v, a.face);
    const anon = (await resolver.slotDoc("garden", "personal"))!;
    expect(anon.reach).toBe("vessel-only");
    await write(v, anon.url, "Draft", "ANONYMOUS-SECRET-WORD");
    joined.on = true;                                                             // the join
    const lifted = await resolver.liftFloor();
    expect(lifted.moved).toHaveLength(1);
    const after = (await resolver.slotDoc("garden", "personal"))!;
    expect(after.reach).toBe("face");
    expect(after.url, "the face's layer is a NEW document").not.toBe(anon.url);
    expect(await textOf(v, after.url, "Draft")).toBe("ANONYMOUS-SECRET-WORD");
    expect(after.url, "the face's layer stands at its computed address").toBe(a.personalUrl);
    expect(await floorRecord(v), "the floor binding leaves").toBeNull();
    expect(await opens(v, anon.url), "the old document outlives the stand that lifted it").toBe(true);
    expect((await resolverFor(v, a.face, v.repo, MINTED_BY, "stand-two").liftFloor()).finished).toHaveLength(1);
    expect(await opens(v, anon.url), "a later stand burned it").toBe(false);
    expect(await bindingOf(v, bindingKey(v, a.face.group)), "no binding entry names the face's layer").toBeUndefined();
  });

  test("L8 — a layer bound at the faceless floor under the public place label lifts under the face that lights later (control: unnamed, it stays)", async () => {
    const PLACE_KEY = "cd".repeat(32);
    const v = await vessel();
    const catalog = makeCatalogAccessor(v.repo, v.catalogUrl);
    // THE FLOOR: no face, no Keyhive, the public place key labels what it binds.
    const floor = makeSlotDocResolver({ repo: v.repo as never, daemonStore: v.daemon, catalog, mintedByHex: () => PLACE_KEY });
    const bound = (await floor.slotDoc("garden", "personal"))!;
    expect(bound.reach).toBe("vessel-only");
    await write(v, bound.url, "Draft", "FLOOR-DRAFT");
    // THE FACE LIGHTS: its own atom labels new material and it names the floor's label.
    const joined = { on: true };
    const a = await newFace(v, joined);
    const lit = (named: boolean) => makeSlotDocResolver({
      repo: v.repo as never, daemonStore: v.daemon, catalog, mintedByHex: () => MINTED_BY,
      personaGroupId: a.face.group, faceSeated: async () => true, faceLayer: ownFaceLayer(a.face.fill),
      workingLayerDoc: (url: string) => materializeSharedLarDoc(v.repo, url as never, "board:working-layer"),
      ...(named ? { floorMinter: () => ({ mintedByHex: PLACE_KEY }) } : {}),
    });
    expect((await lit(false).liftFloor()).moved, "control: without the floor's label nothing lifts").toEqual([]);
    expect((await lit(true).liftFloor()).moved.length).toBeGreaterThanOrEqual(1);
    const after = (await lit(true).slotDoc("garden", "personal"))!;
    expect(after.reach).toBe("face");
    expect(await textOf(v, after.url, "Draft")).toBe("FLOOR-DRAFT");
  });

  test("L2 — a second pass, a replayed join and a second face's join lift nothing twice", async () => {
    const v = await vessel();
    const first = { on: false };
    const a = await newFace(v, first);
    const resolver = resolverFor(v, a.face);
    const anon = (await resolver.slotDoc("garden", "personal"))!;
    await write(v, anon.url, "Draft", "once");
    first.on = true;
    await resolver.liftFloor();
    expect((await resolver.liftFloor()).moved).toEqual([]);                       // a second pass
    expect((await resolverFor(v, a.face).liftFloor()).moved).toEqual([]);         // a replayed join: a fresh resolver over the same stores
    const second = { on: true };
    const b = await newFace(v, second);
    expect((await resolverFor(v, b.face).liftFloor()).moved, "the second face finds nothing at the floor").toEqual([]);
    expect(await opens(v, b.personalUrl), "and the second face's layer never began").toBe(false);
    expect(await textOf(v, a.personalUrl, "Draft")).toBe("once");
  });

  test("L3 — the lift carries no other vessel's material: a floor doc another vessel minted never moves", async () => {
    const v = await vessel();
    const strangerDoc = await v.repo.create<LarDoc>(emptyLarDoc());
    const key = bindingKey(v);
    await v.daemon.put(mutableLarRecord(key, { text: strangerDoc.url, kind: "personal-binding", fingerprint: v.fp, "face-reach": "vessel-only", "minted-by": "0x" + "9".repeat(64) }, "test"), { kind: "lares-verb", requestId: "t" }, { bag: DAEMON_BAG_ID });
    const a = await newFace(v, { on: true });
    const resolver = resolverFor(v, a.face);
    expect((await resolver.liftFloor()).moved).toEqual([]);
    expect(await opens(v, strangerDoc.url)).toBe(true);
    expect(await floorRecord(v)).not.toBeNull();
  });

  test("L4 CONTROL — a vessel that never joins keeps its words at the floor, unmoved", async () => {
    const v = await vessel();
    const a = await newFace(v, { on: false });
    const resolver = resolverFor(v, a.face);
    const once = (await resolver.slotDoc("garden", "personal"))!;
    await write(v, once.url, "Draft", "stays");
    expect((await resolver.liftFloor()).moved, "no seat, nothing to lift into").toEqual([]);
    const again = (await resolver.slotDoc("garden", "personal"))!;
    expect(again.url).toBe(once.url);
    expect(again.reach).toBe("vessel-only");
    expect(await textOf(v, once.url, "Draft")).toBe("stays");
    expect(await floorRecord(v)).not.toBeNull();
    expect(await opens(v, once.url)).toBe(true);
  });

  test("L5 — a layer the vessel never resolves again still sits under the face after the join", async () => {
    const v = await vessel();
    const joined = { on: false };
    const a = await newFace(v, joined);
    const resolver = resolverFor(v, a.face);
    const anon = (await resolver.slotDoc("garden", "personal"))!;
    await write(v, anon.url, "Draft", "never asked for again");
    joined.on = true;
    await resolver.liftFloor();                                                   // no ask after the join
    expect(await textOf(v, a.personalUrl, "Draft")).toBe("never asked for again");
  });

  test("L6 — a later stand whose burn faults keeps the old document named, and the next one finishes with no second copy", async () => {
    const v = await vessel();
    const joined = { on: false };
    const a = await newFace(v, joined);
    const anon = (await resolverFor(v, a.face).slotDoc("garden", "personal"))!;
    await write(v, anon.url, "Draft", "survives a crash");
    joined.on = true;
    await resolverFor(v, a.face).liftFloor();
    const crashing = { create: v.repo.create.bind(v.repo), find: v.repo.find.bind(v.repo), flush: v.repo.flush.bind(v.repo), delete: () => { throw new Error("the disk faulted"); } };
    await expect(resolverFor(v, a.face, crashing, MINTED_BY, "stand-two").liftFloor()).rejects.toThrow(/the disk faulted/);
    expect(await opens(v, anon.url)).toBe(true);
    const finished = await resolverFor(v, a.face, v.repo, MINTED_BY, "stand-two").liftFloor();
    expect(finished.finished).toHaveLength(1);
    expect(finished.moved).toEqual([]);
    expect(await textOf(v, a.personalUrl, "Draft"), "the face's layer keeps the words").toBe("survives a crash");
    expect(await opens(v, anon.url)).toBe(false);
    expect(await floorRecord(v)).toBeNull();
  });

});
