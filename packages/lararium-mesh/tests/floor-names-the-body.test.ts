/**
 * THE FLOOR NAMES WHAT A BODY IS, NOT WHAT AN ENGINE SAVED (island-hunt, research leaf
 * lar:///ha.ka.ba/memory/forge/island-hunt/research-floor-lazy-read/web, lean 2). Each record's envelope spells its body in one
 * canonical plain encoding (fields sorted, one serializer) and its CID names those bytes; a bag's record index names each title's
 * envelope CID and fields less the body, titles sorted, in the same encoding. The manifest names each index by CID, its one
 * inventory (collapse-survey K5), so two field orders or two tiddler orders cut one floor.
 */
import { describe, expect, it } from "vitest";
import { sha256HexBytesSync } from "../src/crypto.js";
import { cutFloor, cutFloorBag, readFloorManifest, FLOOR_INDEX_FORMAT } from "../src/floor-manifest.js";
import { floorEnvelopeCid } from "../src/floor-envelope.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";

const A = "lar:///t/a", B = "lar:///t/b";
const tiddlerA = { tiddler: { title: A, text: "alpha", tags: ["one", "two words"], created: "20261208010203004", cacheable: true } } as unknown as LarTiddlerRecord;
// The same body, every field written in another order.
const tiddlerAShuffled = { tiddler: { cacheable: true, created: "20261208010203004", tags: ["one", "two words"], text: "alpha", title: A } } as unknown as LarTiddlerRecord;
const tiddlerB = { tiddler: { title: B, text: "beta" } } as unknown as LarTiddlerRecord;

describe("the floor names what a body is", () => {
  it("the same records cut in two field orders and two tiddler orders name one index CID, and the CID names its own bytes", () => {
    const one = cutFloorBag({ [A]: tiddlerA, [B]: tiddlerB });
    const two = cutFloorBag({ [B]: tiddlerB, [A]: tiddlerAShuffled });
    expect(two.index.cid).toBe(one.index.cid);
    expect(two.index.bytes).toEqual(one.index.bytes);
    expect(FLOOR_INDEX_FORMAT).toBe("lararium-floor-index");
    expect(new TextDecoder().decode(one.index.bytes).startsWith(`{"format":"lararium-floor-index"`)).toBe(true);
    expect(one.index.cid).toBe(sha256HexBytesSync(one.index.bytes));
  });

  it("one envelope CID per record names the body whatever order its fields arrive in", () => {
    expect(floorEnvelopeCid(tiddlerAShuffled)).toBe(floorEnvelopeCid(tiddlerA));
    expect(floorEnvelopeCid(tiddlerA)).not.toBe(floorEnvelopeCid(tiddlerB));
    const cut = cutFloorBag({ [A]: tiddlerA, [B]: tiddlerB });
    expect(cut.entries).toBe(2);
    expect(cut.envelopes.map((e) => e.cid).sort()).toEqual([floorEnvelopeCid(tiddlerA), floorEnvelopeCid(tiddlerB)].sort());
  });

  it("the manifest names each bag's index alone, and a cut over unmoved canon answers the same bytes", () => {
    const first = cutFloor({ bags: { ledger: { [A]: tiddlerA, [B]: tiddlerB }, lararium: {} }, engine: "engine", plugins: "f".repeat(64) });
    expect(first.manifest.records).toEqual({ lararium: cutFloorBag({}).index.cid, ledger: cutFloorBag({ [A]: tiddlerA, [B]: tiddlerB }).index.cid });
    const second = cutFloor({ bags: { ledger: { [A]: tiddlerA, [B]: tiddlerB }, lararium: { [B]: tiddlerB } }, engine: "engine", plugins: "f".repeat(64) });
    expect(second.manifest.records["ledger"]).toBe(first.manifest.records["ledger"]);
    expect(readFloorManifest(second.manifestBytes)).toEqual({ manifest: second.manifest });
    expect(cutFloor({ bags: { ledger: { [B]: tiddlerB, [A]: tiddlerAShuffled }, lararium: { [B]: tiddlerB } }, engine: "engine", plugins: "f".repeat(64) }).manifestCid).toBe(second.manifestCid);
  });
});
