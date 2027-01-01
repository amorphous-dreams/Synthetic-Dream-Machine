/**
 * surface-mount.test — one recipe resolver, and the island pool's identity.
 *
 * The vessel here holds REAL documents in a REAL Repo: a catalog and an floor plane that carry recipe records
 * and bag pointers, two faces' planes and working layers, library bags. The resolver reads those replicas; the
 * pool mounts over a host whose "worker" hands the test the island's own port, so an adversary Repo can stand
 * exactly where an island stands.
 *
 * Proven here:
 *   · the resolver returns absolute ids and a revision; the vessel's own record shadows the system default;
 *   · a recipe narrows a view and never widens a grant: an unreadable bag refuses the mount by name;
 *   · every refusal answers by name, and none reads as a narrower recipe;
 *   · a recipe that names an offering resolves its plugins, byte-checked, and a missing byte refuses;
 *   · two same-face sessions take two islands; a repeated exact mount opens one;
 *   · a recipe write reaches the next mount through the backend and never changes a live mount;
 *   · a surface's island rides its scoped view, holds no store and no catalog, and the wiki door's broad port
 *     hands the same adversary the other face's working layer (the known positive);
 *   · the two asked gates answer from the island's own view;
 *   · a session's end drops its surfaces alone, and a switch fences the earlier generation;
 *   · the island key never collides, whatever its parts spell.
 */
