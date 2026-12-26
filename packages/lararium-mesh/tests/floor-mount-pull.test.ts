/**
 * ONE ROAD FOR EVERY ISLAND'S FLOOR SWAP (floor-design §4, §14 Q2): the vessel writes the floor each recipe mounts into the floor
 * document every island already syncs (`publishFloorMounts`), and each island follows its own tiddler on that document's change
 * event (`followFloorMount`). No verb crosses and no clock decides: the change event and the CID decide.
 *
 *   P1  the vessel writes one tiddler per recipe slug whose floor moved, and a tiddler already naming its floor writes nothing
 *   P2  RED: an island swaps on the change event to the floor its own tiddler names, and another slug's tiddler moves nothing
 *   P3  a refused swap keeps the standing floor and names its refusal once per floor; the next moved tiddler swaps again
 *   P4  a floor whose manifest names other engine or plugin code reads as moved code (`floorCodeMoved`)
 */
import { describe, expect, test } from "vitest";
import type { LarDoc } from "../src/base-doc.js";
import { floorManifestBytes, floorManifestCid, type FloorManifest } from "../src/floor-manifest.js";
import { floorCodeMoved, floorMountOf, followFloorMount, publishFloorMounts } from "../src/floor-pin.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const A = "a".repeat(64), B = "b".repeat(64), C = "c".repeat(64);
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

async function floorDoc() {
  const repo = openRepo({ backend: new MemoryBackend() });
  return await repo.create<LarDoc>({ tiddlers: {}, blobs: {} } as unknown as LarDoc);
}

describe("the floor each recipe mounts rides the floor document", () => {
  test("P1 the vessel writes one tiddler per moved slug; a standing tiddler writes nothing", async () => {
    const handle = await floorDoc();
    expect(await publishFloorMounts(handle, ["daemon", "w1"], (slug) => (slug === "daemon" ? A : B))).toEqual([
      { slug: "daemon", from: null, to: A }, { slug: "w1", from: null, to: B },
    ]);
    expect(floorMountOf(handle.doc(), "daemon")).toBe(A);
    expect(floorMountOf(handle.doc(), "w1")).toBe(B);
    expect(await publishFloorMounts(handle, ["daemon", "w1", "w2"], (slug) => (slug === "w2" ? null : slug === "daemon" ? A : C))).toEqual([
      { slug: "w1", from: B, to: C },
    ]);
  });

  test("P2 RED: an island swaps on the change event to its own tiddler's floor; another slug's tiddler moves nothing", async () => {
    const handle = await floorDoc();
    const swaps: string[] = [];
    const stop = followFloorMount({ handle, slug: "w1", standing: A, swap: async (next) => { swaps.push(next); return { ok: true }; }, refused: () => {} });
    await publishFloorMounts(handle, ["w2"], () => B);
    await settle();
    expect(swaps).toEqual([]);
    await publishFloorMounts(handle, ["w1"], () => B);
    await settle();
    expect(swaps).toEqual([B]);
    await publishFloorMounts(handle, ["w2"], () => C);
    await settle();
    expect(swaps).toEqual([B]);
    stop();
    await publishFloorMounts(handle, ["w1"], () => C);
    await settle();
    expect(swaps).toEqual([B]);
  });

  test("P3 a refused swap keeps the standing floor and names itself once per floor; the next moved tiddler swaps", async () => {
    const handle = await floorDoc();
    const swaps: string[] = [];
    const refusals: string[] = [];
    followFloorMount({
      handle, slug: "daemon", standing: A,
      swap: async (next) => { swaps.push(next); return next === B ? { ok: false, refusal: "floor-swap-code-moved", why: "code moved" } : { ok: true }; },
      refused: (floor, why) => { refusals.push(`${floor.slice(0, 1)}:${why}`); },
    });
    await publishFloorMounts(handle, ["daemon"], () => B);
    await settle();
    await publishFloorMounts(handle, ["w9"], () => C);
    await settle();
    expect(refusals).toEqual(["b:code moved"]);
    await publishFloorMounts(handle, ["daemon"], () => C);
    await settle();
    expect(swaps).toEqual([B, C]);
    await publishFloorMounts(handle, ["daemon"], () => A);
    await settle();
    expect(swaps).toEqual([B, C, A]);
  });

  test("P3b a floor whose bytes still travel names no refusal, and the next event tries it again until it stands whole", async () => {
    const handle = await floorDoc();
    const swaps: string[] = [];
    const refusals: string[] = [];
    let here = false;
    followFloorMount({
      handle, slug: "w1", standing: A, arriving: () => false,
      swap: async (next) => { swaps.push(next); return here ? { ok: true } : { ok: false, refusal: "floor-envelope-pending" }; },
      refused: (floor) => { refusals.push(floor); },
    });
    await publishFloorMounts(handle, ["w1"], () => B);
    await settle();
    here = true;
    await publishFloorMounts(handle, ["w2"], () => C);
    await settle();
    await publishFloorMounts(handle, ["w3"], () => C);
    await settle();
    expect(swaps).toEqual([B, B]);
    expect(refusals).toEqual([]);
  });

  test("P4 moved code reads off the two manifests", async () => {
    const m = (engine: string, plugins: string, lares = A): FloorManifest => ({ format: "lararium-floor-manifest", engine, plugins, records: { lares, lararium: B } });
    const base = m(A, B), sameCode = m(A, B, C), moved = m(C, B);
    const cas = new Map([[floorManifestCid(base), floorManifestBytes(base)], [floorManifestCid(sameCode), floorManifestBytes(sameCode)], [floorManifestCid(moved), floorManifestBytes(moved)]]);
    const read = async (cid: string) => cas.get(cid) ?? null;
    expect(await floorCodeMoved(floorManifestCid(base), floorManifestCid(sameCode), read)).toBe(false);
    expect(await floorCodeMoved(floorManifestCid(base), floorManifestCid(moved), read)).toBe(true);
    expect(await floorCodeMoved(null, floorManifestCid(moved), read)).toBe(false);
  });
});
