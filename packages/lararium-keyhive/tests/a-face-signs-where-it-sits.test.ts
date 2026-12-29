/**
 * A FACE SIGNS ITS PAGES WHERE IT HOLDS A SEAT, by one word on every device of its own (`userIdOf`), through the resolver every wiki binds by.
 *
 * U1 two devices of one face that never met sign alike, and each wiki takes a word of its own
 * U2 a guest's working layer moves from the maker's document to its own when a share ends, and its word stays
 * U3 a face with no seat signs nobody, and signs once the seat lands; a place's wiki names no writer
 * U4 a device that joined and waits for the face's name signs nobody until it comes, and then signs as the others do
 */
import { expect, test } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { handedSlugOf } from "@lararium/mesh/handed-wiki";
import { userIdOf } from "@lararium/mesh/user-id";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { MemoryTiddlerStore } from "@lararium/tw5";
import { floorRegistryOf } from "@lararium/mesh/floor-registry";
import { makeSlotDocResolver } from "../src/slot-doc-resolver.js";
import type { HeldLayer } from "../src/layer-standing.js";
import { memoryRepo } from "./memory-repo.js";
import { ownFaceLayer, ownLayer, ownLayerUrl } from "./own-layer.js";

const TRACE = { wikiDocId: "automerge:canon", libraryBagDocIds: [] };
const GARDEN = handedSlugOf("0x" + "a1".repeat(32), "garden");

/** One device of a face: its own Repo, its own daemon document, and nothing that ever met another device. */
function device(face = 7) {
  const repo = memoryRepo(), daemon = new CompositeStore(), at = { seated: true, name: face.toString(16).padStart(2, "0").repeat(32) as string | null, layer: ownLayer(face) as (slug: string) => Promise<HeldLayer> };
  daemon.addLayer({ bagId: DAEMON_BAG_ID, store: new MemoryTiddlerStore(DAEMON_BAG_ID), writable: true });
  const resolver = makeSlotDocResolver({
    repo, daemonStore: daemon, floor: floorRegistryOf(daemon, () => null), catalog: null, mintedByHex: () => "ab".repeat(32), personaGroupId: "face",
    faceSeated: async () => at.seated, faceLayer: ownFaceLayer(face), workingLayer: (slug) => at.layer(slug), userIdOf: (slug) => userIdOf(at.name, slug),
    workingLayerDoc: (url) => materializeSharedLarDoc(repo, url as never, "board:working-layer"),
  });
  return { at, repo, signs: async (slug: string) => (await resolver.bindings("print", TRACE, slug)).userId ?? null, read: async (slug: string) => (await resolver.bindings("print", TRACE, slug, { mint: false })).userId ?? null,
    working: async (slug: string) => (await resolver.bindings("print", TRACE, slug)).workingUrl, asks: (slug: string) => resolver.userId(slug) };
}

test("U1 two devices that never met sign alike in each wiki, no two wikis share a word, and another face signs its own", async () => {
  const laptop = device(), phone = device(), other = device(9), wikis = ["daemon", "garden", GARDEN];
  const said = await Promise.all(wikis.map((slug) => laptop.signs(slug)));
  expect(said.every((id) => /^[0-9a-f]{12}$/.test(id ?? ""))).toBe(true);
  expect(new Set(said).size).toBe(wikis.length);
  expect(await Promise.all(wikis.map((slug) => phone.signs(slug)))).toEqual(said);
  expect(await Promise.all(wikis.map((slug) => phone.read(slug))), "a read that founds nothing names the same").toEqual(said);
  expect(await other.signs("garden")).not.toBe(said[1]);
  for (const one of [laptop, phone, other]) await one.repo.shutdown();
});

test("U2 a guest signs alike in the maker's document and, once the share ended, in its own", async () => {
  const guest = device(), hers = ownLayerUrl(GARDEN, 3);
  guest.at.layer = async () => ({ url: hers, owner: "ana", writes: false });
  const shared = [await guest.working(GARDEN), await guest.signs(GARDEN)];
  guest.at.layer = ownLayer();
  const ended = [await guest.working(GARDEN), await guest.signs(GARDEN)];
  expect(shared[0]).toBe(hers);
  expect(ended[0], "CONTROL: the document moved").not.toBe(hers);
  expect(shared[1]).toMatch(/^[0-9a-f]{12}$/);
  expect(ended[1]).toBe(shared[1]);
  await guest.repo.shutdown();
});

test("U3 no seat, no word: the floor's layers bind unsigned, the seat's landing signs, and the herm and the crossroads never do", async () => {
  const waiting = device();
  waiting.at.seated = false;
  expect([await waiting.signs("garden"), await waiting.read("garden"), await waiting.asks("garden")]).toEqual([null, null, null]);
  waiting.at.seated = true;
  expect(await waiting.signs("garden")).toMatch(/^[0-9a-f]{12}$/);
  expect([await waiting.signs("herm"), await waiting.signs("crossroads"), await waiting.asks("herm")]).toEqual([null, null, null]);
  await waiting.repo.shutdown();
});

test("U4 a joined device signs nobody until the face's name reaches it, and then as the face's other devices do", async () => {
  const first = device(), joined = device(), name = joined.at.name;
  joined.at.name = null;
  expect([await joined.signs("garden"), await joined.asks("garden")]).toEqual([null, null]);
  joined.at.name = name;
  expect(await joined.signs("garden")).toBe(await first.signs("garden"));
  for (const one of [first, joined]) await one.repo.shutdown();
});