import { SessionDocumentView } from "../src/session-document-view.js";
import { personaKelBoardDocUrl, whoBoardDocUrl } from "../src/deterministic-doc.js";
import { registerCrossroadsPointer } from "../src/who-face.js";
import { describe, test, expect, afterEach } from "vitest";
import * as ed from "@noble/ed25519";
import * as A from "@automerge/automerge";
import { Repo, type AutomergeUrl, type DocHandle } from "@automerge/automerge-repo";
import { hex, sha256HexBytesSync } from "../src/crypto.js";
import { ENGINE_CORE_ID, emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import type { CasBlobLike } from "../src/cas.js";
import { computePluginsCid } from "../src/genesis-doc.js";
import { FLOOR_MANIFEST_FORMAT, GENESIS_FLOOR_TIDDLER, cutFloorBag, floorManifestBytes } from "../src/floor-manifest.js";
import { signFloorOffering } from "../src/floor-offering.js";
import { backendOf, openRepo } from "../src/automerge-repo.js";
import { MemoryBackend } from "../src/document-backend.js";
import { makeIslandRepo } from "../src/island-repo.js";
import { mkEa, mkFault, mkTeardownAck, type IslandMsg_Manifest } from "../src/island-protocol.js";
import { recipeUri, wikiUri } from "../src/lar-uris.js";
import { pluginOfferingCid, signPluginOffering, type OfferedBlob, type PluginOffering } from "../src/plugin-offering.js";
import { storedLarRecord } from "../src/stored-record.js";
import {
  facetsOfSurfaceRecipe, resolveSurfaceRecipe, resolvedSlotsOf, type SurfaceFace, type SurfaceRecipe, type SurfaceRecipeInput,
} from "../src/surface-recipe.js";
import type { VesselIslandHost, VesselWorkerHandle } from "../src/vessel-host.js";
import { SURFACE_KEY_PREFIX, SurfaceMountError, VesselIslandPoolCore, islandKey, type IslandKeyParts } from "../src/vessel-island-pool-core.js";
import { replicaHeads } from "../src/island-repo.js";
import { LARARIUM_BAG, FLOOR_BAG, recipeRecordFields, wikiBagUri, wikiSlotUri, type WikiRecipe } from "../src/wiki-recipe.js";
import type { CapabilityProfile } from "../src/session-contract.js";

const until = async (cond: () => boolean, ms = 3000): Promise<boolean> => {
  const start = performance.now();
  while (performance.now() - start < ms) {
    if (cond()) return true;
    await new Promise((r) => setTimeout(r, 15));
  }
  return cond();
};
const quiet = (ms = 200): Promise<void> => new Promise((r) => setTimeout(r, ms));
async function tryFind(repo: Repo, url: string, ms = 1500): Promise<DocHandle<LarDoc> | null> {
  const found = repo.find<LarDoc>(url as AutomergeUrl).then((h) => h, () => null);
  return Promise.race([found, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
}

const repos: Repo[] = [];
/** Land a fork's changes on a handle: the fork rides a scratch Repo, and the handle merges it. */
async function land(copy: DocHandle<LarDoc>, fork: A.Doc<LarDoc>): Promise<void> {
  const scratch = openRepo({ backend: new MemoryBackend() });
  await copy.merge(await scratch.import<LarDoc>(A.save(fork)));
  await scratch.shutdown();
}
const pools: VesselIslandPoolCore[] = [];
afterEach(async () => {
  await Promise.all(pools.splice(0).map((p) => p.disposeAll()));
  await Promise.all(repos.splice(0).map((r) => r.shutdown().catch(() => {})));
});

const SLUG = "table";
const WIKI = wikiUri(SLUG);
const SHARED_BAG  = "lar:///ha.ka.ba/bags/elyncia";
const REFEREE_BAG = "lar:///ha.ka.ba/bags/elyncia-referee";
const LATER_BAG   = "lar:///ha.ka.ba/bags/later";

// The fixed floor every island takes, and one signed offering whose bytes hash to its own address.
const GRAMMAR_CID = "11".repeat(32);
const CORE_CID    = "33".repeat(32);
const ISLAND_BLOBS: Record<string, CasBlobLike> = {
  core:    { id: ENGINE_CORE_ID, sha256: CORE_CID, mimeType: "application/javascript" },
  grammar: { id: "lar:///ha.ka.ba/lararium/plugins/lares/memetic-wikitext", sha256: GRAMMAR_CID, mimeType: "application/json" },
};
const OFFERED_BYTES = new TextEncoder().encode("a plugin tiddler, offered whole");
const OFFERED_CID = sha256HexBytesSync(OFFERED_BYTES);
const SEED = new Uint8Array(32).fill(13);
async function offering(): Promise<{ offering: PluginOffering; cid: string }> {
  const blob: OfferedBlob = {
    id: "$:/plugins/synthetic/highlight", version: "0.9.0", sha256: OFFERED_CID,
    provenance: { source: "https://example.invalid/synthetic", commit: "0000000", path: "plugins/highlight", licence: "BSD-3-Clause", author: "a synthetic author" },
  };
  const signed = await signPluginOffering(
    { offeror: hex(await ed.getPublicKeyAsync(SEED)), pluginsCid: computePluginsCid([blob]), blobs: [blob] },
    async (bytes) => hex(await ed.signAsync(bytes, SEED)),
  );
  return { offering: signed, cid: pluginOfferingCid(signed) };
}

/** A vessel: its two registry planes, two faces, and the bags a table holds. */
async function vessel() {
  const owner = openRepo({ backend: new MemoryBackend() });
  repos.push(owner);
  const doc = async (title: string): Promise<DocHandle<LarDoc>> => {
    const handle = await owner.create<LarDoc>(emptyLarDoc());
    await handle.change((d) => { d.tiddlers[title] = storedLarRecord(title, { text: `${title} body` }, "test"); });
    return handle;
  };
  const floor = await doc("floor"), catalog = await doc("catalog");
  const canon = await doc("canon"), shared = await doc("shared"), referee = await doc("referee"), lararium = await doc("lararium"), later = await doc("later");
  const faces = {
    player:  { plane: await doc("player-plane"),  working: await doc("player-working"),  personal: await doc("player-personal") },
    referee: { plane: await doc("referee-plane"), working: await doc("referee-working"),personal: await doc("referee-personal") },
  };
  const point = async (handle: DocHandle<LarDoc>, title: string, url: string): Promise<void> => {
    await handle.change((d) => { d.tiddlers[title] = storedLarRecord(title, { text: url }, "test"); });
  };
  await point(catalog, wikiBagUri(SLUG), canon.url);
  await point(catalog, SHARED_BAG, shared.url);
  await point(catalog, REFEREE_BAG, referee.url);
  await point(catalog, LARARIUM_BAG, lararium.url);
  const writeRecipe = async (plane: "catalog" | "floor", recipe: WikiRecipe, into: DocHandle<LarDoc> = plane === "catalog" ? catalog : floor): Promise<void> => {
    const title = recipeUri(plane, recipe.wikiSlug);
    await into.change((d) => { d.tiddlers[title] = storedLarRecord(title, recipeRecordFields(recipe), "test"); });
  };
  return { owner, floor, catalog, canon, shared, referee, lararium, later, faces, point, writeRecipe };
}
type Vessel = Awaited<ReturnType<typeof vessel>>;

function faceOf(v: Vessel, who: "player" | "referee"): SurfaceFace {
  const held = v.faces[who];
  return {
    facePlaneId: held.plane.url,
    planes: [{ name: `lar:///ha.ka.ba/bags/persona-${who}`, document: held.plane.url }],
    slotDocument: (wikiId, kind) => (wikiId === WIKI ? held[kind].url : null),
  };
}

function inputOf(v: Vessel, who: "player" | "referee", over: Partial<SurfaceRecipeInput> = {}): SurfaceRecipeInput {
  const cas = new Map<string, Uint8Array>([[OFFERED_CID, OFFERED_BYTES]]);
  return {
    wikiSlug: SLUG,
    planes: {
      read: (plane, title) => (plane === "catalog" ? v.catalog : v.floor).doc()?.tiddlers?.[title],
      floorDocument: v.floor.url,
    },
    face: faceOf(v, who),
    // The grant: a player face reads everything but the referee's bag.
    mayRead: (bag) => who === "referee" || bag !== REFEREE_BAG,
    plugins: { coreHash: CORE_CID, islandBlobs: ISLAND_BLOBS, lookup: () => undefined, readBytes: (cid) => cas.get(cid) ?? null },
    profile: "face",
    ...over,
  };
}
async function resolved(input: SurfaceRecipeInput): Promise<SurfaceRecipe> {
  const verdict = await resolveSurfaceRecipe(input);
  if (!verdict.ok) throw new Error(`${verdict.refusal}: ${verdict.detail}`);
  return verdict.recipe;
}

describe("one function resolves a session's effective recipe at surface mount", () => {
  test("a supplied canonBag resolves as the canon", async () => {
    const v = await vessel();
    const bag = "lar:///ha.ka.ba/bags/daemon-custom";
    await v.point(v.catalog, bag, v.later.url);
    const result = await resolved(inputOf(v, "player", { recipe: { wikiSlug: SLUG, canonBag: bag } }));
    expect(result.slots.find(slot => slot.slot === bag)).toMatchObject({ layer: "canon", document: v.later.url });
  });

  test("it returns absolute ids, top first, and a revision that names them", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG, LARARIUM_BAG] });
    const recipe = await resolved(inputOf(v, "player"));
    expect(recipe.slots).toEqual([
      { slot: wikiSlotUri(SLUG, "temp"),     layer: "temp",     document: null },
      { slot: wikiSlotUri(SLUG, "personal"), layer: "personal", document: v.faces.player.personal.url },
      { slot: wikiSlotUri(SLUG, "working"),  layer: "working",  document: v.faces.player.working.url },
      { slot: wikiBagUri(SLUG),              layer: "canon",    document: v.canon.url },
      { slot: SHARED_BAG,                    layer: "library",  document: v.shared.url },
      { slot: LARARIUM_BAG,                     layer: "library",  document: v.lararium.url },
      { slot: FLOOR_BAG,                    layer: "floor",   document: v.floor.url },
    ]);
    expect(recipe).toMatchObject({ wikiId: WIKI, wikiSlug: SLUG, facePlaneId: v.faces.player.plane.url, profile: "face", coreHash: CORE_CID, pluginCids: [GRAMMAR_CID], floorCids: [], unresolved: [] });
    expect(recipe.revision).toMatch(/^[0-9a-f]{64}$/);
    // The same inputs resolve the same revision; the resolver holds no state between two calls.
    expect((await resolved(inputOf(v, "player"))).revision).toBe(recipe.revision);
    // What the island's manifest carries, and what the session's view opens, both read off that one answer.
    expect(resolvedSlotsOf(recipe)).toEqual(Object.fromEntries(recipe.slots.filter((s) => s.document).map((s) => [s.slot, s.document])));
    const facets = facetsOfSurfaceRecipe(recipe);
    expect(facets.content).toEqual([CORE_CID, GRAMMAR_CID]);
    expect(facets.documents.map((f) => f.document).sort()).toEqual(
      [v.faces.player.personal, v.faces.player.working, v.canon, v.shared, v.lararium, v.floor, v.faces.player.plane].map((h) => h.url).sort());
    // The catalog document itself never joins the facets, and neither does the other face's anything.
    for (const beyond of [v.catalog, v.referee, v.faces.referee.plane, v.faces.referee.working]) {
      expect(facets.documents.map((f) => f.document)).not.toContain(beyond.url);
    }
  });

  test.each([["a charter's own name", `nexus-${"ab".repeat(32)}`], ["a lone vessel's key", "ab".repeat(32)]])("the crossroads reads its Nexus's two public boards and writes neither, by %s; no other wiki's view opens them", async (_by, nexus) => {
    const v = await vessel(), boards = [whoBoardDocUrl(nexus), personaKelBoardDocUrl(nexus)];
    await v.point(v.catalog, LARARIUM_BAG, v.lararium.url);
    await registerCrossroadsPointer(v.owner, v.catalog, nexus);
    const recipe = await resolved(inputOf(v, "player", { wikiSlug: "crossroads" })), view = new SessionDocumentView({ profile: "verb", facets: facetsOfSurfaceRecipe(recipe) });
    expect(recipe.nexus).toBe(nexus);
    for (const board of boards) expect([view.fetch(board).ok, view.write(board).ok]).toEqual([true, false]);
    expect(view.fetch(v.catalog.url).ok).toBe(false);
    const table = await resolved(inputOf(v, "player")), beside = new SessionDocumentView({ profile: "verb", facets: facetsOfSurfaceRecipe(table) });
    expect([table.nexus, ...boards.map((board) => beside.fetch(board).ok)]).toEqual([undefined, false, false]);
  });

  test("a named floor floor admits its manifest, record indexes, plugins offering and each offered blob through the session view", async () => {
    const v = await vessel();
    const base = inputOf(v, "player");
    const withoutFloor = await resolved(base);
    expect(withoutFloor.floorCids).toEqual([]);
    expect(facetsOfSurfaceRecipe(withoutFloor).content).toEqual([CORE_CID, GRAMMAR_CID]);

    const page = "lar:///t/surface/page";
    const laresCut = cutFloorBag({ [page]: { tiddler: { title: page, text: "page" } } }), larariumCut = cutFloorBag({});
    const lares = laresCut.index.cid, lararium = larariumCut.index.cid, envelope = laresCut.envelopes[0]!.cid;
    const offered = await signFloorOffering({ seed: new Uint8Array(32).fill(4), blobs: [{
      id: "lar:///ha.ka.ba/lararium/plugins/lares/memetic-wikitext", version: "unknown", sha256: "77".repeat(32),
      provenance: { source: "https://example.test", commit: "0".repeat(40), path: "plugin.json", licence: "MIT" },
    }] });
    const bytes = floorManifestBytes({
      format: FLOOR_MANIFEST_FORMAT, engine: CORE_CID,
      plugins: offered.cid, records: { lararium, lares },
    });
    const cid = sha256HexBytesSync(bytes);
    v.floor.change((d) => { d.tiddlers[GENESIS_FLOOR_TIDDLER] = storedLarRecord(GENESIS_FLOOR_TIDDLER, { cid }, "test"); });
    const reads: string[] = [];
    const withBytes = { ...base, plugins: { ...base.plugins, readBytes: async (asked: string) => {
      reads.push(asked);
      return asked === cid ? bytes : asked === offered.cid ? offered.bytes : asked === lares ? laresCut.index.bytes : asked === lararium ? larariumCut.index.bytes : null;
    } } };
    const withFloor = await resolved(withBytes);
    // The flip reads the manifest first for the plugin set: this fixture's `engine` names no fold of the island's core, so the
    // island's set serves (engine-moved); the session view then reads the manifest and its offering.
    expect(reads).toEqual([cid, cid, offered.cid, lararium, lares]);
    // The manifest's slugs walk sorted: lararium before lares; the plugins offering record follows them, then each envelope an index names.
    expect(withFloor.floorCids).toEqual([cid, lararium, lares, offered.cid, "77".repeat(32), envelope]);
    expect(facetsOfSurfaceRecipe(withFloor).content).toEqual([CORE_CID, GRAMMAR_CID, cid, lararium, lares, offered.cid, "77".repeat(32), envelope]);
    expect(withFloor.revision).not.toBe(withoutFloor.revision);

    const missing = await resolveSurfaceRecipe(base);
    expect(missing).toMatchObject({ ok: false, refusal: "floor-unresolved" });
    if (!missing.ok) expect(missing.detail).toContain(GENESIS_FLOOR_TIDDLER);
    const garbage = new Uint8Array([1, 2, 3]);
    v.floor.change((d) => { d.tiddlers[GENESIS_FLOOR_TIDDLER] = storedLarRecord(GENESIS_FLOOR_TIDDLER, { cid: sha256HexBytesSync(garbage) }, "test"); });
    const malformed = await resolveSurfaceRecipe({ ...base, plugins: { ...base.plugins, readBytes: async () => garbage } });
    expect(malformed).toMatchObject({ ok: false, refusal: "floor-unresolved" });
    if (!malformed.ok) expect(malformed.detail).toContain(GENESIS_FLOOR_TIDDLER);
  });

  test("the vessel's own record shadows the system default, and a tombstoned one counts as nothing", async () => {
    const v = await vessel();
    await v.writeRecipe("floor", { wikiSlug: SLUG, libraryBags: [LARARIUM_BAG] });
    const byDefault = await resolved(inputOf(v, "player"));
    expect(byDefault.recipe.libraryBags).toEqual([LARARIUM_BAG]);
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const own = await resolved(inputOf(v, "player"));
    expect(own.recipe.libraryBags).toEqual([SHARED_BAG]);
    expect(own.revision).not.toBe(byDefault.revision);
    v.catalog.change((d) => { (d.tiddlers[recipeUri("catalog", SLUG)] as unknown as { meta: Record<string, unknown> }).meta = { deleted: true }; });
    expect((await resolved(inputOf(v, "player"))).recipe.libraryBags).toEqual([LARARIUM_BAG]);
  });

  test("a recipe narrows a view and never widens a grant", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [REFEREE_BAG, SHARED_BAG] });
    // The referee face holds the grant: its session mounts both bags.
    const referee = await resolved(inputOf(v, "referee"));
    expect(referee.slots.map((s) => s.slot)).toContain(REFEREE_BAG);                    // control
    // A player face wearing the SAME recipe refuses by the bag's name: nothing mounts by leaving a grant unasked.
    expect(await resolveSurfaceRecipe(inputOf(v, "player"))).toEqual({ ok: false, refusal: "bag-unreadable", detail: REFEREE_BAG });
    // The grant gets asked about every bag the recipe lays, the wiki's own canon among them, and about no slot of the face's own.
    const asked: string[] = [];
    await resolved(inputOf(v, "referee", { mayRead: (bag) => { asked.push(bag); return true; } }));
    expect(asked.sort()).toEqual([REFEREE_BAG, SHARED_BAG, wikiBagUri(SLUG)].sort());
    // Self-blinding: a player composes a players-only recipe over bags her face may read, and it mounts.
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const player = await resolved(inputOf(v, "player"));
    expect(player.slots.map((s) => s.slot)).not.toContain(REFEREE_BAG);
    expect(facetsOfSurfaceRecipe(player).documents.map((f) => f.document)).not.toContain(v.referee.url);
  });

  test("every refusal answers by name", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const refusal = async (over: Partial<SurfaceRecipeInput>) => {
      const verdict = await resolveSurfaceRecipe(inputOf(v, "player", over));
      return verdict.ok ? "resolved" : verdict.refusal;
    };
    expect(await refusal({})).toBe("resolved");                                               // control
    expect(await refusal({ profile: "root" as CapabilityProfile })).toBe("profile-unknown");
    expect(await refusal({ wikiSlug: "nobody-founded-this" })).toBe("wiki-unknown");
    // A `bag-stack` that stands and fails to read refuses: it never lays the recipe with its bags missing.
    const torn = recipeUri("catalog", SLUG);
    const whole = structuredClone(JSON.parse(JSON.stringify(v.catalog.doc()!.tiddlers[torn])));
    v.catalog.change((d) => { (d.tiddlers[torn] as unknown as { tiddler: Record<string, unknown> }).tiddler["bag-stack"] = [SHARED_BAG] as unknown as string; });
    expect(await refusal({})).toBe("recipe-malformed");
    v.catalog.change((d) => { delete (d.tiddlers[torn] as unknown as { tiddler: Record<string, unknown> }).tiddler["bag-stack"]; });
    expect(await refusal({})).toBe("recipe-malformed");                                   // a stack torn away refuses too
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    expect(whole).toBeTruthy();
    expect(await refusal({})).toBe("resolved");
    expect(await refusal({ face: { ...faceOf(v, "player"), facePlaneId: "" } })).toBe("face-malformed");
    expect(await refusal({ planes: { ...inputOf(v, "player").planes, floorDocument: "not-an-address" } })).toBe("floor-unresolved");
    // One document under two layers: the face's working layer pointed at the shared bag's document.
    expect(await refusal({ face: { ...faceOf(v, "player"), slotDocument: (_w, kind) => (kind === "working" ? v.shared.url : null) } })).toBe("document-in-two-layers");
    expect(await refusal({ face: { ...faceOf(v, "player"), planes: [{ name: "lar:///persona", document: v.canon.url }] } })).toBe("document-in-two-layers");
    expect(await refusal({ face: { ...faceOf(v, "player"), planes: [{ name: "lar:///persona", document: "torn" }] } })).toBe("document-malformed");
    // A torn offerings field refuses the mount, and never reads as a recipe with no plugins.
    v.catalog.change((d) => { (d.tiddlers[recipeUri("catalog", SLUG)] as unknown as { tiddler: Record<string, unknown> }).tiddler["plugin-offerings"] = 7 as unknown as string; });
    expect(await refusal({})).toBe("plugins-refused");
  });

  test("a recipe that names an offering resolves its plugins, and a missing byte refuses", async () => {
    const v = await vessel();
    const gift = await offering();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, pluginOfferings: [gift.cid] });
    const lookup = (cid: string): PluginOffering | undefined => (cid === gift.cid ? gift.offering : undefined);
    const base = inputOf(v, "player");
    const withGift = await resolved({ ...base, plugins: { ...base.plugins, lookup } });
    expect(withGift.pluginCids).toEqual([GRAMMAR_CID, OFFERED_CID]);
    expect(facetsOfSurfaceRecipe(withGift).content).toEqual([CORE_CID, GRAMMAR_CID, OFFERED_CID]);
    // The same recipe with the offering unknown, or with its bytes absent from the content store, refuses.
    expect(await resolveSurfaceRecipe(base)).toMatchObject({ ok: false, refusal: "plugins-refused" });
    expect(await resolveSurfaceRecipe({ ...base, plugins: { ...base.plugins, lookup, readBytes: async () => null } })).toMatchObject({ ok: false, refusal: "plugins-refused" });
    // A recipe that names none takes the floor alone, under another revision.
    await v.writeRecipe("catalog", { wikiSlug: SLUG });
    const plain = await resolved({ ...base, plugins: { ...base.plugins, lookup } });
    expect(plain.pluginCids).toEqual([GRAMMAR_CID]);
    expect(plain.revision).not.toBe(withGift.revision);
  });

  test("a library no plane resolves yet stands named, and its arrival moves the revision", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [LATER_BAG] });
    const before = await resolved(inputOf(v, "player"));
    expect(before.unresolved).toEqual([LATER_BAG]);
    expect(before.slots.find((s) => s.slot === LATER_BAG)).toEqual({ slot: LATER_BAG, layer: "library", document: null });
    await v.point(v.catalog, LATER_BAG, v.later.url);
    const after = await resolved(inputOf(v, "player"));
    expect(after.unresolved).toEqual([]);
    expect(after.revision).not.toBe(before.revision);
    // The same NAME pointed at another document reads as another recipe: the revision names what a mount lays.
    await v.point(v.catalog, LATER_BAG, v.referee.url);
    const moved = await resolved(inputOf(v, "referee"));
    await v.point(v.catalog, LATER_BAG, v.later.url);
    const back = await resolved(inputOf(v, "referee"));
    expect(moved.slots.map((s) => s.slot)).toEqual(back.slots.map((s) => s.slot));       // the setup took: same slots
    expect(moved.revision).not.toBe(back.revision);
  });

  test("two faces of one wiki resolve two recipes", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const player = await resolved(inputOf(v, "player")), referee = await resolved(inputOf(v, "referee"));
    expect(player.revision).not.toBe(referee.revision);
    expect(player.facePlaneId).not.toBe(referee.facePlaneId);
    const reach = (r: SurfaceRecipe): string[] => facetsOfSurfaceRecipe(r).documents.map((f) => f.document);
    expect(reach(player)).not.toContain(v.faces.referee.working.url);
    expect(reach(referee)).not.toContain(v.faces.player.working.url);
    expect(reach(player)).toContain(v.shared.url);                                            // sharing happens at the bag
    expect(reach(referee)).toContain(v.shared.url);
  });
});

// ── The pool ────────────────────────────────────────────────────────────────────────────────────

interface FakeIsland { manifest: IslandMsg_Manifest; posted: unknown[]; reply(msg: unknown): void; terminated: boolean; exit(why: string): void }
interface HostOptions {
  fault?: (m: IslandMsg_Manifest) => boolean;
  /** Hold each island's `ea` until the test sends it. */
  holdEa?: boolean;
  /** Hold each island's teardown ack until the test sends it. */
  holdAck?: boolean;
}
/** A host whose worker keeps the manifest it received (its port included) and answers `ea`. */
function islandHost(opts: HostOptions = {}): { host: VesselIslandHost; islands: FakeIsland[] } {
  const islands: FakeIsland[] = [];
  const host: VesselIslandHost = {
    spawnWorker(): VesselWorkerHandle {
      const listeners = new Set<(raw: unknown) => void>();
      const exiters = new Set<(why: string) => void>();
      const island: FakeIsland = { manifest: null as unknown as IslandMsg_Manifest, posted: [], reply: (msg) => { for (const l of [...listeners]) l(msg); }, terminated: false, exit: (why) => { for (const x of [...exiters]) x(why); } };
      islands.push(island);
      return {
        post: (msg: unknown) => {
          island.posted.push(msg);
          const type = (msg as { type?: string } | null)?.type;
          if (type === "manifest") {
            island.manifest = msg as IslandMsg_Manifest;
            const fail = opts.fault?.(island.manifest) ?? false;
            if (!opts.holdEa) queueMicrotask(() => island.reply(fail ? mkFault(island.manifest.wikiUri, "synthetic fault") : mkEa(island.manifest.wikiUri)));
          }
          if (type === "teardown" && !opts.holdAck) queueMicrotask(() => island.reply(mkTeardownAck()));
        },
        listen: (h) => { listeners.add(h); return () => { listeners.delete(h); }; },
        onError: () => () => {},
        onExit: (h) => { exiters.add(h); return () => { exiters.delete(h); }; },
        terminate: () => { island.terminated = true; },
      };
    },
    newDocsChannel: () => { const { port1, port2 } = new MessageChannel(); return { mainPort: port1, docsPort: port2 }; },
  };
  return { host, islands };
}
/** Books that file no document under a bag and keep none for the vessel alone. */
const BOOKS = { bagOf: () => null, vesselOnly: () => false };
/** Every address the pool asked the vessel's content store for. */
const storeAsked: string[] = [];
function poolOver(v: Vessel, opts: HostOptions & { hearth?: string } = {}) {
  const { host, islands } = islandHost(opts);
  storeAsked.length = 0;
  const pool = new VesselIslandPoolCore({
    host, mainRepo: v.owner, docBooks: BOOKS, resolvePluginCids: async () => ({ ok: true as const, pluginCids: [] }),
    // The store holds the offered plugin whole, holds CORRUPT bytes under the grammar's address, and lacks the core.
    readContent: (cid) => { storeAsked.push(cid); return cid === OFFERED_CID ? OFFERED_BYTES : cid === GRAMMAR_CID ? new Uint8Array([1, 2, 3]) : null; },
    diskMirrorGrant: [{ bagId: SHARED_BAG, mirrorRoot: "/nonexistent/mirror", scope: "@test" }],
    hearth: () => opts.hearth ?? null,
    maxMountFailures: 2,
  });
  pools.push(pool);
  return { pool, islands };
}
/** Stand an adversary Repo where the island stands: on the manifest's own port. */
function standIsland(island: FakeIsland): Repo {
  const repo = makeIslandRepo({ docsPort: island.manifest.docsPort });
  repos.push(repo);
  return repo;
}
const ask = (island: FakeIsland, msg: Record<string, unknown>): Record<string, unknown> => {
  const before = island.posted.length;
  island.reply({ ...msg });
  return island.posted[before] as Record<string, unknown>;
};

describe("the island pool keys by the whole session key", () => {
  test("two same-face sessions take two islands, and a repeated exact mount opens one", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const recipe = await resolved(inputOf(v, "player"));
    const { pool, islands } = poolOver(v);
    const first = await pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe });
    const second = await pool.mountSurface({ sessionId: "session-2", generation: 0, surfaceId: "surface-a", recipe });
    expect(first).not.toBe(second);
    const signed = await pool.mountSurface({ sessionId: "session-3", generation: 0, surfaceId: "surface-a", recipe, userId: "0123456789ab" });
    expect(islands.map((island) => (island.manifest as unknown as { grants: { userId?: string } }).grants.userId ?? null), "the page's body hears whom its face signs as").toEqual([null, null, "0123456789ab"]);
    await pool.unmountWiki(signed); islands.pop();
    expect(islands.length).toBe(2);                                                      // two writers, two islands
    // The exact mount again, eight at once and once more after: still the one island.
    const again = await Promise.all(Array.from({ length: 8 }, () => pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe })));
    expect(new Set(again)).toEqual(new Set([first]));
    expect(await pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe })).toBe(first);
    expect(islands.length).toBe(2);
    // Every other part of the key opens another island: a second surface, a later generation, another profile.
    await pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-b", recipe });
    await pool.mountSurface({ sessionId: "session-1", generation: 1, surfaceId: "surface-a", recipe });
    await pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe: await resolved(inputOf(v, "player", { profile: "seat" })) });
    expect(islands.length).toBe(5);
    expect(pool.surfaceOf(first)).toEqual({
      sessionId: "session-1", generation: 0, surfaceId: "surface-a", wikiId: WIKI,
      facePlaneId: v.faces.player.plane.url, recipeRevision: recipe.revision, capabilityProfile: "face",
    });
  });

  test("KNOWN POSITIVE: the wiki door keys by wiki alone, so two sessions' mounts of one wiki fold into one island", async () => {
    const v = await vessel();
    const { pool, islands } = poolOver(v);
    const spec = { coreHash: null, recipe: { wikiSlug: SLUG }, grants: { islandUrl: v.floor.url } };
    await pool.mountWiki(WIKI, spec);                                                    // the first tab
    await pool.mountWiki(WIKI, spec);                                                    // a second tab, a second writer
    expect(islands.length).toBe(1);
  });

  test("a recipe write reaches the next mount through the backend and never changes a live mount", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const { pool, islands } = poolOver(v);
    const firstRecipe = await resolved(inputOf(v, "player"));
    const live = await pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe: firstRecipe });
    const liveManifest = structuredClone({ ...islands[0]!.manifest, docsPort: undefined });
    const posted = islands[0]!.posted.length;

    // ANOTHER hand writes the recipe into the backend the owner reads.
    const elsewhere = openRepo({ backend: backendOf(v.owner) });
    repos.push(elsewhere);
    const remoteCatalog = (await tryFind(elsewhere, v.catalog.url))!;
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG, LARARIUM_BAG] }, remoteCatalog);
    await elsewhere.flush();
    const title = recipeUri("catalog", SLUG);
    expect(await until(() => String(JSON.stringify(v.catalog.doc()?.tiddlers?.[title])).includes(LARARIUM_BAG))).toBe(true);   // the write arrived

    // The live island heard nothing: no message after its manifest, and its manifest reads as it did.
    await quiet();
    expect(islands[0]!.posted.length).toBe(posted);
    expect({ ...islands[0]!.manifest, docsPort: undefined }).toEqual(liveManifest);
    expect(pool.has(live)).toBe(true);
    // The NEXT mount reads the write: a new revision, a new key, a new island that lays the new bag.
    const nextRecipe = await resolved(inputOf(v, "player"));
    expect(nextRecipe.revision).not.toBe(firstRecipe.revision);
    const next = await pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe: nextRecipe });
    expect(next).not.toBe(live);
    expect(islands.length).toBe(2);
    expect(islands[1]!.manifest.resolved![LARARIUM_BAG]).toBe(v.lararium.url);
    expect(islands[0]!.manifest.resolved![LARARIUM_BAG]).toBeUndefined();
    expect(pool.has(live)).toBe(true);                                                   // the live mount still stands
  });

  test("a surface's island takes a resolved manifest: a view, no store, no catalog, no mirror", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const recipe = await resolved(inputOf(v, "player"));
    const { pool, islands } = poolOver(v, { hearth: "home" });
    await pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe });
    const manifest = islands[0]!.manifest;
    expect(manifest.wikiUri).toBe(WIKI);
    expect(manifest.view).toBe(true);
    expect(manifest.resolved).toEqual(resolvedSlotsOf(recipe));
    expect(manifest.grants).toEqual({ islandUrl: v.floor.url });
    expect(manifest.rest).toBeUndefined();
    expect(manifest.diskMirrors).toBeUndefined();
    expect(manifest.pluginCids).toEqual([GRAMMAR_CID]);
    expect(manifest.coreHash).toBe(CORE_CID);
    // A recipe that DESIGNATES a bag the pool may mirror still mounts a surface with no mirror: the disk
    // reaches a wiki through a session that leases it, and never through another session's island.
    await pool.mountSurface({ sessionId: "session-2", generation: 0, surfaceId: "surface-a", recipe: { ...recipe, recipe: { ...recipe.recipe, mirrorBags: [SHARED_BAG] } } });
    expect(islands[1]!.manifest.recipe.mirrorBags).toEqual([SHARED_BAG]);                // the setup took
    expect(islands[1]!.manifest.diskMirrors).toBeUndefined();
    // CONTROL: the wiki door, over the same pool, hands its island the mirror the surface went without, and no store either:
    // the vessel's Repo rests every document once.
    await pool.mountWiki("lar:///ha.ka.ba/wikis/outside", { coreHash: null, recipe: { wikiSlug: "outside", mirrorBags: [SHARED_BAG] }, grants: { islandUrl: v.floor.url, catalogUrl: v.catalog.url } });
    expect(islands[2]!.manifest.rest).toBeUndefined();
    expect(islands[2]!.manifest.diskMirrors?.length).toBe(1);
    expect(islands[2]!.manifest.view).toBeUndefined();
    // Every island names the hearth its drafts stand from; a pool that names none leaves the word out.
    expect(islands.map((island) => island.manifest.hearth)).toEqual(["home", "home", "home"]);
    const plain = poolOver(v);
    await plain.pool.mountWiki("lar:///ha.ka.ba/wikis/outside", { coreHash: null, recipe: { wikiSlug: "outside" }, grants: { islandUrl: v.floor.url, catalogUrl: v.catalog.url } });
    expect(plain.islands[0]!.manifest).not.toHaveProperty("hearth");
  });

  test("the island rides its scoped view: its own layers read and write, another face's cross as no byte", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const { pool, islands } = poolOver(v);
    await pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe: await resolved(inputOf(v, "player")) });
    const island = standIsland(islands[0]!);
    const own = await tryFind(island, v.faces.player.working.url);
    expect(own).not.toBeNull();                                                          // control: its own layer reads
    await own!.change((d) => { d.tiddlers["edit"] = storedLarRecord("edit", { text: "from the island" }, "test"); });
    expect(await until(() => v.faces.player.working.doc()?.tiddlers?.["edit"] !== undefined)).toBe(true);   // and writes
    for (const beyond of [v.faces.referee.working, v.faces.referee.plane, v.referee, v.catalog]) {
      expect(await tryFind(island, beyond.url, 700)).toBeNull();
    }
    // A bag reaches the session read-only.
    const sharedCopy = (await tryFind(island, v.shared.url))!;
    await sharedCopy.change((d) => { d.tiddlers["edit"] = storedLarRecord("edit", { text: "from the island" }, "test"); }).catch(() => {});
    await quiet(300);
    expect(v.shared.doc()?.tiddlers?.["edit"]).toBeUndefined();
  });

  test("KNOWN POSITIVE: the wiki door's broad port hands the same adversary another face's working layer and the catalog", async () => {
    const v = await vessel();
    const { pool, islands } = poolOver(v);
    await pool.mountWiki(WIKI, { coreHash: null, recipe: { wikiSlug: SLUG }, grants: { islandUrl: v.floor.url } });
    const island = standIsland(islands[0]!);
    expect(await tryFind(island, v.faces.referee.working.url)).not.toBeNull();
    expect(await tryFind(island, v.catalog.url)).not.toBeNull();
  });

  test("the two asked gates answer from the island's own view", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const { pool, islands } = poolOver(v);
    const references = (documentId: string, cid: string): boolean =>
      documentId === v.shared.documentId && (cid === OFFERED_CID || cid === "../../identity/seed");
    await pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe: await resolved(inputOf(v, "player")), referencesContent: references });
    await pool.mountSurface({ sessionId: "session-2", generation: 0, surfaceId: "surface-a", recipe: await resolved(inputOf(v, "referee")) });
    await pool.mountWiki("lar:///ha.ka.ba/wikis/outside", { coreHash: null, recipe: { wikiSlug: "outside" }, grants: { islandUrl: v.floor.url } });
    const [player, referee, outside] = islands as [FakeIsland, FakeIsland, FakeIsland];
    const refereePlane = "lar:///ha.ka.ba/bags/persona-referee";
    expect(ask(player, { type: "view:catalog", requestId: "q1", name: SHARED_BAG }))
      .toEqual({ type: "view:catalog-result", requestId: "q1", documentUrl: v.shared.url });
    expect(ask(player, { type: "view:catalog", requestId: "q2", name: refereePlane }))
      .toEqual({ type: "view:catalog-result", requestId: "q2", documentUrl: null, refusal: "beyond-facets" });
    expect(ask(referee, { type: "view:catalog", requestId: "q3", name: refereePlane })).toMatchObject({ documentUrl: v.faces.referee.plane.url });   // control
    // Content: the view decides, then the vessel's own store answers with bytes that recompute to the address.
    const content = async (island: FakeIsland, requestId: string, cid: string): Promise<Record<string, unknown>> => {
      island.reply({ type: "view:content", requestId, cid });
      expect(await until(() => island.posted.some((m) => (m as { requestId?: string }).requestId === requestId))).toBe(true);
      return island.posted.find((m) => (m as { requestId?: string }).requestId === requestId) as Record<string, unknown>;
    };
    expect(await content(player, "q4", OFFERED_CID)).toEqual({ type: "view:content-result", requestId: "q4", bytes: OFFERED_BYTES });
    expect(await content(player, "q5", "cid-nobody-holds")).toMatchObject({ bytes: null, refusal: "beyond-facets" });
    // The referee's mount named no reader, so the same address opens nothing for it: no reader, no reference.
    expect(await content(referee, "q6", OFFERED_CID)).toMatchObject({ bytes: null, refusal: "beyond-facets" });
    // An address the view passes whose bytes the store lacks, or holds corrupt, answers as absent; neither leaves.
    expect(await content(player, "q7", CORE_CID)).toMatchObject({ bytes: null, refusal: "content-absent" });
    expect(await content(player, "q7b", GRAMMAR_CID)).toMatchObject({ bytes: null, refusal: "content-absent" });
    expect(storeAsked).toEqual([OFFERED_CID, CORE_CID, GRAMMAR_CID]);                    // a refused address never reached the store
    // A string that names a path reaches no store, even when a document the session may read spells it.
    expect(await content(player, "q7c", "../../identity/seed")).toMatchObject({ bytes: null, refusal: "beyond-facets" });
    expect(storeAsked.length).toBe(3);
    // An island outside any session holds no view: it draws that name, never another island's answer.
    expect(ask(outside, { type: "view:catalog", requestId: "q8", name: SHARED_BAG })).toMatchObject({ documentUrl: null, refusal: "view-absent" });
    expect(await content(outside, "q9", OFFERED_CID)).toMatchObject({ bytes: null, refusal: "view-absent" });
  });

  test("a session's end drops its surfaces alone, and a switch fences the earlier generation", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const recipe = await resolved(inputOf(v, "player"));
    const { pool, islands } = poolOver(v);
    const a0 = await pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe });
    const b0 = await pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-b", recipe });
    const a1 = await pool.mountSurface({ sessionId: "session-1", generation: 1, surfaceId: "surface-a", recipe });
    const other = await pool.mountSurface({ sessionId: "session-2", generation: 0, surfaceId: "surface-a", recipe });
    const island = standIsland(islands[0]!);
    expect(await tryFind(island, v.faces.player.working.url)).not.toBeNull();            // control: the lease stood
    await quiet();

    // The switch's third step: the old generation's surfaces dispose and their scoped channels close.
    const fenced = await pool.fenceSession("session-1", 1);
    expect(fenced.map((f) => f.wikiId).sort()).toEqual([a0, b0].sort());
    expect([pool.has(a0), pool.has(b0), pool.has(a1), pool.has(other)]).toEqual([false, false, true, true]);
    expect(pool.tier(a0)).toBeNull();                                                    // the lease dropped: nothing cools for a later reference
    expect(await pool.ensureWiki(a0)).toBe(false);
    expect(await tryFind(island, v.canon.url, 700)).toBeNull();                           // the scoped channel closed with its island
    expect(islands[0]!.terminated).toBe(true);
    await v.faces.player.working.change((d) => { d.tiddlers["after"] = storedLarRecord("after", { text: "unseen" }, "test"); });
    await quiet(300);
    expect((await tryFind(island, v.faces.player.working.url))?.doc()?.tiddlers?.["after"]).toBeUndefined();

    // The fence holds: the generation the session left mounts nothing again, and the one it wears still mounts.
    await expect(pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-c", recipe })).rejects.toThrow("generation-fenced");
    const c1 = await pool.mountSurface({ sessionId: "session-1", generation: 1, surfaceId: "surface-c", recipe });
    // The session's end drops what it still holds, and leaves the other session's island standing.
    await pool.closeSession("session-1");
    expect([pool.has(a1), pool.has(c1), pool.has(other)]).toEqual([false, false, true]);
    expect(pool.stats()).toEqual({ pinned: 0, wela: 1, anu: 0 });
    // A session that ended mounts nothing again, under any generation.
    const spawned = islands.length;
    await expect(pool.mountSurface({ sessionId: "session-1", generation: 1, surfaceId: "surface-a", recipe })).rejects.toThrow("session-ended");
    await expect(pool.mountSurface({ sessionId: "session-1", generation: 9, surfaceId: "surface-z", recipe })).rejects.toThrow("session-ended");
    expect(islands.length).toBe(spawned);                                                // the fence refuses before any island spawns
    expect(pool.has(await pool.mountSurface({ sessionId: "session-2", generation: 0, surfaceId: "surface-b", recipe }))).toBe(true);   // control
  });

  test("a surface mounted while its island tears down waits for the teardown's answer and stands on a fresh island", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const recipe = await resolved(inputOf(v, "player"));
    const { pool, islands } = poolOver(v, { holdAck: true });
    const mount = { sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe };
    const key = await pool.mountSurface(mount);
    expect(islands).toHaveLength(1);
    const ending = pool.unmountWiki(key);
    let again: string | null = null;
    const mounting = pool.mountSurface(mount).then((k) => { again = k; });
    for (let turn = 0; turn < 16; turn++) await Promise.resolve();
    // The handshake still waits: the mount answered nothing and spawned nothing.
    expect(again).toBeNull();
    expect(islands).toHaveLength(1);
    islands[0]!.reply(mkTeardownAck());
    await ending;
    await mounting;
    expect(again).toBe(key);
    expect(islands).toHaveLength(2);
    expect(islands[0]!.terminated).toBe(true);
    expect(pool.has(key)).toBe(true);
    // A session that ended while the teardown waited refuses by its fence's name.
    const down = pool.unmountWiki(key);
    const late = pool.mountSurface(mount).then(() => "mounted", (err: Error) => err.message);
    const closing = pool.closeSession("session-1");
    for (let turn = 0; turn < 16; turn++) await Promise.resolve();
    islands[1]!.reply(mkTeardownAck());
    await down; await closing;
    expect(await late).toContain("session-ended");
    expect(islands).toHaveLength(2);
  });

  test("a surface that lands after its session ended, or switched, never stands", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const recipe = await resolved(inputOf(v, "player"));
    const { pool, islands } = poolOver(v, { holdEa: true });
    const settle = async <T>(p: Promise<T>): Promise<T | Error> => p.then((value) => value, (err: Error) => err);
    const landing = settle(pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe }));
    const switching = settle(pool.mountSurface({ sessionId: "session-3", generation: 0, surfaceId: "surface-a", recipe }));
    const bystander = settle(pool.mountSurface({ sessionId: "session-2", generation: 0, surfaceId: "surface-a", recipe }));
    expect(await until(() => islands.length === 3 && islands.every((i) => i.manifest !== null))).toBe(true);
    // The booting island of the session about to switch already holds an attached view: its Repo stands and writes.
    const early = standIsland(islands[1]!);
    const earlyCopy = (await tryFind(early, v.faces.player.working.url))!;
    await earlyCopy.change((d) => { d.tiddlers["before-fence"] = storedLarRecord("before-fence", { text: "x" }, "test"); });
    expect(await until(() => v.faces.player.working.doc()?.tiddlers?.["before-fence"] !== undefined)).toBe(true);   // control: the channel stood
    // The session ends, and another switches, while their islands still boot.
    const closing = pool.closeSession("session-1");
    const fencing = pool.fenceSession("session-3", 1);
    // The fence's first step closed the view of the mount in flight: a write made now never lands.
    void earlyCopy.change((d) => { d.tiddlers["after-fence"] = storedLarRecord("after-fence", { text: "x" }, "test"); }).catch(() => {});
    let ended = false;
    void closing.then(() => { ended = true; });
    // Long enough for the island's Repo to send that write, were its channel still open.
    await quiet(350);
    expect(ended).toBe(false);                                                           // the close waits for the mount in flight
    expect(v.faces.player.working.doc()?.tiddlers?.["after-fence"]).toBeUndefined();
    // A session fenced in the same turn its mount began opens no channel and spawns no island at all.
    const spawnedSoFar = islands.length;
    const stillborn = settle(pool.mountSurface({ sessionId: "session-4", generation: 0, surfaceId: "surface-a", recipe }));
    void pool.fenceSession("session-4");
    expect(String(await stillborn)).toContain("session-ended");
    expect(islands.length).toBe(spawnedSoFar);
    for (const island of islands) island.reply(mkEa(island.manifest.wikiUri));           // every island breathes
    expect(String(await landing)).toContain("session-ended");
    expect(String(await switching)).toContain("generation-fenced");
    await closing; await fencing;
    await quiet(250);
    expect(v.faces.player.working.doc()?.tiddlers?.["after-fence"]).toBeUndefined();
    expect(islands[0]!.terminated && islands[1]!.terminated).toBe(true);
    // CONTROL: the bystander's mount landed and stands.
    const stood = await bystander;
    expect(typeof stood).toBe("string");
    expect(pool.has(stood as string)).toBe(true);
    expect(pool.stats().wela).toBe(1);
  });

  test("a pool that closes takes every mount in flight down with it", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const recipe = await resolved(inputOf(v, "player"));
    const { pool, islands } = poolOver(v, { holdEa: true });
    const surface = pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe }).then((k) => k, (err: Error) => err);
    const wiki = pool.mountWiki("lar:///ha.ka.ba/wikis/outside", { coreHash: null, recipe: { wikiSlug: "outside" }, grants: { islandUrl: v.floor.url } }).then(() => "mounted", (err: Error) => err);
    expect(await until(() => islands.length === 2 && islands.every((i) => i.manifest !== null))).toBe(true);
    const disposing = pool.disposeAll();
    // A closing pool admits no mount at either door, and spawns no island for one.
    await expect(pool.mountSurface({ sessionId: "session-2", generation: 0, surfaceId: "surface-a", recipe })).rejects.toThrow("pool-closing");
    expect(islands.length).toBe(2);
    // Neither island ever says it woke: it may wait on this very vessel, so the close waits on neither.
    await disposing;
    expect(String(await surface)).toContain("pool-closing");
    expect(String(await wiki)).toContain("pool-closing");
    for (const island of islands) island.reply(mkEa(island.manifest.wikiUri));   // a word that comes late stands nothing up
    expect(islands.every((i) => i.terminated)).toBe(true);
    expect(pool.stats()).toEqual({ pinned: 0, wela: 0, anu: 0 });
    // A mount that entered while the pool closed could outlast the close behind a slow plugin resolver and land
    // with nobody left to dispose it. The door refuses at its threshold, before the resolver ever runs.
    const slow = islandHost({ holdEa: true });
    let resolverCalls = 0;
    let releaseResolver: (v: { ok: true; pluginCids: string[] }) => void = () => {};
    const slowPool = new VesselIslandPoolCore({
      host: slow.host, mainRepo: v.owner, docBooks: BOOKS,
      resolvePluginCids: () => { resolverCalls++; return new Promise((resolve) => { releaseResolver = resolve; }); },
    });
    const spec = (slug: string) => ({ coreHash: null, recipe: { wikiSlug: slug }, grants: { islandUrl: v.floor.url } });
    const first = slowPool.mountWiki("lar:///ha.ka.ba/wikis/first", spec("first")).then(() => "mounted", (err: Error) => err);
    releaseResolver({ ok: true, pluginCids: [] });
    expect(await until(() => slow.islands.length === 1 && slow.islands[0]!.manifest !== null)).toBe(true);
    const slowDisposing = slowPool.disposeAll();
    const late = slowPool.mountWiki("lar:///ha.ka.ba/wikis/late", spec("late")).then(() => "mounted", (err: Error) => err);
    expect(String(await late)).toContain("pool-closing");
    expect(resolverCalls).toBe(1);                                                       // the late mount never reached the resolver
    slow.islands[0]!.reply(mkEa(slow.islands[0]!.manifest.wikiUri));
    await first; await slowDisposing;
    releaseResolver({ ok: true, pluginCids: [] });
    await quiet(60);
    expect(slow.islands.length).toBe(1);                                                 // and no island stood up after the close
    expect(slowPool.stats()).toEqual({ pinned: 0, wela: 0, anu: 0 });
    // CONTROL: the pool mounts again once it has closed, so the refusal named the closing and nothing else.
    const { pool: fresh, islands: freshIslands } = poolOver(v);
    expect(fresh.has(await fresh.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe }))).toBe(true);
    expect(freshIslands.length).toBe(1);
  });

  test("a fence cuts the scoped channel before the island hears of it; a close lets the island settle first", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const recipe = await resolved(inputOf(v, "player"));
    const { pool, islands } = poolOver(v, { holdAck: true });
    await pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe });
    await pool.mountSurface({ sessionId: "session-2", generation: 0, surfaceId: "surface-a", recipe });
    const [fencedIsland, closedIsland] = islands as [FakeIsland, FakeIsland];
    const fencedRepo = standIsland(fencedIsland), closedRepo = standIsland(closedIsland);
    const fencedCopy = (await tryFind(fencedRepo, v.faces.player.working.url))!;
    const closedCopy = (await tryFind(closedRepo, v.faces.player.working.url))!;
    await quiet();
    const write = (handle: DocHandle<LarDoc>, title: string): void => {
      handle.change((d) => { d.tiddlers[title] = storedLarRecord(title, { text: "written while the island tore down" }, "test"); });
    };
    const settleAsk = async (island: FakeIsland, requestId: string, heads: Record<string, string[]>): Promise<Record<string, unknown>> => {
      island.reply({ type: "view:settle", requestId, heads });
      expect(await until(() => island.posted.some((m) => (m as { requestId?: string }).requestId === requestId), 4000)).toBe(true);
      return island.posted.find((m) => (m as { requestId?: string }).requestId === requestId) as Record<string, unknown>;
    };

    // THE FENCE: the view closes at once. The island's later write never lands, and its settle ask draws false.
    const fencing = pool.fenceSession("session-1");
    write(fencedCopy, "after-fence");
    expect(await settleAsk(fencedIsland, "s1", { [v.faces.player.working.url]: replicaHeads(fencedCopy) })).toMatchObject({ type: "view:settled", settled: false });
    await quiet(300);
    expect(v.faces.player.working.doc()?.tiddlers?.["after-fence"]).toBeUndefined();

    // THE CLOSE: the island keeps no store, so it names its heads and the owner answers only once it holds them.
    const closing = pool.closeSession("session-2");
    expect(await until(() => closedIsland.posted.some((m) => (m as { type?: string }).type === "teardown"))).toBe(true);
    // The island names heads of a write that has NOT crossed its port yet: no answer comes while the owner lacks them.
    const pending = A.change(A.clone(closedCopy.doc()!), (d) => { d.tiddlers["during-close"] = storedLarRecord("during-close", { text: "written while the island tore down" }, "test"); });
    closedIsland.reply({ type: "view:settle", requestId: "s2", heads: {
      [v.faces.player.working.url]: A.getHeads(pending),
      [v.shared.url]: ["ff".repeat(32)],          // a bag the session may only read: its heads count for nothing
    } });
    await quiet(250);
    expect(closedIsland.posted.some((m) => (m as { requestId?: string }).requestId === "s2")).toBe(false);
    // One settle waits per island: a second ask while the first waits answers false at once and stacks no waiter.
    expect(await settleAsk(closedIsland, "s2b", { [v.faces.player.working.url]: ["ee".repeat(32)] })).toMatchObject({ settled: false });
    // The write crosses; the owner answers once it holds those heads, and holds them at the answer.
    await land(closedCopy, pending);
    expect(await until(() => closedIsland.posted.some((m) => (m as { requestId?: string }).requestId === "s2"))).toBe(true);
    expect(closedIsland.posted.find((m) => (m as { requestId?: string }).requestId === "s2")).toMatchObject({ type: "view:settled", settled: true });
    expect(v.faces.player.working.doc()?.tiddlers?.["during-close"]).toBeDefined();       // read at the answer, with no wait
    // The owner walks its own list: a hundred thousand names the island adds beyond it cost nothing and change nothing.
    const flood: Record<string, string[]> = { [v.faces.player.working.url]: A.getHeads(closedCopy.doc()!) };
    for (let i = 0; i < 100_000; i++) flood[`automerge:not-a-facet-${i}`] = ["aa".repeat(32)];
    expect(await settleAsk(closedIsland, "s2c", flood)).toMatchObject({ settled: true });
    fencedIsland.reply(mkTeardownAck());
    closedIsland.reply(mkTeardownAck());
    // The owner keeps each outcome, whatever the island acks: the closed island settled, the fenced one never did.
    expect(await closing).toEqual([{ wikiId: expect.any(String), acked: true, settled: true }]);
    expect(await fencing).toEqual([{ wikiId: expect.any(String), acked: true, settled: false }]);
    // A torn ask, and one past the head bound, settle nothing and leave the island unsettled.
    const { pool: second, islands: more } = poolOver(v, { holdAck: true });
    await second.mountSurface({ sessionId: "session-9", generation: 0, surfaceId: "surface-a", recipe });
    expect(await settleAsk(more[0]!, "t2", { [v.faces.player.working.url]: "not-heads" as unknown as string[] })).toMatchObject({ settled: false });
    expect(await settleAsk(more[0]!, "t3", { [v.faces.player.working.url]: Array.from({ length: 1025 }, () => "aa".repeat(32)) })).toMatchObject({ settled: false });
    expect(await settleAsk(more[0]!, "t4", { [v.faces.player.working.url]: ["../../not-a-hash"] })).toMatchObject({ settled: false });
    expect(await settleAsk(more[0]!, "t1", { [v.faces.player.working.url]: A.getHeads(v.faces.player.working.doc()!) })).toMatchObject({ settled: true });   // control
    // An ask still waiting when the island goes leaves it unsettled, whatever an earlier ask answered.
    more[0]!.reply({ type: "view:settle", requestId: "t5", heads: { [v.faces.player.working.url]: ["bb".repeat(32)] } });
    await quiet(60);
    const ending = second.closeSession("session-9");
    expect(await until(() => more[0]!.posted.some((m) => (m as { type?: string }).type === "teardown"))).toBe(true);
    more[0]!.reply(mkTeardownAck());
    expect(await ending).toEqual([{ wikiId: expect.any(String), acked: true, settled: false }]);
    // ONLY A SETTLE THE TEARDOWN DRAWS COUNTS: an island that settled earlier, then acks its teardown with no
    // fresh ask, ends unsettled; the same island asking again inside its teardown ends settled (the control).
    for (const [session, asksAgain] of [["session-10", false], ["session-11", true]] as const) {
      const { pool: third, islands: last } = poolOver(v, { holdAck: true });
      await third.mountSurface({ sessionId: session, generation: 0, surfaceId: "surface-a", recipe });
      const held = { [v.faces.player.working.url]: A.getHeads(v.faces.player.working.doc()!) };
      expect(await settleAsk(last[0]!, "early", held)).toMatchObject({ settled: true });
      const going = third.closeSession(session);
      expect(await until(() => last[0]!.posted.some((m) => (m as { type?: string }).type === "teardown"))).toBe(true);
      if (asksAgain) expect(await settleAsk(last[0]!, "fresh", held)).toMatchObject({ settled: true });
      last[0]!.reply(mkTeardownAck());
      expect(await going).toEqual([{ wikiId: expect.any(String), acked: true, settled: asksAgain }]);
    }
    expect(pool.stats()).toEqual({ pinned: 0, wela: 0, anu: 0 });
  });

  test("a settle that began before a teardown never vouches for it", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const recipe = await resolved(inputOf(v, "player"));
    const { pool, islands } = poolOver(v, { holdAck: true });
    await pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe });
    const island = islands[0]!;
    const copy = (await tryFind(standIsland(island), v.faces.player.working.url))!;
    await quiet();
    const answerTo = (requestId: string): Record<string, unknown> | undefined =>
      island.posted.find((m) => (m as { requestId?: string }).requestId === requestId) as Record<string, unknown> | undefined;
    // An early ask waits on a write that has not crossed yet.
    const unsent = A.change(A.clone(copy.doc()!), (d) => { d.tiddlers["late"] = storedLarRecord("late", { text: "x" }, "test"); });
    island.reply({ type: "view:settle", requestId: "early", heads: { [v.faces.player.working.url]: A.getHeads(unsent) } });
    await quiet(80);
    expect(answerTo("early")).toBeUndefined();
    // The teardown begins. Its own ask finds the waiting place free, though the early ask still waits.
    const closing = pool.closeSession("session-1");
    expect(await until(() => island.posted.some((m) => (m as { type?: string }).type === "teardown"))).toBe(true);
    island.reply({ type: "view:settle", requestId: "fresh", heads: { [v.faces.player.working.url]: A.getHeads(copy.doc()!) } });
    expect(await until(() => answerTo("fresh") !== undefined)).toBe(true);
    expect(answerTo("fresh")).toMatchObject({ settled: true });                          // control: the teardown's own ask counts
    // The island writes AGAIN after that ask; the early ask's heads then arrive and it answers true, late.
    await land(copy, unsent);
    expect(await until(() => answerTo("early") !== undefined)).toBe(true);
    expect(answerTo("early")).toMatchObject({ settled: true });
    // A third ask, begun in this teardown, fails: the island leaves unsettled, whatever the stale ask said.
    island.reply({ type: "view:settle", requestId: "torn", heads: { [v.faces.player.working.url]: "not-heads" } });
    expect(await until(() => answerTo("torn") !== undefined)).toBe(true);
    island.reply(mkTeardownAck());
    expect(await closing).toEqual([{ wikiId: expect.any(String), acked: true, settled: false }]);
  });

  test("a stale settle that answers after the teardown began changes nothing", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const recipe = await resolved(inputOf(v, "player"));
    const { pool, islands } = poolOver(v, { holdAck: true });
    await pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe });
    const island = islands[0]!;
    const copy = (await tryFind(standIsland(island), v.faces.player.working.url))!;
    await quiet();
    const unsent = A.change(A.clone(copy.doc()!), (d) => { d.tiddlers["late"] = storedLarRecord("late", { text: "x" }, "test"); });
    island.reply({ type: "view:settle", requestId: "early", heads: { [v.faces.player.working.url]: A.getHeads(unsent) } });
    await quiet(80);
    const closing = pool.closeSession("session-1");
    expect(await until(() => island.posted.some((m) => (m as { type?: string }).type === "teardown"))).toBe(true);
    // The early ask's heads arrive during the teardown and it answers true; the teardown drew no ask of its own.
    await land(copy, unsent);
    expect(await until(() => island.posted.some((m) => (m as { requestId?: string }).requestId === "early"))).toBe(true);
    expect(island.posted.find((m) => (m as { requestId?: string }).requestId === "early")).toMatchObject({ settled: true });
    island.reply(mkTeardownAck());
    expect(await closing).toEqual([{ wikiId: expect.any(String), acked: true, settled: false }]);
  });

  test("a session island's event never reaches the door that places vessel verbs", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const recipe = await resolved(inputOf(v, "player"));
    const { host, islands } = islandHost();
    const vesselDoor: Array<[string, unknown]> = [];
    const surfaceDoor: Array<[IslandKeyParts, unknown]> = [];
    const pool = new VesselIslandPoolCore({
      host, mainRepo: v.owner, docBooks: BOOKS, resolvePluginCids: async () => ({ ok: true as const, pluginCids: [] }),
      onWorkerEvent: (wikiId, msg) => { vesselDoor.push([wikiId, msg.payload]); },
      onSurfaceEvent: (surface, msg) => { surfaceDoor.push([surface, msg.payload]); },
    });
    pools.push(pool);
    const key = await pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe });
    await pool.mountWiki("lar:///ha.ka.ba/wikis/outside", { coreHash: null, recipe: { wikiSlug: "outside" }, grants: { islandUrl: v.floor.url } });
    const event = (wiki: string) => ({ type: "event", wikiUri: wiki, listenable: "OnActivated", payload: { verb: "vault-unlock", uri: "lar:///synthetic" } });
    // A session island spells a verb-bearing event, under its own wiki's name and under another's.
    islands[0]!.reply(event(WIKI));
    islands[0]!.reply(event("lar:///ha.ka.ba/wikis/outside"));
    expect(vesselDoor).toEqual([]);
    expect(surfaceDoor.map(([parts]) => parts)).toEqual([pool.surfaceOf(key), pool.surfaceOf(key)]);
    // CONTROL: the same event from an island outside any session reaches the vessel's door.
    islands[1]!.reply(event("lar:///ha.ka.ba/wikis/outside"));
    expect(vesselDoor).toEqual([["lar:///ha.ka.ba/wikis/outside", { verb: "vault-unlock", uri: "lar:///synthetic" }]]);
    // With no surface door supplied, a session island's event drops.
    const bare = poolOver(v);
    await bare.pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe });
    expect(() => bare.islands[0]!.reply(event(WIKI))).not.toThrow();
  });

  test("a placement reaches a surface only from the session its key carries, and never an island on its way down", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const recipe = await resolved(inputOf(v, "player"));
    const { pool, islands } = poolOver(v, { holdAck: true });
    const mine = await pool.mountSurface({ sessionId: "session-1", generation: 1, surfaceId: "surface-a", recipe });
    const theirs = await pool.mountSurface({ sessionId: "session-2", generation: 0, surfaceId: "surface-a", recipe });
    await pool.mountWiki(WIKI, { coreHash: null, recipe: { wikiSlug: SLUG }, grants: { islandUrl: v.floor.url } });
    const verbsAt = (island: FakeIsland): number => island.posted.filter((m) => (m as { type?: string }).type === "wiki:place-verb").length;
    const place = (key: string, session?: { sessionId: string; generation: number }) =>
      pool.placeWikiVerb(key, { verb: "probe", args: {}, requestedBy: "test" }, session).then(() => "placed", (err: Error) => err.message);
    const me = { sessionId: "session-1", generation: 1 };
    // CONTROL: the session's own placement reaches its own island.
    void place(mine, me);
    expect(verbsAt(islands[0]!)).toBe(1);
    // A caller holding another session's key reaches nothing: another session, an earlier generation, no session at all.
    expect(await place(theirs, me)).toContain("the placing session holds no such surface");
    expect(await place(mine, { sessionId: "session-1", generation: 0 })).toContain("the placing session holds no such surface");
    expect(await place(mine)).toContain("the placing session holds no such surface");
    expect(await place(WIKI, me)).toContain("no session holds this island");
    expect([verbsAt(islands[0]!), verbsAt(islands[1]!), verbsAt(islands[2]!)]).toEqual([1, 0, 0]);
    // The sensorium door reads the same binding.
    expect(() => pool.placeSensoriumSignal(theirs, { signal: "sensorium:read" as never, requestId: "q" }, me)).toThrow("the placing session holds no such surface");
    expect(islands[1]!.posted.length).toBe(1);                                           // its manifest, and nothing since
    // The listing names no surface: a status read learns no session and no face plane from it.
    expect(pool.inspect()).toEqual([{ wikiId: WIKI, temperature: "wela", pinned: false }]);
    expect(pool.stats()).toEqual({ pinned: 0, wela: 3, anu: 0 });
    // An island on its way down takes no placement, even from its own session.
    const closing = pool.closeSession("session-1");
    expect(await until(() => islands[0]!.posted.some((m) => (m as { type?: string }).type === "teardown"))).toBe(true);
    expect(await place(mine, me)).toContain("the island tears down");
    expect(verbsAt(islands[0]!)).toBe(1);
    islands[0]!.reply(mkTeardownAck());
    await closing;
    const rest = pool.disposeAll();
    expect(await until(() => [islands[1]!, islands[2]!].every((i) => i.posted.some((m) => (m as { type?: string }).type === "teardown")))).toBe(true);
    islands[1]!.reply(mkTeardownAck()); islands[2]!.reply(mkTeardownAck());
    await rest;
  });

  test("a call parked on an island rejects when its lease drops", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const { pool } = poolOver(v);
    const recipe = await resolved(inputOf(v, "player"));
    const key = await pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe });
    const other = await pool.mountSurface({ sessionId: "session-2", generation: 0, surfaceId: "surface-a", recipe });
    // Neither fake island answers a verb: both calls park.
    const parked = pool.placeWikiVerb(key, { verb: "never-answered", args: {}, requestedBy: "test" }, { sessionId: "session-1", generation: 0 }).then(() => "resolved", (err: Error) => err.message);
    let otherSettled = false;
    void pool.placeWikiVerb(other, { verb: "never-answered", args: {}, requestedBy: "test" }, { sessionId: "session-2", generation: 0 }).then(() => { otherSettled = true; }, () => { otherSettled = true; });
    await pool.closeSession("session-1");
    expect(await parked).toContain("its island went down");
    await quiet(50);
    expect(otherSettled).toBe(false);                                                    // control: the other island's call still waits
    await pool.closeSession("session-2");
  });


  test("failure accounting reads the whole key", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const recipe = await resolved(inputOf(v, "player"));
    const doomed = new Set<string>();
    const { pool, islands } = poolOver(v, { fault: () => doomed.has("*") });
    doomed.add("*");
    const mount = { sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe };
    await expect(pool.mountSurface(mount)).rejects.toThrow();
    const why = await pool.mountSurface(mount).then(() => "", (err: Error) => err.message);
    const capped = await pool.mountSurface(mount).then(() => "", (err: Error) => err.message);
    expect(capped).toContain("mount intensity cap");       // the cap tripped for THIS key
    expect(why).not.toBe("");
    expect(capped, "the cap names what failed last").toContain(why);
    const spawned = islands.length;
    doomed.clear();
    // Another session mounting the same wiki under the same face stands outside that ledger.
    const other = await pool.mountSurface({ ...mount, sessionId: "session-2" });
    expect(pool.has(other)).toBe(true);
    expect(islands.length).toBe(spawned + 1);
    // A failed mount closes the view it opened: a dead island's port reaches nothing.
    expect(await tryFind(standIsland(islands[0]!), v.faces.player.working.url, 700)).toBeNull();
  });

  test("the island key never collides, whatever its parts spell", () => {
    const base: IslandKeyParts = {
      sessionId: "s", generation: 0, surfaceId: "u", wikiId: "w", facePlaneId: "f", recipeRevision: "r", capabilityProfile: "face",
    };
    // Parts that spell each other's separators: a flat join would fold these pairs into one key.
    const hostile: IslandKeyParts[] = [
      base,
      { ...base, sessionId: "s\",0,\"u" }, { ...base, sessionId: "s|0|u", surfaceId: "x" }, { ...base, sessionId: "s", surfaceId: "u\",\"w" },
      { ...base, sessionId: "s,0", surfaceId: "u" }, { ...base, sessionId: "s", generation: 1 }, { ...base, generation: 10, surfaceId: "u" },
      { ...base, sessionId: "s1", generation: 0, surfaceId: "0u" }, { ...base, wikiId: "w\",\"f", facePlaneId: "r" }, { ...base, wikiId: "wf", facePlaneId: "" + "r" },
      { ...base, recipeRevision: "r\",\"face", capabilityProfile: "seat" }, { ...base, capabilityProfile: "verb" }, { ...base, capabilityProfile: "ingest" },
      { ...base, sessionId: "[\"s\"" }, { ...base, sessionId: "s\\", surfaceId: "\"u" }, { ...base, sessionId: "s ", surfaceId: " u" },
    ];
    const keys = hostile.map(islandKey);
    expect(new Set(keys).size).toBe(hostile.length);
    // Each key reads back to exactly the parts it came from.
    for (const [i, parts] of hostile.entries()) {
      expect(keys[i]!.startsWith(SURFACE_KEY_PREFIX)).toBe(true);
      expect(JSON.parse(keys[i]!.slice(SURFACE_KEY_PREFIX.length))).toEqual([parts.sessionId, parts.generation, parts.surfaceId, parts.wikiId, parts.facePlaneId, parts.recipeRevision, parts.capabilityProfile]);
    }
    // A part of the wrong type throws; nothing defaults into a key another session could share.
    for (const torn of [
      { ...base, sessionId: "" }, { ...base, surfaceId: "" }, { ...base, wikiId: "" }, { ...base, facePlaneId: "" }, { ...base, recipeRevision: "" },
      { ...base, generation: -1 }, { ...base, generation: 0.5 }, { ...base, generation: "0" as unknown as number },
      { ...base, capabilityProfile: "root" as CapabilityProfile }, { ...base, sessionId: undefined as unknown as string },
    ]) {
      expect(() => islandKey(torn)).toThrow(SurfaceMountError);
    }
  });

  test("the two doors share no slot: the wiki door refuses an id spelled as a surface key", async () => {
    const v = await vessel();
    await v.writeRecipe("catalog", { wikiSlug: SLUG, libraryBags: [SHARED_BAG] });
    const { pool, islands } = poolOver(v);
    const key = await pool.mountSurface({ sessionId: "session-1", generation: 0, surfaceId: "surface-a", recipe: await resolved(inputOf(v, "player")) });
    const spec = { coreHash: null, recipe: { wikiSlug: SLUG }, grants: { islandUrl: v.floor.url } };
    // A wiki-door caller that spells a live surface's key, or any key of that shape, reaches no island.
    await expect(pool.mountWiki(key, spec)).rejects.toThrow("wiki-id-reads-as-surface-key");
    await expect(pool.mountWiki(`${SURFACE_KEY_PREFIX}anything`, spec)).rejects.toThrow(SurfaceMountError);
    expect(islands.length).toBe(1);
    await pool.mountWiki(WIKI, spec);                                                    // control: a wiki id mounts
    expect(islands.length).toBe(2);
  });
});
